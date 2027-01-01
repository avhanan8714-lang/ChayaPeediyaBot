# Roadmap

Priorities depend on testing and contributor availability. No dates are committed.

## Before 2.0

Complete the [release checklist](docs/readiness.md). Exercise Discord permissions and restarts on a test guild. Test migration and rollback on a representative copy, review dependency alerts and confirm the license and reporting channels with the owner.

## After the first stable release

1. **Recoverable integrations** — add idempotency keys and a read-only membership lookup. Verify duplicate webhook deliveries cannot extend time twice.
2. **Operational visibility** — expose paginated, access-controlled pending change details and retry age. Add retention controls and test exports and deletion.
3. **Delegated administration** — evaluate Discord OAuth and per-person scopes, with revocation and an audit trail. Keep existing trusted integrations compatible.

## Design discussions

Evaluate temporary voice channel ownership and cleanup, opt-in leveling and achievements, localized welcome cards and historical analytics. Each needs a privacy policy, bounded storage, permissions tests and a graceful disable path. Multiple writer replicas would also require distributed coordination. These features are outside the current candidate.
