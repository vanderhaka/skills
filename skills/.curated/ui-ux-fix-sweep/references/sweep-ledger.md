# Sweep Ledger

Create the canonical artifact in the repository's normal report location. If there is no convention, use `reports/ui-ux-fix-sweeps/<slug>.md`.

## Environment Gate

| Field | Record |
| --- | --- |
| Environment and base URL | Local, staging, production-like, or unknown; exact URL |
| Backend/API hosts | Known hosts and whether their data is disposable |
| Actor and auth mode | Role, fixture, or access blocker |
| Mutation authority | Read-only, approved disposable record, or blocked |
| Reset/reseed safety | Snapshot path/checksum, explicit approval, or prohibited |
| Production/external status | Untouched, read-only checked, or explicitly approved action |

## Route and Flow Coverage

| ID | Route/flow | Actor | State | Viewport | Data boundary | Result | Evidence | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

Use `covered`, `represented`, `blocked`, or `skipped` for route status. Record recovery/persistence separately from initial render.

## Findings

| ID | Priority | Route/viewport | User impact | Evidence | Source clue | Status |
| --- | --- | --- | --- | --- | --- | --- |

Use stable IDs such as `UX-SWEEP-001`. Each finding must include exact repro, expected/actual behavior, regression contract, and safe-to-exercise status.

## Closeout

List fixed findings with commits and proof, deferred decisions, blocked coverage, baseline failures, and environment/production status.
