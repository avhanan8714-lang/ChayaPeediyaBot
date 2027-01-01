# Configuration reference

Node reads `.env` in the project root via the npm scripts. Existing process variables take precedence. Restart after changes. Store credentials outside source control. Choose fresh random secrets using a password manager.

| Variable           | Meaning                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BOT_TOKEN          | Required Discord bot token, at least 30 non-whitespace characters.                                                                                                          |
| MONGO_URI          | Required mongodb or mongodb+srv URI with explicit database name. Percent-encode credentials.                                                                                |
| GUILD_ID           | Primary guild for legacy paths and original records.                                                                                                                        |
| ROLE_IDS           | Required comma-separated membership roles, 1–100. Exclude the guild ID, managed roles and all staff privileges.                                                             |
| API_SECRET         | Unique per guild. Use 32 random bytes encoded as 64 hex characters. Validator requires 32–256 printable ASCII characters without spaces and at least 8 distinct characters. |
| ADMIN_SECRET       | Optional unique administrator key, with the same restrictions as API_SECRET. Required for settings, card preview and analytics.                                             |
| GUILDS_JSON        | JSON array of up to 49 additional guilds. Defaults to `[]`. Use distinct keys and IDs.                                                                                      |
| HOST / PORT        | `127.0.0.1` and `3000` by default. Ports 1–65535. Compose fixes the container port to 3000 and uses PORT on the host.                                                       |
| COMMANDS_ENABLED   | Defaults to false. Seeds stats, membership and moderation commands until the first dashboard save. Disabled Chaya commands are removed on registration.                     |
| WELCOME_CHANNEL_ID | Optional channel for human joins. Blank disables messages.                                                                                                                  |
| WELCOME_TEXT       | 1–1500 characters. Default `Welcome {user} to {server}!`. Only the newcomer may be pinged.                                                                                  |
| PUBLIC_ORIGINS     | Comma-separated exact HTTP(S) origins without trailing slash. Empty disables cross-origin browser reads. Applies to public stats and bot status.                            |
| TRUST_PROXY_HOPS   | 0 by default. Set 1–10 only behind a fixed, trusted path inaccessible directly to clients.                                                                                  |

Example additional server, with a placeholder that must be replaced before validation:

```dotenv
GUILDS_JSON='[{"id":"456789012345678901","roleIds":["567890123456789012"],"apiSecret":"REPLACE_ME","adminSecret":"REPLACE_WITH_ANOTHER_KEY","welcomeChannelId":"678901234567890123","welcomeText":"Glad you joined {server}, {user}!"}]'
PUBLIC_ORIGINS=https://community.example.org,https://status.example.org
```

The allowlist applies to grants **and removals**. Revoke or migrate memberships before removing a role or guild from configuration. Review channel overrides manually. The guard checks the configured role's base permissions and editability. It cannot evaluate privileges granted by external integrations.

The optional database container reads `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD` and `CHAYA_DB_PASSWORD` from `.env.mongo` on first initialization. Tests use independent `MONGOMS_*` options described in [Contributing](../CONTRIBUTING.md).

## Per-server modules

Open `/admin/` on the running instance. Sign in using a guild ID and that guild's administrator key. Save changes in Modules or Welcome studio. The first save stores the full set of module settings for this guild in MongoDB. These override environment welcome and command defaults across restarts. Keys, server enrollment and allowed roles remain administrator-controlled environment settings.

- **Memberships** — disable creation and extension independently of member lookup. Revocation, expiry, repair and rejoin recovery remain available to avoid leaving stale access.
- **Commands** — independently toggle `/chaya-stats`, `/chaya-membership` and `/chaya-timeout`. The latter requires Moderate Members and the appropriate hierarchy for both moderator and bot. Public server counts can be disabled separately. Bot status and probes remain public.
- **Temporary voice** — choose a dedicated non-AFK voice lobby and capacity from 0 (unlimited) to 99. Entering creates or reuses one room per owner, up to 25 per server. Rooms inherit the lobby's category and overwrite list. Occupants can stay after the owner leaves. Empty tracked rooms are removed on departure and on periodic checks, including after disabling creation. A crash between Discord creating a room and MongoDB recording it can require manual cleanup.
- **Message and voice XP** — enable separately and choose 1–100 points per eligible event. A human member earns message credit at most once per 60 seconds. Bots, system events and webhooks are excluded. Voice samples occur about once a minute in channels with at least two non-deafened humans, excluding AFK and the selected lobby. Reconnect gaps are not backfilled. Levels increase every 100 XP.
- **Milestones** — award badges for 1 and 50 qualifying messages, 15 and 120 qualifying voice minutes, and 500 and 1,000 XP. Enabling milestones independently tracks qualifying activity even when XP is disabled. `/chaya-rank` is private and enabled by either XP source or milestones. Turning off tracking keeps previous progress.
- **Analytics** — opt in to UTC counts of messages, sampled voice participant-minutes, joins and leaves. Unlike XP, all eligible human messages count. The 14-day dashboard fills unobserved days with zero. MongoDB expires daily records after 90 days, subject to TTL cleanup timing. Disable analytics to stop collection and hide the chart.
- **Welcome studio** — enable text and PNG independently. Set the text channel ID, message, heading (36 characters maximum), colors and artwork. Update preview uses a sample member. Grant Attach Files for images. The bundled font covers Latin characters. Provide a text welcome for names outside that coverage.

Before enabling tracking, tell members what data is collected, why and for how long. Member profiles and audit logs require operator-managed retention. Do not grant dashboard access to untrusted website integrations.
