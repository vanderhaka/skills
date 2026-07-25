# Worker Contract

Use this reference before launching implementation workers.

## Allocation Gate

- Do not launch any subagent until `plan.md` contains the canonical graph and Plan grill has recorded `PASS` or `PASS WITH RISKS`.
- Each active worker owns exactly one slice, and each slice has at most one active worker.
- Count dependency-ready, conflict-free slices, not available agents. Unused worker slots remain idle. Default soft cap: 4 concurrent workers.
- Dispatch a wave through the environment's agent mechanism as concurrent calls in a single block, not one worker per turn. Serial dispatch of independent slices is a throughput defect, not caution.
- The same worker owns one slice end-to-end. Serial contract, fixture, implementation, correction, and proof steps stay with that owner.
- Do not create discovery, audit, review, documentation, or verification lanes merely to increase parallelism.
- Stop after two failed or rejected attempts on one slice. Mark it `BLOCKED` with exact evidence and re-plan instead of dispatching a third attempt.

## Launch Rule

Launch a worker only when:

- The slice's dependencies are accepted or not required.
- The slice has one observable outcome and one falsifiable acceptance check.
- Its files and mutable resources are disjoint from every other active slice.
- Required product decisions are resolved.
- A worker will reduce elapsed time or own implementation that the coordinator should not absorb locally.

Do not reassign serial internal steps. Reassignment is justified only when the owner is blocked or unavailable, the scope materially changes, or a completed slice has unlocked a genuinely independent downstream slice.

Model routing obeys the active environment's current policy. The prompt must be self-contained without copying unrelated plan ceremony.

## Proof Loop

Every slice needs a falsifiable completion check. Choose one loop:

- Bug, deterministic domain rule, parser, state transition, auth, permissions, or money: `RED -> GREEN -> REFACTOR`.
- Existing behavior or refactor: `LOCK -> CHANGE -> VERIFY`.
- UI or interaction: `acceptance -> implement -> browser proof`, plus focused logic tests where useful.
- Schema or migration: `invariant/dry run -> apply safely -> verify data and rollback boundary`.
- External provider: `contract/sandbox -> implement -> provider read-back`.
- Config or scaffolding: `baseline build/smoke -> minimal change -> rerun`.
- Documentation only: exact content and link checks; do not manufacture RED.

RED is required only when a pre-change failing behavior check provides real signal. If behavior already exists, lock it with characterization evidence instead of inventing a fake failure.

## Worker Rules

- Confirm dependencies, ownership, and the selected proof loop before editing.
- Stop and report `BLOCKED` if another active slice owns the same files or mutable resource.
- Prove the slice with a command scoped to the files you own. Do not run the whole-suite test command while other workers are active; it would pick up their half-finished files and fail for reasons unrelated to this slice. The coordinator runs the full suite at integration.
- For a bug or failure, reproduce it and state the root cause or current evidence-backed hypothesis before changing code.
- Do not edit `plan.md` or other canonical state.
- Do not spawn child agents, commit, push, deploy, revert unrelated changes, or widen scope.
- If an execution command is wrong, correct it once within the same slice; do not create a node or handoff.
- If the same error or failed fix repeats twice, stop blind retries, research current authoritative sources, then make one evidence-backed attempt.
- Fresh commands, browser checks, or boundary read-backs are evidence. Memory and confidence are not.

## Worker Brief

```text
You own one delivery slice end-to-end. You are not alone in the codebase.
Do not edit canonical plan state, spawn child agents, commit, push, deploy,
revert unrelated changes, or widen scope.

Feature:
Slice:
Outcome: When [actor/trigger], then [observable result].
Must preserve:
Must not:
Dependencies satisfied:
Owns:
Shared-resource conflicts:
Proof loop:
Accepted when:

Return:
- Files changed
- Root cause or reason no debugging was needed
- Acceptance evidence and exact result
- Previous behaviors checked
- Failed attempts or skipped checks
- Residual risk
- Recommendation: DONE | BLOCKED | NEEDS ATTENTION
```

Return the report directly. Write `agent-runs/{slice}-{attempt}.md` only when multi-session continuity, auditability, or repository rules require a durable report.

## Integration Rule

The coordinator verifies a completed slice once before accepting it:

- The observable outcome and preservation requirements are satisfied.
- Dependencies were accepted before work started.
- Changed files and mutable resources stayed inside ownership.
- The selected proof loop matched the work and has fresh evidence.
- Required browser, boundary, migration, or provider checks ran, or their skip consequence is explicit.
- No unrelated work, unauthorized mutation, or unsupported completion claim was absorbed.

Rerun the smallest authoritative acceptance check and inspect the changed files. A worker report is a claim, not proof. Add a graph slice only for newly discovered independently completable work, not for corrections, command mistakes, review steps, or report writing.
