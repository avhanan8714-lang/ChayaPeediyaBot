# Roadmap

## Candidate evaluation

- Verify live Discord permissions and event ordering on a dedicated guild. Measure rate limits and role repair under realistic load.
- Exercise the hosted CI workflow and review deployment, branch protection and reporting settings. Complete [the release gates](docs/readiness.md).
- Test welcome images with more scripts, voice features with different lobby permissions, and the dashboard with screen readers.

## Future work

- Idempotency keys for payment integrations, member lookup and scoped, per-person dashboard sessions.
- Configurable profile retention, member export and erasure tooling. Add bounded historical reporting beyond the current two weeks.
- Voice room quotas per server, a manual orphan recovery tool and additional card templates.
- Distributed job coordination before any multi-writer deployment.

Proposals depend on operator feedback and testing. No dates are promised.
