# Release assessment

Candidate **2.0.0-rc.1** on `hardening/self-hosted-platform`. This is a local assessment, with no published release or hosted CI result.

## Before and after

All 12 tracked files and the sole original commit `bb5a2a3` were reviewed. The baseline lacked a lockfile, tests, CI, sample environment, license and deployment artifacts. Its historical installed package versions are unknown.

| Area           | Original                                                                                                                                                                                                      | Candidate                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Data integrity | Unscoped find-then-create writes, no unique identity, inactive removal failures could be lost                                                                                                                 | Guild-scoped index, collision preflight, serialized updates and durable retries                   |
| API            | Raw error messages, unchecked JSON, wildcard CORS, health behind auth                                                                                                                                         | Bounded strict schemas, public probes, per-guild key comparison, rate limits and explicit origins |
| Discord        | Arbitrary requested roles, periodic full member fetch, sync could restore expired access                                                                                                                      | Checked allowlist, gateway snapshots, expiry-aware reconciliation and optional commands           |
| Operations     | Unawaited login and unmanaged timers                                                                                                                                                                          | Startup diagnostics, shutdown drain, deployment definitions and an operator dashboard             |
| Dependencies   | Fresh resolution of original production ranges produced two critical npm entries from one [MongoDB SRV advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c), including the dependent Mongoose package | Updated and locked production and development graph, native Node environment and watch support    |
| Community      | README only                                                                                                                                                                                                   | Contributor guide, security policy, conduct process, issue forms, PR checklist and roadmap        |

## Local verification

- Windows, Node 24.14.1, npm 11.11.0 and isolated MongoDB 8.3.1. 20 tests passed. Node coverage measured **95.16% lines, 88.93% branches, 84.62% functions**. The report covers loaded Node modules, excluding tests. Browser JavaScript, unimported legacy Config model, container setup and build scripts are outside that measurement.
- Integration tests use real HTTP and MongoDB with simulated Discord. Coverage includes schema upgrade, collisions, invalid legacy expiry, access isolation, retries after failure, concurrent extension, expiry, rate limiting and startup/shutdown.
- Fresh `npm ci --ignore-scripts`, ESLint, formatting and staged runtime build checked. Full and production npm audits reported zero known vulnerabilities. npm verified 226 package registry signatures and 63 attestations. No outdated direct packages were reported.
- Gitleaks 8.30.1 scanned reachable Git history and repository source. A synthetic Discord ID in the original integration test triggered the client-ID rule. Only its exact historical fingerprint is documented in `.gitleaksignore`. No credential findings requiring rotation. Private deployments, external systems and unreachable Git objects are outside scope.
- Headless Edge with simulated counters exercised dashboard login, refresh via sync, disconnect and 360-pixel layout. The README screenshot uses test values.
- Hadolint, actionlint and both Compose models checked locally. No Docker daemon, hosted Actions execution, live bot credentials or production data were used. The CI workflow includes an image build and temporary database migration check.

## OpenSSF review

Manual comparison against the [OpenSSF Scorecard checks](https://github.com/ossf/scorecard/blob/main/docs/checks.md). No numerical score is claimed.

| Checks                                                     | Evidence and next action                                                                                                                                                                                                                                               |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI-Tests, Dependency-Update-Tool, Security-Policy          | Workflow, weekly Dependabot configuration and SECURITY.md prepared. Confirm successful hosted runs and private reporting.                                                                                                                                              |
| Pinned-Dependencies, Token-Permissions, Dangerous-Workflow | Exact npm lock, image digests, commit-pinned actions, read-only contents, checkout credentials disabled, pull_request event. Review changes to binary downloads and hashes. See [GitHub's guidance](https://docs.github.com/en/actions/reference/security/secure-use). |
| Branch-Protection, Code-Review, Maintained, Contributors   | Owner must verify settings and actual review practices. One original commit cannot establish ongoing maintenance.                                                                                                                                                      |
| License, Signed-Releases, Packaging                        | No license approved, signed release or published package. MIT recommended subject to owner approval. Arrange provenance before distribution.                                                                                                                           |
| SAST, Fuzzing, Vulnerabilities                             | ESLint, secret scanning and dependency auditing provide partial coverage. Add dedicated static security analysis and fuzzing. Confirm hosted alerts.                                                                                                                   |

## Release gates

- [x] Local automated tests, coverage, lint, formatting, build and dependency checks.
- [x] Document migration, operator configuration, API behavior and rollback.
- [ ] Owner approves licensing, reporting channel, branch protection, required reviews and CI.
- [ ] Build and run containers on a Docker host. Confirm persistence across restart, private networking, health and restore from backup.
- [ ] Rehearse migration on a copy. Compare member/role counts and expiry dates, confirm primary guild ownership and reconcile duplicates.
- [ ] Test live Discord staging with low-privilege roles, timeout denials, welcome pings, slash command registration, disconnection and rejoin.
- [ ] Verify proxy limits, TLS, log retention, failure alerts, expected guild size and sync duration. Confirm pending counts clear.
- [ ] Review candidate with maintainers, authorize publication and prepare signed artifacts and final release notes.

## Sponsorship application description

Chaya Peediya is a self-hosted Node.js service that connects Discord role membership to a community's existing website. Administrators can set timed or lifetime access, review current membership totals and retry role changes from a browser. Developers can integrate through a guild-scoped HTTP API and run automated tests without a live Discord account. The local candidate includes migration checks, Docker deployment files and contribution guides. Sponsorship would support staging infrastructure, accessibility testing and maintenance of reliable role synchronization. An open-source license is pending owner approval. No adoption or usage figures are claimed.
