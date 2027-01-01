# Configuration reference

Node reads `.env` in the project root via the npm scripts. Existing process variables take precedence. Restart after changes. Store credentials outside source control. Choose fresh random secrets using a password manager.

| Variable           | Meaning                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BOT_TOKEN          | Required Discord bot token, at least 30 non-whitespace characters.                                                                                                          |
| MONGO_URI          | Required mongodb or mongodb+srv URI with explicit database name. Percent-encode credentials.                                                                                |
| GUILD_ID           | Primary guild for legacy paths and original records.                                                                                                                        |
| ROLE_IDS           | Required comma-separated membership roles, 1–100. Exclude the guild ID, managed roles and all staff privileges.                                                             |
| API_SECRET         | Unique per guild. Use 32 random bytes encoded as 64 hex characters. Validator requires 32–256 printable ASCII characters without spaces and at least 8 distinct characters. |
| GUILDS_JSON        | JSON array of up to 49 additional guilds. Defaults to `[]`. Use distinct keys and IDs.                                                                                      |
| HOST / PORT        | `127.0.0.1` and `3000` by default. Ports 1–65535. Compose fixes the container port to 3000 and uses PORT on the host.                                                       |
| COMMANDS_ENABLED   | `false` by default. Set `true` to upsert three guild commands on ready. Disabling stops handling them. Existing Discord registrations remain until removed.                 |
| WELCOME_CHANNEL_ID | Optional channel for human joins. Blank disables messages.                                                                                                                  |
| WELCOME_TEXT       | 1–1500 characters. Default `Welcome {user} to {server}!`. Only the newcomer may be pinged.                                                                                  |
| PUBLIC_ORIGINS     | Comma-separated exact HTTP(S) origins without trailing slash. Empty disables cross-origin browser reads. Applies to public stats and bot status.                            |
| TRUST_PROXY_HOPS   | 0 by default. Set 1–10 only behind a fixed, trusted path inaccessible directly to clients.                                                                                  |

Example additional server, with a placeholder that must be replaced before validation:

```dotenv
GUILDS_JSON='[{"id":"456789012345678901","roleIds":["567890123456789012"],"apiSecret":"REPLACE_ME","welcomeChannelId":"678901234567890123","welcomeText":"Glad you joined {server}, {user}!"}]'
PUBLIC_ORIGINS=https://community.example.org,https://status.example.org
```

The allowlist applies to grants **and removals**. Revoke or migrate memberships before removing a role or guild from configuration. Review channel overrides manually. The guard checks the configured role's base permissions and editability. It cannot evaluate privileges granted by external integrations.

The optional database container reads `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD` and `CHAYA_DB_PASSWORD` from `.env.mongo` on first initialization. Tests use independent `MONGOMS_*` options described in [Contributing](../CONTRIBUTING.md).
