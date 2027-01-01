# Installation and deployment

## Prepare Discord

1. In the [Developer Portal](https://discord.com/developers/applications) create a separate bot for staging. Enable **Server Members Intent** and **Presence Intent**. Message Content isn't needed.
2. Install the bot into a test guild using the bot and applications.commands scopes. Grant **Manage Roles** and place its highest role above the dedicated membership roles. Never give it Administrator. For optional welcomes grant View Channel and Send Messages there. For image welcomes also grant Attach Files. For timeouts grant Moderate Members. Temporary rooms need Manage Channels, Move Members, View Channel and Connect for the lobby and its category. Use a dedicated voice lobby with conservative overrides. Review [Discord permissions](https://docs.discord.com/developers/topics/permissions) including channel overrides.
3. Enable Developer Mode in Discord, copy the server ID and membership role IDs. Inspect each role's permissions and any access granted by other bots. Keep staff and membership roles separate.

## Upgrade from 1.x

Stop the old writer. Take and test a restorable backup of the original database. Rehearse on an isolated copy with a staging bot, never two writers on the same data. Record the exact database name used by the previous URI, including any implicit default. Specify it explicitly now. Review the distinct role IDs in `subscriptions` and configure `ROLE_IDS`. Ensure the primary `GUILD_ID` owns every record without a guild. Review any ambiguous entries before starting.

Startup creates the collection if missing, checks effective guild/member/role identities for duplicates, backfills only missing or null guild IDs and creates indexes. It preserves document IDs, existing fields, logs and the original `configs` collection. It never picks a winner among duplicates. The backfill and index creation are separate operations. Correct errors and rerun. For rollback stop the new instance and restore the backup before using the previous code. Reconcile any later writes separately. A 1.x process would mix guilds on the upgraded database.

Update integrations to handle 202, strict JSON and role authorization. Replace weak keys and set permitted browser origins. See [release notes](../CHANGELOG.md).

## Local development

Use Node 24.14+ with npm and MongoDB 8.x. In a checkout of the candidate run `npm ci --ignore-scripts`. Run `npm run setup` in an interactive terminal. It hides secret input and writes fresh, separate integration and administrator keys to a new `.env`. It leaves existing files alone. For manual setup copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`). Fill in [configuration](configuration.md). Use a database-scoped readWrite account. Run `npm run config:check`, then `npm run dev` for watch mode or `npm start`. Validation checks syntax locally. Connectivity and migration begin at startup.

Check `GET /health` for HTTP liveness and `GET /ready` for MongoDB, gateway and configured guild availability. For the dashboard sign in with ADMIN_SECRET. Existing API_SECRET integrations cannot change module settings. Verify bot permissions separately in a test channel. Use `/admin/` only on localhost or a trusted HTTPS origin. Disconnect after use.

## Docker Compose

For the bundled MongoDB image on x86-64, enable CPU AVX support in the host or VM. Use a current Docker Engine with Compose v2 or later. Run commands from the repository root with a private `.env` file. Use single quotes around values containing dollar signs to avoid interpolation. Keep secrets out of shell history and build arguments.

**Existing MongoDB.** Set a URI reachable from inside the container. Loopback inside the app refers to the app itself. Run `docker compose up -d --build`.

**Bundled MongoDB.** Copy `deploy/mongo.env.example` to `.env.mongo`. Use a password manager to create two distinct random 32-byte hex passwords. Set both in that file. In `.env` set `MONGO_URI=mongodb://chaya:APP_PASSWORD@mongo:27017/chaya`, replacing APP_PASSWORD with the value of CHAYA_DB_PASSWORD. The root password belongs only in `.env.mongo`. On a new volume MongoDB creates the application account with readWrite on chaya. Editing these files later does not rotate stored users.

```sh
docker compose -f compose.yaml -f compose.mongo.yaml config --quiet
docker compose -f compose.yaml -f compose.mongo.yaml up -d --build
docker compose -f compose.yaml -f compose.mongo.yaml ps
```

Use the same file flags to stop with `down`. Keep the data volume. Avoid `down -v`. The MongoDB service has a private network and no host port. Compose publishes only the application's loopback port. Back up the database independently of its volume.

## Production

- Run one always-on instance. Restrict access to the dashboard and protected endpoints at a reverse proxy. Terminate HTTPS there, strip incoming forwarded headers and set the exact trusted hop count. Avoid request body and authorization logging.
- Inject secrets through your platform or owner-readable files. Restrict database networking, require TLS for remote connections, encrypt backups and test restore procedures. Use separate database and bot credentials per environment.
- For a managed Node host use `npm ci --omit=dev --ignore-scripts`, `npm start` and the platform's port. Set `HOST=0.0.0.0` behind private ingress if required. Disable autoscaling and overlapping rollouts.
- Monitor readiness, HTTP 429/5xx counts, pending totals, Discord errors and backup age. Send SIGTERM and allow at least 25 seconds to drain. A 20-second application deadline bounds shutdown. Complete the [release checklist](readiness.md) before production.
