# Troubleshooting

| Symptom                                | What to check                                                                                                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Startup exits immediately              | Run `npm run config:check` in the project root. Check .env location, Node version, quoting, unique secrets and string IDs. Never paste the file into a report.                           |
| DATABASE_CONNECT_FAILED                | Verify database name, DNS, network rules, TLS, credentials and auth source. The bundled database hostname is `mongo`.                                                                    |
| MEMBERSHIP_MIGRATION_FAILED            | Check index privileges and duplicate or invalid legacy records on a backup. Confirm ownership and expiry from the original source. Resolve ambiguous records manually before restarting. |
| DISCORD_LOGIN_FAILED or gateway closes | Check bot token, enabled privileged intents and network access. Revoke a leaked token before retrying.                                                                                   |
| Ready returns 503                      | Verify the database connection and that the bot has joined every configured guild and finished connecting.                                                                               |
| Roles fail or pending grows            | Check the allowlist, role hierarchy, Manage Roles, privileged flags, membership, Discord service health and rate limits. Restore missing permissions and run Sync roles.                 |
| Slash commands missing                 | Check COMMANDS_ENABLED, application command authorization and registration errors. Guild command permissions may restrict visibility.                                                    |
| Online counts look low                 | Check Presence Intent. Gateway cache snapshots may be incomplete, particularly for large guilds.                                                                                         |
| 401 or 403                             | Check the selected guild path, matching key and role. Avoid duplicate Authorization headers.                                                                                             |
| Repeated 429                           | Respect Retry-After. Verify proxy routing before changing TRUST_PROXY_HOPS. Never blindly trust forwarded client addresses.                                                              |
| Tests cannot download MongoDB          | Set MONGOMS_SYSTEM_BINARY to an absolute mongod executable path and MONGOMS_VERSION to its version. Tests create private temporary storage.                                              |

For legacy duplicate diagnosis use a **read-only snapshot** and replace PRIMARY with the original guild ID. The query returns counts without listing individual members.

```js
db.subscriptions.aggregate([
  {
    $group: {
      _id: { guild: { $ifNull: ['$guildId', 'PRIMARY'] }, member: '$discordId', role: '$roleId' },
      n: { $sum: 1 },
    },
  },
  { $match: { n: { $gt: 1 } } },
  { $count: 'conflictingGroups' },
]);
```

Use event names and timestamps when requesting help. Remove IDs, connection strings, headers and tokens. See [security reporting](../SECURITY.md).

## Candidate checks

If Docker reports exit 132 at MongoDB startup, confirm the x86-64 guest exposes the AVX flag. Review CPU compatibility before proceeding. The bundled probe checks that MongoDB is serving as PID 1 and answers a ping. Give emulated hosts time to finish startup.

For a missing dashboard module, confirm you signed in with ADMIN_SECRET. When changing online settings, check both application permissions and channel overrides. If a move fails, verify Manage Channels, Move Members and Connect. If voice points do not increase, check the number of eligible humans and wait a full sample interval.

A card preview requires a browser that can display PNG blob URLs. Keep the application's Content Security Policy intact at your reverse proxy. If Discord cannot receive a previewed image, check Attach Files and Send Messages on the configured channel.
