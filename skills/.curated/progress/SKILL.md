---
name: progress
description: Discover and ship one high-value improvement in an existing product. Use when the user says progress, make progress, find and ship the best improvement, or continue a progress run, and the product target still needs evidence-based discovery plus one approval before feature-orchestrator execution.
---

# Progress

## Outcome

Find one worthwhile, non-overlapping product improvement, get one approval, then hand the accepted outcome to `feature-orchestrator` for complete delivery. `progress` owns target discovery, the approval boundary, and cross-worktree conflict detection. It does not create a second execution system.

Do not use it for a named feature, accepted issue set, one narrow fix, pure review, or chat-only planning. Route those directly to the appropriate execution or review skill.

## Canonical State

Keep only:

- `plans/progress-registry.md` — local coordination for concurrent progress runs.
- `plans/<slug>/plan.md` — one canonical `plan.md` after approval, owned by `feature-orchestrator`.

The registry is local-only unless the user explicitly approves committing it. Add these patterns to `.git/info/exclude` when needed:

```text
plans/progress-registry.md
plans/.progress-registry.lock/
```

Existing runs may retain older artifacts, but do not create or migrate duplicate progress, shared-contract, decision, verification, demo, summary, handoff, or worker-report files merely to satisfy an old template. Optional `decisions.md`, `verification.md`, `agent-runs/`, or handoff material follow the current `feature-orchestrator` and `handoff` contracts only when their evidence or continuity value justifies them.

## Stage 1: Conflict Preflight

Before scoring ideas:

1. Resolve the repo root, branch, status, and all worktrees.
2. Treat the first `git worktree list --porcelain` entry as the registry owner unless the user named another coordination checkout.
3. Read `plans/progress-registry.md`, every active `plans/*/plan.md`, and any legacy progress/handoff files needed to reconcile old runs.
4. Compare goals, write boundaries, routes, APIs, data, migrations, auth, billing, providers, generated files, lockfiles, and shared test resources.
5. Classify overlap:
   - `NONE`: safely disjoint.
   - `SEQUENCE`: valid idea, but a current run owns a dependency or mutable resource.
   - `BLOCKED`: same goal or unsafe overlapping ownership.

Do not propose work with unresolved `BLOCKED` overlap.

### Registry writes

Before each registry edit:

```bash
mkdir -p plans
mkdir plans/.progress-registry.lock
```

If the lock already exists, read its evidence and stop rather than clearing another run's lock. Record this run's slug, timestamp, and intended edit inside the acquired lock; update the registry; then remove only the lock this run created.

Use `proposed`, `approved`, `active`, `blocked`, `complete`, and `abandoned`. Refresh the entry after approval, worktree creation, accepted slices, blockers, and final proof. A stale entry is not silently abandoned; reconcile it against current worktrees, branches, plans, and handoff evidence.

## Stage 2: Read-Only Discovery

Inspect the smallest useful evidence set:

- product purpose and primary workflows;
- current user or operator friction;
- recent code, tests, routes, data models, and provider boundaries;
- existing plans, TODOs, failures, and obvious incomplete behavior;
- proof and demo surfaces.

Do not edit product code during discovery. Reject cosmetic-only work, speculative architecture, duplicates, work with weak boundary evidence, and ideas too broad to finish coherently.

Rank candidates by user/business impact, evidence strength, finishability, proof quality, dependency readiness, risk, and conflict status. Keep the shortlist small.

## Stage 3: One Approval

Present the strongest recommendation first:

```text
Recommended improvement:
Problem and evidence:
User/business impact:
Observable final behavior:
Likely ownership boundary:
Dependencies and conflicts:
Proof and under-60-second demo:
Main risk:
```

Ask once for approval because choosing the product target is material. Do not ask the user to approve routine technical details later. If rejected, present the next strongest non-conflicting candidate.

Before presenting the recommendation, record a `proposed` registry entry. After approval, re-read the registry and mark it `approved`.

## Stage 4: Isolated Delivery Setup

After approval:

1. Create or reuse one sibling worktree at `../<repo-name>-<slug>` on `codex/<slug>`.
2. Preserve every unrelated dirty or staged change.
3. Mark the registry entry `active`.
4. Load `feature-orchestrator`.
5. Create or reuse `plans/<slug>/plan.md` using its current graph contract.
6. Record the approved goal, previous intended behavior, intentional change, boundaries, conflict result, worktree/branch, acceptance signal, proof needs, and demo path in that plan.

## Stage 5: Feature-Orchestrator Handoff

The approved work now runs entirely through `feature-orchestrator`:

- complete its Intake, Graph plan, and Plan grill before any worker launch;
- make each graph node one independently completable delivery slice;
- keep serial contract, fixture, implementation, correction, and proof steps with one owner;
- launch at most one owner for each dependency-ready, conflict-free slice;
- leave unused worker capacity idle;
- derive waves dynamically from current dependencies and mutable-resource conflicts;
- choose the cheapest proof loop that can falsify the outcome—every slice needs proof, but not every slice needs RED;
- let the coordinator accept evidence once and update only `plan.md`.

The registry reserves boundaries; it does not schedule workers. A blocked slice does not stop disjoint ready slices.

## Stage 6: Delivery Proof

Apply `feature-orchestrator` final proof. At minimum reconcile:

- every accepted requirement and slice;
- targeted and relevant repo checks;
- real browser proof for user-visible work;
- boundary, migration, provider, deployment, and production evidence where applicable;
- previous intended behavior and intentional changes;
- skipped checks, residual risk, and preservation confidence;
- one under-60-second demo path or its exact blocker.

Update the registry to `complete` or `blocked` with the accepted evidence. Archive stale completed/abandoned entries only when current repo and worktree evidence supports it.

If verified work should be committed and pushed, use `cap`; `progress` itself does not stage, commit, push, deploy, or mutate live providers.

## Completion Gate

Finish only when the registry is reconciled, the approved outcome has a terminal `feature-orchestrator` verdict, the demo/proof boundary is honest, and exactly one next action is named.
