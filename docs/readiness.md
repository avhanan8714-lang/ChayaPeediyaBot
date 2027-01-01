# Release readiness

**2.0.0-rc.2 is a local candidate.** Stable publication remains blocked on live Discord and hosted checks. No production data, live bot credentials, public release or repository settings changes were used.

## What changed

The original 12-file tree at `bb5a2a3` had one global secret, unrestricted role targets, no unique membership identity, a health route behind authentication and no lockfile or automated tests. Resolving the original production ranges yielded two critical npm entries linked to one [MongoDB SRV advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c). Historical installed versions were unknown.

The first local candidate added isolated memberships, permission checks, bounded API inputs, reconciliation, a dashboard, Docker and 20 tests. This iteration adds opt-in community features, separate dashboard credentials, versioned settings, documentation and eight additional tests. The [release notes](../CHANGELOG.md) describe compatibility changes.

## Evidence

| Check                                       | Local result                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js 24.14.1, npm 11.11.0, MongoDB 8.3.1 | 28 tests passed. 92.26% lines, 87.80% branches and 86.36% functions on loaded Node modules. Test sources excluded. Browser and deployment scripts assessed separately.                                                                                                                                                                                                                                                                                                            |
| Migration                                   | 600 synthetic records, 450 legacy backfills, 150 previously scoped records, complete field comparison, idempotent rerun and restoration to another collection. Separate tests reject duplicates and ambiguous expiries. No production restore claimed.                                                                                                                                                                                                                            |
| Dependencies                                | Clean install. Full and production audits found zero known vulnerabilities. npm verified 232 package signatures and 69 attestations. A local CycloneDX production inventory was generated for Windows.                                                                                                                                                                                                                                                                            |
| Build and automation                        | ESLint, Prettier, two staged runtime builds (all 28 file hashes matched), actionlint and Hadolint checked locally. Reproduce via [Contributing](../CONTRIBUTING.md).                                                                                                                                                                                                                                                                                                              |
| Docker                                      | Docker 28.3.3 with Compose 2.36.2 in disposable Alpine Linux on QEMU. Built the application image, verified non-root UID 1000, started authenticated MongoDB 8.0, migrated a synthetic row, checked HTTP health, dashboard, authorized summary and PNG output. Stubbed Discord correctly kept readiness at 503.                                                                                                                                                                   |
| Recovery                                    | The initial VM lacked AVX. CPU emulation provided AVX. A five-second MongoDB probe timed out under emulation. After allowing 45 seconds and checking the final database process, the recreated service became healthy and the migrated membership persisted.                                                                                                                                                                                                                      |
| Browser                                     | Headless Edge with synthetic Discord and temporary MongoDB exercised login, analytics table, setting persistence after reload, card design and decoding, role sync, disconnect, mobile layouts and the documentation page. Automated checks reported zero violations for the selected WCAG 2.0/2.1 A and AA rules. The one incomplete contrast result covered SVG labels. Their foreground #516660 on white gives 6.14 to 1. They cannot establish full accessibility compliance. |
| Secrets                                     | Gitleaks inspected the working source and reachable history. The only historical exception is a documented synthetic member ID in the original test fixture. No credential rotation indicated by this scan. Unreachable objects, external systems and private deployments are outside scope.                                                                                                                                                                                      |

## OpenSSF review

Manual comparison with [OpenSSF Scorecard checks](https://github.com/ossf/scorecard/blob/main/docs/checks.md). No numerical score was measured.

- **CI and dependency updates** — tests, browser checks, container checks, signatures, SBOM generation and weekly Dependabot updates are configured. Confirm hosted results.
- **Workflow permissions** — read-only contents, checkout credentials disabled, ordinary pull request triggers, pinned action commit IDs, image digests and checksum-verified Gitleaks download. Review [GitHub Actions hardening guidance](https://docs.github.com/en/actions/reference/security/secure-use).
- **Security policy and licensing** — MIT for original work, separate third-party notices, private reporting instructions. Confirm that the owner has enabled the reporting channel.
- **Outstanding checks** — verify protected branches and code review, enable dedicated static analysis, evaluate fuzzing and prepare signed releases. Maintenance and contributor history cannot be inferred from local changes.

## Release gates

- [x] Synthetic upgrade, failure handling, local tests, coverage thresholds, browser workflows, Docker and persistence.
- [x] Owner approval for MIT on owned code, contribution guides, release draft and third-party notices.
- [ ] Run hosted CI and review dependency alerts and repository protections.
- [ ] In an isolated Discord guild verify role hierarchy, renewal, expiry, timeouts, command removal, welcome file permissions, lobby cleanup, member rejoin and gateway reconnection. Confirm /ready returns 200. Never run destructive tests against production.
- [ ] Review accessibility manually, deployment resource limits, proxy and TLS configuration, retention, backup recovery and load on representative staging hardware.
- [ ] Obtain owner approval for push, merge, Pages publication and release. Follow the [publication kit](launch.md).

## Sponsorship description

Chaya Peediya Bot is a self-hosted Node.js service that connects Discord membership roles to an existing website. Developers can test against an isolated database and a simulated Discord environment. Administrators can enable server-specific community tools in a browser. Support would fund staging, accessibility testing and reliable integrations. The [Claude for Open Source draft](launch.md#claude-for-open-source-application-draft) makes no adoption or eligibility claims.
