# HTTP API

The primary guild keeps the original paths. Prefix a guild endpoint with `/api/guilds/{guildId}` to select a configured server. Supply Discord snowflakes as decimal strings of 17–20 digits within the unsigned 64-bit range. No guild selection via JSON or query parameters.

| Method and path           | Access            | Response                                                             |
| ------------------------- | ----------------- | -------------------------------------------------------------------- |
| GET /health               | Public, root only | Plain OK                                                             |
| GET /ready                | Public, root only | `{ready}`, 503 when unavailable                                      |
| GET /server-stats         | Public            | `{members,online,voice}` from gateway state, cached 30 seconds       |
| GET /bot-status           | Public            | `{online,latency,uptime}` in milliseconds and seconds                |
| GET /summary              | Guild key         | `{guildId,active,pending,members,online,voice}`                      |
| POST /create-subscription | Guild key         | Creates or resets a membership from now                              |
| POST /extend-subscription | Guild key         | Adds days to the later of now and expiry. Lifetime remains permanent |
| POST /remove-subscription | Guild key         | Deactivates the record and requests role removal                     |
| POST /sync-memberships    | Guild key         | Rechecks active and pending records, including expiries              |

## Calling from a trusted server

Send `Authorization: Bearer <guild key>` or the original raw key in Authorization. Never pass it in URLs or distribute it in client code. Use JSON, maximum 8 KiB, without compression. Unknown fields are rejected. Days are whole numbers or canonical decimal strings from 1 to 3650. A day is 24 hours.

```js
const response = await fetch(
  'https://bot.example.org/api/guilds/123456789012345678/create-subscription',
  {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.API_SECRET,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      discordId: process.env.MEMBER_ID,
      roleId: '234567890123456789',
      durationDays: 30,
    }),
  },
);
if (!response.ok) throw new Error('Membership request failed (' + response.status + ')');
const { pending } = await response.json();
```

For lifetime creation use `"lifetime": true` in place of durationDays. For extension send the same two IDs and `"extraDays": 7`. For removal send only those IDs. Sync takes no body or `{}`.

Create and extend return `{success,pending,subscription}`. Subscription includes guildId, discordId, roleId, createdAt, expiresAt (ISO date or null), active, lifetime, pending and database metadata. Remove returns `{success,pending,message}`. HTTP 200 indicates reconciliation completed. HTTP 202 means the database accepted the change and Discord reconciliation is pending. Do not repeat extensions on a timeout or 202. Extensions are additive. Reconcile uncertain writes against stored state first.

Sync returns `{success,result}` with counts `synced`, `repaired` (role changes), `expired`, `pending` and `failed`. Check these counts even on 200. Sync runs inline and can be slow. It leaves unrelated Discord roles alone. Presence counts reflect gateway cache completeness and can be stale during outages.

## Errors and limits

Errors normally contain `{"error":"message"}`. Expect 400 for invalid input, 401 for missing or wrong credentials, 403 for a forbidden role, 404 for missing membership or guild, 409 for overlapping sweeps, 413 for oversized JSON, 415 for unsupported encoding, 429 for rate limits, 500 for unexpected service failures and 503 for unavailable dependencies.

Limits per source IP per minute across guilds are 180 application requests, 45 protected requests including failed authentication and 3 authenticated sync requests. Health and readiness are exempt. Counters are in memory and reset on restart. Respect `Retry-After`. Keep a proxy-level limit as well.

## Dashboard endpoints

Use the same guild prefix and bearer header. An administrator key also has integration access. An integration key alone cannot access the endpoints below. The summary additionally returns `admin` (boolean) and `name`. The public server-stats endpoint returns 403 when public counts are disabled.

| Method and path    | Input and output                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /settings      | Returns `{revision,modules}` with no secrets.                                                                                                      |
| PUT /settings      | Send the complete object from GET, retaining revision. Returns the updated revision, modules and commandsSynced flag. 10 writes per minute per IP. |
| POST /card-preview | Send the full modules object for a preview. Returns a 1000 × 400 PNG for a sample member. No settings are written.                                 |
| GET /analytics     | Returns `{days}`, empty when disabled or 14 chronological UTC rows with date, messages, minutes, joins and leaves.                                 |

Use [module settings](configuration.md#per-server-modules) and [the strict schema](../services/settings.js) for field names and ranges. A stale revision returns 409. Reload before merging another administrator's changes. A false commandsSynced flag means the settings were saved, but Discord registration must be retried after permissions or connectivity are fixed.
