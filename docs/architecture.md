# Architecture

One Node process owns the Discord connection, HTTP server and worker. `index.js` wires dependencies together, connects MongoDB, prepares subscriptions, logs into Discord and binds HTTP. SIGTERM and SIGINT stop admission and drain active work before disconnecting. Configuration errors identify fields without printing their values.

| Boundary              | Responsibility                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| config/               | Parse environment once, reject duplicate guilds or secrets.                                                    |
| routes/               | Scope by path, authenticate, limit traffic, validate JSON and translate service outcomes.                      |
| public/               | Same-origin browser overview. Holds a guild key in memory, never in local storage.                             |
| commands/ and events/ | Register and dispatch opt-in Discord commands, welcome members, restore roles and start expiry.                |
| discord/              | Check editability and privileged role flags. Fetch fresh member state and apply only the required role change. |
| services/             | Serialize membership mutations, schedule reconciliation and cache per-guild statistics.                        |
| models/               | Mongoose persistence, indexes and upgrade checks.                                                              |
| utils/                | Safe error responses, structured events and best-effort database audits.                                       |

## Membership lifecycle

```mermaid
sequenceDiagram
  participant A as API
  participant S as Membership service
  participant M as MongoDB
  participant D as Discord
  A->>S: Validated guild, member, role and action
  S->>M: Save desired state and pending flag
  S->>D: Reconcile role
  alt Role matches
    S->>M: Clear pending
    S-->>A: 200
  else Discord unavailable after save
    S-->>A: 202
    Note over S,M: Worker retries persisted pending changes
  end
```

The unique identity is (guildId, discordId, roleId). Active lifetime subscriptions have no end date. Expired records become inactive before revocation. The worker runs at ready and every five minutes, visiting pending records and due active memberships. A manual sync checks all active and pending records for one guild. Human joins trigger a scoped check. Each sweep re-reads records under the same per-membership queue as HTTP writes. Mongoose optimistic concurrency and unique indexes protect individual writes. There is no cross-process lock or atomic transaction with Discord.

A role change can succeed just before a database or network failure. The next attempt checks role state before changing it. Pending grants to absent members retry until matched, revoked or expired. Missing members count as successful removals. Long sweeps can delay subsequent retries. The queue, rate limits and caches are process-local.

## Data and privacy

`subscriptions` retains the original fields and adds guildId and pending. Indexes support identity, active expiry and pending lookups. `logs` keeps action, optional guild/member/role information and timestamps. No automatic retention rule is applied to existing user data. Operators should define access, export and deletion schedules, including backups. `configs.modules` and `revision` store validated settings with optimistic concurrency. Earlier config fields are retained. Environment variables control guild enrollment, credentials and role allowlists. Gateway counts are approximate. Daily aggregates contain counts only. Member progress stores XP, milestones, IDs and cooldown timestamps. Message content is never requested or saved. Tracked temporary room IDs let the worker recover after a restart.

## Extension points

- **Command** — add a `SlashCommandBuilder` and async `run(interaction, services)` to `commands/index.js`. Use a stable unique name. Verify user permissions and target hierarchy at execution. Return private text. Test both denied and allowed paths with simulated interactions. Restart with commands enabled in a test guild.
- **Module** — create a service factory, inject it in `index.js`, attach listeners via `events/index.js` and drain background tasks on stop. Add new runtime directories to the build and Docker allowlists. Require guild scope on every data operation.
- **Integration** — call the authenticated [API](api.md) from a trusted server. For a new route, use the guild router after authentication, validate a strict schema and test cross-guild denial. Deduplicate external payment events upstream before extending subscriptions.
