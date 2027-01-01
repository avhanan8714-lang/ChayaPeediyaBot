# Changelog

## 2.0.0-rc.2 · Unreleased

### Added

- Server-specific temporary voice rooms, voice and message XP, private rank replies, six milestone badges and opt-in daily analytics.
- Responsive dashboard, settings revisions and graphical welcome editor with independent text and image delivery.
- Interactive setup, isolated demo, browser checks, synthetic migration and Docker persistence tests, and a static documentation site.
- MIT licensing for project material and third-party notices.

### Upgrade notes

Keep API_SECRET for integrations. Add a separate ADMIN_SECRET for configuration, card previews and analytics. Additional guilds use adminSecret in GUILDS_JSON. The first dashboard save overrides environment command and welcome defaults for that guild. Activity tracking defaults off. Review retention and Discord permissions before enabling it.

Back up all collections and stop the old writer before upgrading. Additional data includes profiles, tracked rooms, daily counters and settings revisions. Remove active temporary rooms safely before downgrading. Verify live behavior in staging before production.

## 2.0.0-rc.1 · Local baseline

Candidate for a major release under [Semantic Versioning](https://semver.org/). Existing endpoint names remain available for the primary guild.

### Added

- Per-guild credentials, allowlisted roles, optional welcomes, private slash commands and moderator timeouts.
- An administration overview with membership totals, pending counts and explicit role sync.
- Pending role retries, departure handling, rejoin checks, migration validation, readiness probes, shutdown handling and structured logs.
- Reproducible npm installs, container deployment, CI, tests and community guides.

### Upgrade impact

- Use Node 24.14+, an explicit MongoDB database name, a strong unique API key and ROLE_IDS. Public browser origins require opt-in. Default listening address is loopback.
- Confirm GUILD_ID before upgrading. Legacy subscriptions acquire guild ownership. Resolve duplicate identities and active non-lifetime records missing valid deadlines before migration.
- Send strict JSON with string IDs and positive integer days. Check for HTTP 202 after writes. Missing subscriptions return 404. Expired active extensions resume from now.
- Review [migration and rollback](docs/installation.md) before deployment.

### Fixed

Public health checks bypass authentication. Expired memberships cannot be re-granted by full sync. Concurrent extensions serialize within one worker process. Failed Discord changes retain pending work. Internal service errors no longer return driver messages. Gateway state replaces recurring full-member downloads.

## 1.0.0 · Original repository baseline

Single-guild stats, status, subscription REST routes and five-minute expiry job.
