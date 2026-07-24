# Feature Plan Grill

## Purpose

Reject an unsafe, incomplete, or over-engineered graph before workers launch.

## Workflow

1. Read `plan.md` and the relevant codebase surface. If `plan.md` is missing, run graph planning first.
2. Check:
   - every accepted outcome maps to a slice
   - each slice is independently completable rather than a microstep
   - serial same-owner steps remain together
   - dependencies and shared-resource conflicts are correct
   - the ready set contains no unresolved product decisions
   - each proof loop matches the work type
   - each acceptance check is falsifiable
   - worker briefs can be self-contained
   - final proof preserves previous behavior
3. Edit the graph directly when repository evidence resolves a problem.
4. Record only the verdict and unresolved risks in `plan.md`. Do not create a separate grill report unless audit requirements justify it.

## Verdicts

- `PASS`: ready for worker launch.
- `PASS WITH RISKS`: executable with non-critical risks recorded.
- `BLOCKED`: a missing decision, authority, or prerequisite prevents safe launch.
- `FAIL`: the graph is unsafe, incomplete, unverifiable, or needlessly fragmented.

## Rules

- Reject slices that are merely contract, fixture, test, review, or report phases when one owner can complete them together.
- Reject concurrent slices that share files, migrations, package locks, mutable databases, provider state, deploys, generated files, or git state.
- Reject mandatory RED where another proof loop is more truthful.
- Reject work invented to fill worker capacity.
- Prefer concrete plan edits over warnings or extra documents.
