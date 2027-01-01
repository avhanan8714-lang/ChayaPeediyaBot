# Chaya Peediya

![Node.js 24](https://img.shields.io/badge/Node.js-24-276749)
![Database MongoDB](https://img.shields.io/badge/database-MongoDB-146044)
![Release candidate](https://img.shields.io/badge/status-release_candidate-925005)

Self-hosted Discord memberships for communities that already have a website or back office. A trusted integration sets a member's entitlement. Chaya applies the Discord role, expires it when due and retries pending changes after outages.

- **Memberships** · Timed and lifetime roles, extensions, revocation and rejoin repair.
- **Administration** · Per-guild keys, role allowlists, a browser overview and manual sync.
- **Discord** · Optional welcome messages, private membership and statistics replies, and moderator timeouts.
- **Operations** · JSON events, health probes, Docker Compose and an optional private MongoDB service.

## Start locally

Use Node.js 24.14+ and a dedicated MongoDB database. Set up your bot and confirm the role hierarchy in the [installation guide](docs/installation.md). Upgrading from 1.x? **Back up your database and confirm `GUILD_ID` before first start.**

```sh
npm ci --ignore-scripts
cp .env.example .env
# Fill in the private values, primary guild and role allowlist.
npm run config:check
npm start
```

Check [readiness](http://127.0.0.1:3000/ready) and open the [local dashboard](http://127.0.0.1:3000/admin/). Use a single running replica. Keep guild keys on trusted systems.

![Dashboard showing membership and Discord counters and the role sync control](docs/dashboard.png)

_Actual dashboard capture with simulated data._

## How it works

```mermaid
flowchart LR
  Website[Trusted integration] --> API[Express API]
  Admin[Dashboard] --> API
  API --> Service[Membership service]
  Worker[Expiry and retries] --> Service
  Service <--> DB[(MongoDB)]
  Service --> Bot[Discord adapter]
  Bot <--> Discord
  Discord --> Events[Commands and joins]
  Events --> Service
```

[Install and deploy](docs/installation.md) · [Configure](docs/configuration.md) · [HTTP API](docs/api.md) · [Architecture](docs/architecture.md) · [Troubleshoot](docs/troubleshooting.md)

## Project status

Local 2.0.0-rc.1 candidate. Review [verification and release gates](docs/readiness.md), [changes](CHANGELOG.md) and the [roadmap](ROADMAP.md). No billing processor is included. Subscription decisions come from your own integration.

[Contribute](CONTRIBUTING.md) · [Conduct](CODE_OF_CONDUCT.md) · [Report security concerns](SECURITY.md)

**Licensing is pending owner approval.** This repository has no license grant. MIT is the proposed choice.
