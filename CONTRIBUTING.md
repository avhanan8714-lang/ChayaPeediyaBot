# Contributing

Read the [conduct policy](CODE_OF_CONDUCT.md) and [MIT license](LICENSE). Submit only code you have permission to contribute under these terms. Preserve [third-party notices](THIRD_PARTY.md) and flag license changes for review. For private reports use [SECURITY.md](SECURITY.md).

## Local checks

Use Node.js 24.14+ and npm. No Discord credentials or production database are required.

```sh
npm ci --ignore-scripts
npm run lint
npm run format:check
npm test
npm run coverage
npm run build
npm run test:browser
npm audit
npm audit signatures
```

Integration tests launch an isolated loopback MongoDB using mongodb-memory-server-core. On first use the package may download a MongoDB binary. For offline runs set `MONGOMS_SYSTEM_BINARY` to an installed mongod executable, `MONGOMS_VERSION` to its version and `MONGOMS_RUNTIME_DOWNLOAD=false`. The test suite ignores production MONGO_URI. Use `npm run format` for fixes. The build regenerates `dist/` from runtime sources. Never store work there.

The browser suite uses installed Edge in headless mode. Set `CHAYA_BROWSER=chrome` for installed Chrome. Add `-- --capture` to regenerate the README screenshots using temporary demo data. Review the changes before committing. Never point tests at production services.

Coverage thresholds are 90% lines, 80% branches and 75% functions on measured Node modules. Test permission failures, retries and cross-guild isolation where applicable. Include an upgrade and rollback plan for schema changes. Keep pull requests focused with reproducible steps, accessible screenshots using dummy data, and documentation for behavior changes. Avoid unrelated lockfile churn. Follow [extension examples](docs/architecture.md#extension-points).

## Good first contributions

- Add a unit test for the 25-room ceiling in `test/community.test.js` and verify the configured lobby stays intact.
- Add a test for an expired stats snapshot using Node mock timers. Assert a second guild's cache stays independent.
- Add a keyboard-only dashboard walkthrough and record any focus problems at 200% zoom.
- Add a PHP example for reading public stats, including a short timeout and a fallback for 429.

Check [the roadmap](ROADMAP.md) for work needing a design discussion. These are suggestions, not claims of open issues.
