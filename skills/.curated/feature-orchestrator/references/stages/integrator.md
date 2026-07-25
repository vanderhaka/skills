# Feature Integrator

## Purpose

Verify each completed slice once, update canonical state, and recompute the ready set.

## Workflow

1. Read `plan.md`, the worker report, and every changed file for the slice.
2. Verify:
   - the assigned outcome and preservation requirements
   - accepted dependencies before work began
   - exclusive file and mutable-resource ownership
   - the selected proof loop and fresh acceptance evidence
   - required browser, boundary, migration, or provider checks
   - absence of unrelated work or unauthorized mutation
3. Rerun the smallest authoritative acceptance check.
4. Run broader integration checks only when the changed boundary requires them.
5. Update the slice in `plan.md`:
   - `DONE` only with accepted evidence
   - `BLOCKED` with the exact blocker
   - `IN_PROGRESS` or `VERIFYING` when evidence is incomplete
6. Checkpoint an accepted slice as one commit before dependent work starts, so every slice keeps an exact diff and a recoverable boundary. Workers never run git mutations; push and ship stay with `cap` on request.
7. Add a new slice only for newly discovered independently completable work.
8. Recompute dependency-ready, conflict-free slices and immediately dispatch any that just became unblocked. Do not wait for the rest of the previous wave.

## Rules

- A worker's recommendation is a claim, not proof.
- Do not create separate review workers by default; coordinator verification is the integration boundary.
- Do not reassign corrections or command mistakes. Return them to the same slice owner unless materially blocked.
- Do not re-dispatch a slice a third time. After two failed or rejected attempts, block it and re-plan.
- Do not advance dependent slices until prerequisite evidence is accepted.
- Do not hide failed or skipped checks.
- Do not accept broad success from narrow evidence.
