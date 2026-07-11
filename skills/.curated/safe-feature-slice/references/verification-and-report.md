# Verification And Report

## Runtime And Boundary Proof

Use real runtime verification when behavior depends on rendered UI, browser/session/navigation, file/OS interaction, responsive layout, auth callbacks, uploads/downloads, external callbacks, or any path that tests can pass while the product fails. Exercise the acceptance path and one relevant error/unsafe path. If required runtime proof is blocked, do not return `PASS`.

Rendered error proof must inspect visible text, not only HTTP status, thrown exceptions, or console output. Generated-type proof must regenerate the relevant artifacts before typecheck; cached/missing generated files are not a valid green.

For applicable critical paths verify auth/RLS/ownership, constraints, transaction/idempotency/concurrency, state transitions, audit, migration state, provider boundary, and recovery. Separate local, staging, deployment, provider, and production proof.

## Verdict And Report

Report:

- summary and files changed/reviewed;
- invariant and unsafe outcomes checked;
- intentional behavior changes;
- previous intended behaviors preserved and regression evidence;
- tests and runtime/boundary/migration evidence;
- subagent evidence when used;
- confirmed issues, skipped checks, and residual risk;
- `PASS | PASS WITH RISKS | BLOCKED | FAIL`;
- implementation confidence and behavior-preservation confidence `0-100`, each with evidence basis;
- `COMMIT + PUSH | COMMIT ONLY | DO NOT COMMIT | DO NOT PUSH YET`, as a recommendation only; and
- one required next action, plus an optional question only for truly non-required follow-up.

Do not score 95+ without all relevant automated, runtime, integration/migration, and workspace checks. Do not recommend commit/push while required verification remains pending or the slice is unsafe/partial.
