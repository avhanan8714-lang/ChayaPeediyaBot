# Contributing

Read the [conduct policy](CODE_OF_CONDUCT.md) and [license status](README.md#project-status). Licensing remains undecided. Discuss intended contributions with the owner before submitting code. For private reports use [SECURITY.md](SECURITY.md).

## Local checks

Use Node.js 24.14+ and npm. No Discord credentials or production database are required.

```sh
npm ci --ignore-scripts
npm run lint
npm run format:check
npm test
npm run coverage
npm run build
npm audit
```

Integration tests launch an isolated loopback MongoDB using mongodb-memory-server-core. On first use the package may download a MongoDB binary. For offline runs set `MONGOMS_SYSTEM_BINARY` to an installed mongod executable, `MONGOMS_VERSION` to its version and `MONGOMS_RUNTIME_DOWNLOAD=false`. The test suite ignores production MONGO_URI. Use `npm run format` for fixes. The build regenerates `dist/` from runtime sources. Never store work there.

Coverage thresholds are 90% lines, 80% branches and 75% functions on measured Node modules. Test permission failures, retries and cross-guild isolation where applicable. Include an upgrade and rollback plan for schema changes. Keep pull requests focused with reproducible steps, accessible screenshots using dummy data, and documentation for behavior changes. Avoid unrelated lockfile churn. Follow [extension examples](docs/architecture.md#extension-points).

## Good first contributions

- Add a test for an expired stats snapshot using Node mock timers. Assert a second guild's cache stays independent.
- Add a keyboard-only dashboard walkthrough and record any focus problems at 200% zoom.
- Add a PHP example for reading public stats, including a short timeout and a fallback for 429.

Check [the roadmap](ROADMAP.md) for work needing a design discussion. These are suggestions, not claims of open issues.
