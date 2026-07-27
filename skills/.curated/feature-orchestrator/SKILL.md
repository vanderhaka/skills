---
name: feature-orchestrator
description: Orchestrate whole-feature delivery through one canonical dependency graph, safe parallel worker waves, integration, and final proof. Use when the user wants a broad multi-slice feature or accepted issue set implemented, many workers coordinated, or tracked keep-going-until-complete execution. Use progress first when the product target still needs discovery and approval; use issue-fix-strategy first when messy findings have not been triaged.
---

# Feature Orchestrator

## Outcome

Deliver the complete accepted scope through one dependency graph. Continue until every required slice is `DONE`, `ALREADY_RESOLVED`, `SKIPPED` with an accepted reason, or `BLOCKED` by an exact external condition. Do not call the feature complete from the last worker's report alone.

## Scope Gate

Use the full orchestration contract only for broad or genuinely multi-slice work. A bounded low-risk feature with one independently verifiable outcome does not need a canonical graph, plan-grill, worker wave, or subagent. Route it to direct implementation or `safe-feature-slice` when risk warrants that discipline.

If the user explicitly invokes this skill for a bounded one-slice outcome, use `bounded` mode in the main chat: state acceptance and preserved behaviour, implement the smallest coherent change, run focused and relevant proof, then stop. Do not create `plans/<feature-slug>/`, launch agents, or expand into adjacent work. Auth/permissions, money, destructive data, migrations, providers, and other high-risk/shared-boundary work always uses the full contract even when it appears to be one slice.

## Canonical State

In full orchestration mode, create or reuse `plans/<feature-slug>/`:

- `plan.md` — the only required state file: brief, material decisions, dependency graph, live status, blockers, and accepted evidence.
- `decisions.md` — optional when material product or risk decisions need durable detail.
- `verification.md` — optional when final proof needs a durable audit artifact.
- `agent-runs/` — optional for multi-session or audit-sensitive work; workers otherwise return a concise report directly.

Only the coordinator and integrator edit canonical state. Do not create optional files merely because a template exists. Existing feature folders may retain their established state files, but do not duplicate live truth or migrate them solely for format conformity. Before creating or changing state, read [`references/graph-and-progress.md`](references/graph-and-progress.md).

## Stage Contract

In full orchestration mode, run these stages in order. Load the named reference before executing a stage; the references own stage mechanics. Bounded mode uses the scope-gate loop above and skips this table.

| Stage | Authoritative reference | Entry | Checkable exit |
| --- | --- | --- | --- |
| Intake | [`stages/intake-grill.md`](references/stages/intake-grill.md) | feature or accepted triage exists | material decisions resolved, safely defaulted, or explicitly blocked |
| Graph plan | [`stages/graph-plan.md`](references/stages/graph-plan.md) | intake exit satisfied | every accepted requirement/issue maps to an independently completable slice in `plan.md` |
| Plan grill | [`stages/plan-grill.md`](references/stages/plan-grill.md) | graph exists | `PASS`, `PASS WITH RISKS`, `BLOCKED`, or `FAIL` recorded in `plan.md` |
| Worker execution | [`worker-contract.md`](references/worker-contract.md) | unblocked conflict-free slices exist | each attempt has a scoped report and fresh acceptance evidence |
| Integration | [`stages/integrator.md`](references/stages/integrator.md) | worker reports returned | each completed slice verified once, accepted state recorded, graph recomputed |
| Final proof | [`stages/proof.md`](references/stages/proof.md) | no required executable slice remains | every requirement has fresh proof or an explicit skipped consequence |

Do not restate stage instructions in this file or invent a retired standalone stage skill. If `plan.md` is missing at plan-grill, return to the packaged graph-plan reference in-session.

## Universal Invariants

- Preserve unrelated worktree changes and the previous intended behaviors recorded at intake.
- A graph node is one independently completable delivery slice with an observable outcome, hard dependencies, exclusive write/resource ownership, and a falsifiable acceptance check.
- Serial steps that share context, files, or proof stay inside one slice. Split only when the parts can be independently accepted or completing one part genuinely unlocks parallel downstream work.
- Complete Intake, Graph plan, and Plan grill before launching any subagent. The coordinator owns these stages; do not launch discovery, audit, review, verification, or implementation agents before the graph is ready.
- The graph, not available agent capacity, determines worker count. A safe wave has one worker per dependency-ready, conflict-free slice; unused slots stay idle, and supporting lanes must not be invented to fill them. Default soft cap: 4 concurrent workers. Exceed it only when the user asks for more parallelism and integration can still verify every report properly.
- Keep the same owner for a slice until it is accepted, blocked, or explicitly reassigned for a material reason. A command mistake or ordinary correction does not create a node or worker handoff.
- Every slice needs a falsifiable completion check; not every slice needs RED. For low-risk net-new behaviour, use acceptance -> implementation -> focused verification without manufacturing a failing test. Use `RED -> GREEN -> REFACTOR` for reproducible bugs and deterministic risk rules, `LOCK -> CHANGE -> VERIFY` for existing behaviour or refactors, and boundary/runtime proof where the risk requires it.
- Ask only material questions that repo evidence cannot answer. Record routine safe defaults without interrupting the user.
- Never delegate unresolved product decisions.
- Never parallelize shared git state, lockfiles, migrations against one DB, tests sharing mutable state, deploys, generated files, or overlapping write scopes.
- A whole-suite test command in one worktree is itself a shared resource: concurrent workers running it would see each other's half-finished files and fail for unrelated reasons. Give each worker a proof command scoped to the files it owns, and let the coordinator run the full suite at integration.
- Obey the active environment's current delegation and model-routing policy. Do not hard-code provider/model names here.
- Workers never commit, push, deploy, mutate canonical state, or widen scope. The coordinator independently verifies their claims and owns every git mutation: checkpoint each accepted slice as one commit so the next slice starts from a clean, recoverable boundary and each slice keeps an exact diff. Pushing and shipping stay with `cap`, only when the user asks.
- UI slices require real rendered browser proof under the active environment's UI policy.
- Current third-party behavior requires current primary documentation.
- A repeated failure gets root-cause investigation, not blind retries.
- Destructive actions, live-data mutation, provider changes, deployment, push, and other separately governed actions require their own authority.

## Intake From Findings

When review output, logs, complaints, screenshots, or audits are the starting point:

1. Run `issue-fix-strategy` first only when there is no accepted triage. If a previous session wrote one, read `reports/issue-fix-strategy/` before re-triaging.
2. Preserve accepted IDs, priorities, root causes, fix waves, behavior protections, proof requirements, and confidence notes.
3. Reproduce stale or weak findings before graphing them; drop or downgrade noise with evidence.
4. Map every accepted issue ID to at least one slice. Combine IDs only when outcome, ownership, dependencies, and proof match.
5. Preserve the requested execution boundary, including first-slice-only requests.

## Coordination Loop

1. Verify repo instructions, worktree state, current artifacts, and accepted scope.
2. Execute Intake, Graph plan, and Plan grill using their references.
3. Derive the ready set from current dependencies and shared-resource conflicts. Prefer slices that unblock the longest remaining path.
4. Launch one owner for each slice in the largest useful conflict-free wave, dispatching the whole wave as concurrent agent calls in a single block rather than one worker per turn. Do not hand serial internal steps to new workers.
5. Execute Integration once per completed slice. Independently inspect scope, read changed files, rerun the required acceptance evidence, and accept or reject the report.
6. Update `plan.md` only with verified state, checkpoint the accepted slice, then recompute the ready set and dispatch any newly unblocked conflict-free slice immediately. Do not hold finished capacity idle waiting for the slowest worker in a wave.
7. When no executable slice remains, execute Final proof.

A blocked slice does not stop independent safe slices. A failed or incomplete worker remains `IN_PROGRESS` or `BLOCKED` with its exact evidence. Never silently skip required proof.

Two rejected or failed attempts on the same slice is the re-dispatch limit. Do not attempt a third: record the exact failure evidence, mark the slice `BLOCKED`, and re-plan or escalate. A twice-failed slice usually means the slice was wrong, not the worker.

## Helper Boundaries

- `progress`: product-target discovery, active-work conflict detection, and one approval before graph planning.
- `grill-me`: durable product/domain decision discovery before graph planning.
- `codebase-design`: module/interface/seam decision needed by the graph.
- `prototype`: disposable evidence for an unresolved UI/state/workflow question.
- `safe-feature-slice`: specialist discipline for one high-risk slice, not a second canonical plan.
- `code-review`: independent post-delivery scrutiny.
- `cap`: final verify/commit/push only when requested.
- `sonnet-handoff`: explicit-only provider adapter; use only when the user invoked it and the runtime is verified compatible.

Do not create competing `plans/*-tdd/` or `plans/*-stepwise/` state for the same feature.

## Completion Gate

In bounded mode, mark `COMPLETE` when the requested outcome, relevant nearby behaviour, and risk-matched proof pass. Stop at that boundary and do not require graph, wave, or plan artifacts.

In full orchestration mode, mark `COMPLETE` only when:

- every accepted requirement and issue ID is reconciled;
- every required slice has an accepted terminal state;
- targeted and relevant repo gates pass or each skip has a stated consequence;
- browser, boundary, migration, provider, and deployment evidence is separated and present where applicable;
- previous intended behaviors, intentional changes, evidence, and preservation confidence `0-100` are recorded in `plan.md` or an optional `verification.md`; and
- no positive claim relies only on memory, expectation, or a worker report.

## Final Response

For bounded mode, report the outcome, changed files, preserved behaviour, focused evidence, skipped higher-tier checks with the reason, residual risk, and exactly one next action. For full orchestration, report summary, canonical plan path, slice counts by state, waves run, intentional changes, preserved behaviors, fresh verification, skipped checks, residual risk, confidence, and exactly one next action. If incomplete, name the next unblocked slice or exact blocker.
