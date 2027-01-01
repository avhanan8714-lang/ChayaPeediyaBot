# Security policy

Security fixes target the current 2.0 development candidate. There is no promised maintenance window for older versions.

## Report privately

Use [GitHub private vulnerability reporting](https://github.com/avhanan8714-lang/ChayaPeediyaBot/security/advisories/new) if enabled. Otherwise request a private contact channel from the repository owner without disclosing technical details. Do not file a public exploit report. Include affected revision, impact, safe reproduction on a disposable test guild, and a remediation suggestion if available. Omit tokens, user data and real IDs. No response deadline is promised.

## Operator responsibilities

- Treat a guild key as authority to change every allowed membership in that guild. Protect the dashboard and integration traffic with HTTPS and restricted ingress. A bot token spans all connected guilds.
- Restrict ADMIN_SECRET to trusted administrators. It can enable data collection, configure welcome messages and provision channels. Rotate it independently from API_SECRET. No credentials are needed for the local demo.
- Restrict role allowlists, Discord permissions, channel overrides and database accounts. Audit indirect permissions from other bots. Keep approved roles below the bot role. Never grant Administrator.
- Never commit environment files, database dumps, customer records or raw HTTP logs. Back up before upgrades. Restrict audit data and adopt an appropriate retention period.
- On suspected exposure, disable affected integrations, reset the bot token in the Discord Developer Portal, rotate affected API and database secrets at their providers, redeploy, audit role changes and review logs. Rotate only the credentials involved. Coordinate any history remediation with the owner.
- Review dependency advisories and update the lockfile through tested changes. A clean automated scan cannot rule out all vulnerabilities.
