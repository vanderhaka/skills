---
name: tdd-plan-grill
description: Stress-test an existing test-first, slice, or feature-orchestrator plan before implementation. Use when the user explicitly wants a standalone plan grill focused on completeness, independently completable slices, dependency safety, feasibility, proof choice, gates, or material ambiguity. Inside a running feature-orchestrator flow, use its packaged plan-grill stage instead.
---

# TDD Plan Grill

## Outcome

Make one existing `plan.md` executable without creating a competing plan or process. Fix evidence-backed structural defects directly, ask only material questions the repo cannot answer, and leave a clear verdict in the reviewed plan.

## Inputs

Accept:

- `plans/{slug}-tdd/plan.md` for a standalone test-first plan;
- `plans/{slug}/plan.md` for a standalone review of an orchestrated graph;
- `$tdd-plan-grill` when exactly one likely plan exists.

If no plan exists, route to `safe-feature-slice plan-only` or `feature-orchestrator`. Inside an active `feature-orchestrator` run, return control to its packaged `references/stages/plan-grill.md`; do not run a second grill.

## State Boundary

`plan.md` remains authoritative. `grill-review.md` is optional and exists only when the user requests a separate review artifact or audit requirements need a durable question-and-answer trail. Do not create it merely because an older template did.

## Review Contract

Read the full plan, repo instructions, relevant code/tests/contracts, and [`references/review-dimensions.md`](references/review-dimensions.md). Reject:

- missing accepted outcomes or preservation requirements;
- graph nodes that are files, fixtures, test phases, review passes, or implementation microsteps rather than independently completable slices;
- dependencies that do not unlock work;
- static parallel groups instead of a ready set derived from dependencies and mutable-resource conflicts;
- overlapping write or resource ownership;
- vague acceptance criteria or unsupported assumptions;
- proof that does not match the work type;
- missing browser, boundary, migration, provider, or production gates where risk requires them;
- invented workers, reports, or scaffolding.

Every slice needs a falsifiable completion check, but not every slice needs RED:

- bugs, deterministic domain rules, parsers, state transitions, auth, permissions, or money: `RED -> GREEN -> REFACTOR`;
- existing behavior or refactors: `LOCK -> CHANGE -> VERIFY`;
- UI: acceptance -> implement -> real browser proof;
- migrations/providers: invariant or contract -> change -> boundary read-back;
- config/scaffold/docs: baseline or exact check -> change -> rerun.

Do not manufacture RED, test implementation details, weaken assertions, over-mock the dangerous boundary, or add tests that cannot fail for the intended reason.

## Workflow

1. Resolve the single plan and read it fully.
2. Inspect only enough nearby source and tests to verify plan assumptions.
3. Rank defects by whether they change outcome coverage, slice boundaries, dependencies/conflicts, proof, or safety.
4. Apply safe, repo-evident corrections directly when the user asked to harden or update the plan.
5. Ask one material question at a time only when the answer changes product behavior, money, permissions, ownership, destructive actions, data/migration direction, external contracts, or another irreversible boundary.
6. Recompute the dependency-ready, conflict-free graph after changes. Do not store static worker waves.
7. Record one verdict in `plan.md`: `PASS`, `PASS WITH RISKS`, `BLOCKED`, or `FAIL`, with only unresolved risks and changed decisions.
8. Finish with the plan path, material changes, remaining blocker/risk, and one next action.

Do not pause for confirmation on routine corrections already authorized by the review request. Do not turn a sound plan into a larger one merely to demonstrate scrutiny.
