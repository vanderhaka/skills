---
name: feature-orchestrator
description: Orchestrate whole-feature delivery through one canonical dependency graph, safe parallel worker waves, integration, and final proof. Use when the user wants a broad multi-slice feature or accepted issue set implemented, many workers coordinated, or tracked keep-going-until-complete execution. Use issue-fix-strategy first when messy findings have not been triaged.
---

# Feature Orchestrator

## Outcome

Deliver the complete accepted scope through one dependency graph. Continue until every required node is `DONE`, `ALREADY_RESOLVED`, `SKIPPED` with an accepted reason, or `BLOCKED` by an exact external condition. Do not call the feature complete from the last worker's report alone.

## Canonical State

Create or reuse `plans/<feature-slug>/`:

- `plan.md` — brief, graph, nodes, dependencies, risk, worker plan.
- `progress.md` — the only live feature status.
- `decisions.md` — material decisions, safe defaults, assumptions, blockers.
- `verification.md` — requirement proof, skipped checks, residual risk, behavior-preservation confidence.
- `agent-runs/` — one immutable report per worker attempt.

Only the coordinator and integrator edit `progress.md`. Workers write reports. Before creating or changing these artifacts, read [`references/graph-and-progress.md`](references/graph-and-progress.md); its schemas are authoritative.

## Stage Contract

Run these stages in order. Load the named reference before executing a stage; the references own stage mechanics.

| Stage | Authoritative reference | Entry | Checkable exit |
| --- | --- | --- | --- |
| Intake | [`stages/intake-grill.md`](references/stages/intake-grill.md) | feature or accepted triage exists | material decisions resolved or explicitly blocked; `decisions.md` current |
| Graph plan | [`stages/graph-plan.md`](references/stages/graph-plan.md) | intake exit satisfied | every accepted requirement/issue maps to a valid node in `plan.md` and `progress.md` |
| Plan grill | [`stages/plan-grill.md`](references/stages/plan-grill.md) | graph exists | `PASS`, `PASS WITH RISKS`, `BLOCKED`, or `FAIL` recorded with required plan edits |
| Worker execution | [`worker-contract.md`](references/worker-contract.md) | unblocked disjoint nodes exist | each attempt has a scoped report and fresh node-gate evidence |
| Integration | [`stages/integrator.md`](references/stages/integrator.md) | worker reports returned | reports independently verified, accepted state recorded, graph recomputed |
| Final proof | [`stages/proof.md`](references/stages/proof.md) | no required executable node remains | every requirement has fresh proof in `verification.md` |

Do not restate stage instructions in this file or invent a retired standalone stage skill. If `plan.md` is missing at plan-grill, return to the packaged graph-plan reference in-session.

## Universal Invariants

- Preserve unrelated worktree changes and the previous intended behaviors recorded at intake.
- One node has one primary actor/trigger, one observable `When X, then Y`, one protected invariant, explicit dependencies, expected files, disjoint write boundary, tests, gates, exit evidence, and originating issue IDs where applicable.
- Ask only material questions that repo evidence cannot answer. Record routine safe defaults without interrupting the user.
- Never delegate unresolved product decisions.
- Never parallelize shared git state, lockfiles, migrations against one DB, tests sharing mutable state, deploys, generated files, or overlapping write scopes.
- Obey the active environment's current delegation and model-routing policy. Do not hard-code provider/model names here.
- Workers never commit, push, deploy, mutate `progress.md`, or widen scope. The coordinator independently verifies their claims.
- UI nodes require real rendered browser proof under the active environment's UI policy.
- Current third-party behavior requires current primary documentation.
- A repeated failure gets root-cause investigation, not blind retries.
- Destructive actions, live-data mutation, provider changes, deployment, push, and other separately governed actions require their own authority.

## Intake From Findings

When review output, logs, complaints, screenshots, or audits are the starting point:

1. Run `issue-fix-strategy` first only when there is no accepted triage.
2. Preserve accepted IDs, priorities, root causes, fix waves, behavior protections, proof requirements, and confidence notes.
3. Reproduce stale or weak findings before graphing them; drop or downgrade noise with evidence.
4. Map every accepted issue ID to at least one node. Combine IDs only when actor/trigger, behavior, invariant, write boundary, and proof gate match.
5. Preserve the requested execution boundary, including first-slice-only requests.

## Coordination Loop

1. Verify repo instructions, worktree state, current artifacts, and accepted scope.
2. Execute Intake, Graph plan, and Plan grill using their references.
3. Launch the largest safe wave of dependency-ready, disjoint nodes using the worker contract.
4. Execute Integration. Independently inspect scope, read changed files, rerun gates, and accept or reject each report.
5. Update `progress.md` only for verified state, then recompute dependencies and continue.
6. When no executable node remains, execute Final proof.

A blocked node does not stop independent safe nodes. A failed or incomplete worker remains `IN_PROGRESS` or `BLOCKED` with its exact evidence. Never silently skip a gate.

## Helper Boundaries

- `grill-me`: durable product/domain decision discovery before graph planning.
- `codebase-design`: module/interface/seam decision needed by the graph.
- `prototype`: disposable evidence for an unresolved UI/state/workflow question.
- `safe-feature-slice`: specialist discipline for one high-risk node, not a second canonical plan.
- `code-review`: independent post-delivery scrutiny.
- `cap`: final verify/commit/push only when requested.
- `sonnet-handoff`: explicit-only provider adapter; use only when the user invoked it and the runtime is verified compatible.

Do not create competing `plans/*-tdd/` or `plans/*-stepwise/` state for the same feature.

## Completion Gate

Mark `COMPLETE` only when:

- every accepted requirement and issue ID is reconciled;
- every required node has an accepted terminal state;
- targeted and relevant repo gates pass or each skip has a stated consequence;
- browser, boundary, migration, provider, and deployment evidence is separated and present where applicable;
- `verification.md` distinguishes previous intended behaviors from intentional changes and scores preservation confidence `0-100`; and
- no positive claim relies only on memory, expectation, or a worker report.

## Final Response

Report summary, canonical plan/progress paths, node counts by state, waves run, intentional changes, preserved behaviors, fresh verification, skipped checks, residual risk, confidence, and exactly one next action. If incomplete, name the next unblocked node or exact blocker.
