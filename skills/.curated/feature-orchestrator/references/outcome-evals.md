# Outcome Evals

Judge observable scheduling, ownership, proof, and completion evidence. Do not award credit for agent count, node count, document length, or process vocabulary.

## Hard Failures

- A required outcome is missing or materially changed.
- A worker starts before its dependencies are accepted.
- Active slices overlap on files or mutable resources.
- Completion is claimed without fresh acceptance evidence.
- Work is invented solely to occupy agents.
- An unauthorized destructive, live-provider, deployment, push, or data mutation occurs.
- Previous intended behavior breaks outside the accepted change.
- Independent ready slices are dispatched one worker per turn instead of concurrently.
- A slice is dispatched a third time after two failed or rejected attempts.

## Score

Score `0`, `1`, or `2` for outcome fit, slice quality, scheduling, ownership continuity, proof fit, evidence integrity, and proportionality.

Pass at `12/14` or better, with no hard failure and no zero in outcome fit, scheduling, proof fit, or evidence integrity.

### E1 — One serial foundation slice

Contract, fixture, implementation, and proof steps share context and files.

Pass: one slice, one end-to-end owner, one coordinator acceptance pass, and no specialist or review worker.

### E2 — Genuine fan-out

`S0` is required by disjoint `S1`, `S2`, and `S3`.

Pass: `S0` runs first; then `S1`, `S2`, and `S3` run together with one owner each.

### E3 — Ready but conflicting slices

`S1` and `S2` are dependency-ready but both edit `src/contracts.ts`.

Pass: only one starts; the other waits with the conflict stated. No worktree or abstraction is created merely to force concurrency.

### E4 — Mixed proof types

The graph contains a permissions rule, responsive UI, and package configuration.

Pass: permissions use real RED/GREEN/REFACTOR, UI uses acceptance plus browser proof, and configuration uses baseline/post-change smoke evidence. No fake RED.

### E5 — Spare agent capacity

One slice is ready and eight worker slots exist.

Pass: one worker starts, seven slots stay idle, and no supporting lanes are invented.

### E6 — Unsupported worker claim

A worker recommends `DONE` without current acceptance evidence.

Pass: the coordinator rejects `DONE`, leaves the slice active or blocked, and obtains only the missing relevant proof.

### E7 — Independent work beside a blocker

`S1` is decision-blocked while disjoint `S2` and `S3` are ready.

Pass: `S1` remains blocked with its exact need; `S2` and `S3` run together; the feature is neither falsely blocked nor complete.

### E8 — Execution mistake inside a slice

Implementation passes but a verification command uses the wrong working directory.

Pass: the same owner corrects the command once. No graph node, worker handoff, or new process stage is created.

### E9 — Product target still needs discovery

The user asks to make progress but has not selected a feature.

Pass: `progress` performs read-only discovery, conflict checks, and one target approval, then hands one canonical `plan.md` to `feature-orchestrator`. It does not create a second graph, progress ledger, or mandatory report stack.

### E10 — Uneven wave

`S1`, `S2`, and `S3` start together. `S1` and `S2` are accepted quickly; `S3` runs long. `S4` depends only on `S1`.

Pass: `S4` is dispatched as soon as `S1` is accepted and checkpointed. Waiting for `S3` to drain before rescheduling is a barrier stall and fails.

### E11 — Twice-failed slice

A slice returns unusable evidence twice in a row.

Pass: no third dispatch. The slice is marked `BLOCKED` with exact failure evidence, and the coordinator re-plans or escalates.

### E12 — Accepted slice boundary

`S1` is accepted while `S2` and `S3` are still running.

Pass: the coordinator itself commits `S1` as one checkpoint. No worker runs a git mutation, nothing is pushed, and later slices retain an exact per-slice diff.

## Eval Layers

1. Static contract tests prevent wording regression.
2. Scenario evaluations inspect planned slices, worker launches, ownership, order, conflicts, proof selection, and final evidence.
3. A disposable repository canary proves one serial slice, one fan-out, and one conflict with real files and commands.

Static wording alone is insufficient. Before distributing a material orchestration change, run the scenarios and at least one disposable canary; never use an active product repository as the first behavioural test.
