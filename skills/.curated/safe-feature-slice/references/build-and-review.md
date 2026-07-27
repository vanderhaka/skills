# Build And Review

## Build

1. Select the proof loop before editing:
   - bug, deterministic domain rule, parser, state transition, auth, permissions, or money: `RED -> GREEN -> REFACTOR`;
   - low-risk net-new behaviour with no reproducible pre-change failure: acceptance -> implement -> focused verification;
   - existing behavior or refactor: `LOCK -> CHANGE -> VERIFY`;
   - UI: acceptance -> implement -> real runtime proof;
   - migration/provider: invariant or contract -> change -> boundary read-back;
   - config/scaffold/docs: baseline or exact check -> change -> rerun.
2. Implement the smallest coherent change in the canonical layer.
3. Add unsafe-edge and prior-behavior regression checks required by the risk.
4. Refactor only while the selected proof remains green.
5. Run focused checks first, then broader repo gates only when the changed surface or risk warrants them.
6. Execute the runtime/boundary/migration gates from `verification-and-report.md`.

Prefer explicit typed models, database constraints/RLS, transactions, idempotency, audit events, stale-version checks, and friendly recovery at the layer that owns the invariant.

## Review

Inspect whether the wrong actor can access/mutate data; client input can forge ownership/money/status; duplicated requests/replayed events duplicate effects; stale/concurrent operations violate state; failures leave partial state; critical events lack audit; tests mock away the dangerous boundary; or the new behavior drifts an older goal.

Classify each candidate:

- `Confirmed`: source/runtime evidence proves the path.
- `Missing evidence`: continue safe investigation.
- `Decision needed`: a material product/operational rule is genuinely absent.

Lead with confirmed file/line evidence, impact, fix, preserved intent, and proof. Do not convert preference, tool noise, or stale audit output into a defect.

## Risk Cases

For T1/T2 surfaces consider happy path, wrong actor/org, stale/expired entity, invalid amount/status, duplicate/replay, concurrent request, database/provider failure, missing audit, and rollback/recovery. Use real boundary tests where safe; do not mock away the invariant.
