# Chaya Peediya Bot

[![License MIT](https://img.shields.io/badge/license-MIT-116851)](LICENSE)
![Node.js 24](https://img.shields.io/badge/Node.js-24-276749)
![Database MongoDB](https://img.shields.io/badge/database-MongoDB-146044)
![Release candidate](https://img.shields.io/badge/version-2.0.0--rc.2-925005)

A self-hosted Discord bot for communities that manage memberships, voice rooms and member progress. Connect an existing website through the REST API and choose which features run in each server.

![Server dashboard with activity by day and per-server modules](docs/dashboard.png)

## Try it without Discord

In a checkout of this candidate, use Node.js 24.14 or newer and npm.

```sh
npm ci --ignore-scripts
npm run demo
```

Open [the local demo](http://127.0.0.1:3100). Switch the chart to **Voice minutes**, enable Voice XP under **Modules**, then design a welcome card and try **Sync roles**. The demo starts a temporary MongoDB, downloads a test binary on first use if needed, and uses simulated Discord data. Stop with Ctrl+C. Screenshots show that local demo.

## What you can run

| Module          | Behavior                                                                            |
| --------------- | ----------------------------------------------------------------------------------- |
| Memberships     | Timed and lifetime roles, renewals, expiry, rejoin recovery and persistent retries  |
| Temporary voice | Join a lobby to create a room. Empty rooms are cleaned up                           |
| Progress        | Message and voice XP, personal levels and six milestone badges                      |
| Welcome studio  | Customize text, heading, colors and artwork with a PNG preview                      |
| Insights        | Current presence and voice counts, 14-day activity chart and accessible daily table |
| Moderation      | Permission-checked, time-limited member timeouts                                    |

<details>
<summary>Welcome studio and mobile screenshots</summary>

![Welcome card designer with an orbit preview](docs/studio.png)

<img src="docs/mobile.png" width="360" alt="Dashboard on a 360-pixel-wide phone screen" />

</details>

## Connect a server

Set up your Discord bot and a dedicated MongoDB database using the [installation guide](docs/installation.md). Back up 1.x data and confirm the original guild ID before first start. From an installed checkout run:

```sh
npm run setup
npm run config:check
npm start
```

Open [the dashboard](http://127.0.0.1:3000/admin/). Use the guild ID and private `ADMIN_SECRET`. Give trusted membership integrations the separate `API_SECRET`. Use one running instance. [Docker Compose](docs/installation.md#docker-compose) supports a private MongoDB container or an existing database.

## Architecture

```mermaid
flowchart LR
  D[Dashboard] -->|Admin key| API[Express]
  W[Trusted website] -->|API key| API
  API --> S[Guild services]
  Bot[Discord gateway] --> E[Commands and events]
  E --> S
  T[Expiry and voice sampling] --> S
  S <--> DB[(MongoDB)]
  S --> R[Role and channel adapters]
  R --> Bot
```

[Configuration](docs/configuration.md) · [API](docs/api.md) · [Architecture](docs/architecture.md) · [Troubleshooting](docs/troubleshooting.md)

## Release and community

This is a release candidate. Live Discord validation and hosted checks remain pending. Review the [test report](docs/readiness.md), [release notes](CHANGELOG.md), [publication kit](docs/launch.md) and [roadmap](ROADMAP.md).

[Contribute](CONTRIBUTING.md) · [Conduct](CODE_OF_CONDUCT.md) · [Private security reports](SECURITY.md) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY.md)
