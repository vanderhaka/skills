---
name: safe-feature-slice
description: Protect invariants while planning, building, continuing, or reviewing one risky or narrow feature slice. Use for a single slice, an existing slice-plan continuation, review/audit, or work involving money, permissions, ownership, destructive actions, webhooks, state transitions, migrations, integrations, generated artifacts, delivery, retention, or customer-visible records. Use plan-only for explicit planning; prefer feature-orchestrator for whole-feature delivery.
---

# Safe Feature Slice

## Outcome

Complete or assess one independently verifiable slice while preserving the feature invariant and prior intended behavior. Do not invent product decisions, hide required adjacent work inside the slice, or confuse a passing new path with regression safety.

## Working Brief

Before action, inspect relevant decisions, tests, contracts/types, domain logic, schema/RLS, APIs/jobs/webhooks, auth/ownership, UI/error/idempotency paths, generated outputs, and side-effect sinks. Record:

```text
Feature / slice:
Primary actor and trigger:
Core invariant:
Invariant IDs and authoritative sources:
Intentional behavior changes:
Previous intended behaviors preserved:
Unsafe outcomes:
Required outputs that must agree:
Dependencies and allowed write scope:
Evidence and assumptions:
Acceptance signal:
```

For audit-derived scope, reproduce every finding against current code. Mark stale findings `verified-resolved`; re-scope changed symptoms/root causes; sanity-check the probe that produced them.

## Classify And Disclose

| Branch | Condition | Required reference | Exit |
| --- | --- | --- | --- |
| `single-slice` | one actor/trigger/action/invariant/acceptance signal | [`build-and-review.md`](references/build-and-review.md) | slice verdict and evidence |
| `planned-slice` | a relevant plan has an eligible required slice | [`routing-and-orchestration.md`](references/routing-and-orchestration.md), then build/review | requested slice reconciled; stop unless broader continuation was explicit |
| `needs-plan` | several independently verifiable steps | routing reference, then build/review | plan current; requested eligible slices reconciled |
| `plan-only` | explicit plan/slice/sequence/review-plan/stop-before-build request | [`plan-only-mode.md`](references/plan-only-mode.md) | plan artifact verdict; no implementation |
| `review` | review/audit/already-built assessment | build/review reference | confirmed findings separated from decisions/evidence gaps |

For broad whole-feature delivery with a canonical dependency graph and parallel waves, route to `feature-orchestrator`. The routing reference owns classification, interview, risk tier, plan continuation, and delegation mechanics; do not duplicate them here.

## Universal Invariants

- Keep critical rules in the canonical domain/service/database boundary, not only UI or thin routes.
- Reuse shared types/contracts; never force progress with unsafe casts, ignored checks, weakened tests, swallowed errors, or permissive fallbacks.
- Do not trust client input for actor, ownership, role, permission, money, amount, or status.
- Protect auth/RLS/ownership, legal state transitions, idempotency/retries/replays, atomicity/concurrency, stale versions, auditability, and failure recovery as applicable.
- Start from every external side-effect sink and trace backwards. Every path must inherit all applicable global and local gates; provider success must acknowledge the exact target or be independently read back.
- Keep technical identity and business identity separate, and keep missing or unknown values from becoming false zero/success/deleted/sent states.
- One canonical rule result must reach every required workbook, email, UI, API, export, audit, or documentation output without independent recalculation.
- Run required non-destructive migrations through repo workflow; destructive/live/provider/deploy actions require separate authority.
- Preserve unrelated changes and keep cleanup outside the active slice.
- Obey active environment delegation/model/UI policy; never hard-code a model name.
- Repeated errors require root-cause research, not blind retries.

## Execution Spine

1. Resolve the branch and load its required reference before action.
2. Establish the working brief and risk tier; ask only unresolved material decisions.
3. Before implementation, invoke `invariant-audit` in `prevent` mode when the slice is T1/T2 or crosses two or more configuration, provider, persistence, state, generated-output, delivery, retention, build-harness, or completion-claim boundaries. Record its invariant IDs and proof obligations in the existing canonical plan or working brief. Do not create a competing plan.
4. In build mode, use the cheapest truthful proof loop: every slice needs a falsifiable completion check, but not every slice needs RED. For low-risk net-new behaviour with no reproducible pre-change failure, use acceptance -> implementation -> focused verification and do not manufacture RED. Use `RED -> GREEN -> REFACTOR` for bugs and deterministic risk rules, `LOCK -> CHANGE -> VERIFY` for existing behavior or refactors, acceptance plus real runtime proof for UI, and invariant/contract checks for migrations or providers.
5. Run focused regression, repo, runtime, boundary, migration, artifact, and integration gates required by the risk.
6. In review mode, lead with confirmed file/line evidence; separate hypotheses, missing evidence, and decisions.
7. Reconcile the plan if one exists. Stop after the requested or selected slice by default. Continue additional eligible slices only when the user explicitly asked for broad, all-slices, or keep-going execution, or when an inseparable dependency is recorded in the accepted slice.
8. Before assigning `PASS` to a T1/T2 or cross-layer slice, invoke `invariant-audit` in `verify` mode against the exact change target. Treat it as an independent falsification pass: reconstruct authority, inspect every required output and side-effect boundary, and do not accept the prevention ledger or implementation report as proof by itself.
9. Apply [`verification-and-report.md`](references/verification-and-report.md) before assigning a verdict.

## Completion Gate

`PASS` requires the invariant and requested behavior to be proven, previous intended behaviors regression-checked, every applicable runtime/boundary/migration gate complete, integration state safe, and every hard invariant from the prevention/verification contract reconciled. Use `PASS WITH RISKS` only for explicit non-critical evidence gaps, `BLOCKED` for missing decisions/dependencies/unsafe authority, and `FAIL` for a confirmed unsafe path, broken invariant, missing required output, or false completion claim.

Report intentional changes separately from preserved behaviors, list fresh evidence and skipped checks, assign implementation and behavior-preservation confidence `0-100`, state commit/push safety without performing it unless requested, and name one next action.

## Specialist Boundaries

- `invariant-audit`: prevention contract before risky implementation and independent cross-layer verification before completion.
- `feature-orchestrator`: whole-feature execution with one canonical graph.
- `code-review`: general correctness and structural review after implementation.
- `launch-critical-sweep`: catastrophic go-live blockers.
- `cap` / `babysit`: commit, push, PR, and merge only when requested.
