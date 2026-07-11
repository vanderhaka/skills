---
name: code-review
description: Review code changes or implementation plans for correctness, safety, tests, behavior preservation, and structural quality. Use for a current diff or named-file quick review, a PR/branch/full review, implementation-plan or code-focused design review, merge-readiness assessment, one strongest confirmed issue, or an explicitly strict/thermonuclear maintainability review. For JS/TS, use Fallow as required by mode.
---

# Code Review

## Outcome

Produce a read-only, findings-first merge judgment backed by source and runtime evidence. Do not approve code merely because the new path works; protect prior intended behavior and reject material structural drift. Do not edit unless the user separately asks for implementation.

## Select One Mode

| Mode | Trigger | Scope | Required disclosure |
| --- | --- | --- | --- |
| `quick` | current diff, named files, or implementation plan, concise review | narrow changed/planned surface | this file |
| `full` | PR, branch, repo area, merge readiness | all relevant lanes | this file; Fallow for JS/TS |
| `one` | single biggest/high-impact/actionable issue | strongest confirmed candidate only | [`references/one-mode.md`](references/one-mode.md) |
| `strict` | strict, thermonuclear, code-judo, deep maintainability | full review plus maximum structural pressure | [`references/strict-structural-bar.md`](references/strict-structural-bar.md); Fallow for JS/TS |

Ambiguous current-diff requests default to `quick`; ambiguous PR/branch/repo requests default to `full`. The disclosed references own the special mode mechanics and output variations; do not duplicate them here.

## Preflight

1. Check `pwd`, `git status --short --branch`, relevant diff/base, and a narrow tree.
2. Read repo instructions, changed files in full, nearby tests, public contracts, schema/migrations, configs, and docs needed to understand intended behavior.
3. Record previous intended behaviors, requested intentional changes, and the realistic unsafe outcomes before ranking findings.
4. Classify risk: `T1` money/auth/ownership/data/destructive/state/migration/webhook/customer records; `T2` integrations/jobs/admin/deploy/shared domain; `T3` display/copy/simple local logic.
5. Verify current framework/provider claims against primary current docs. Exclude secrets, raw `.env*`, dependencies, and generated output from broad reads.
6. For JS/TS, invoke `fallow` in `audit` mode for changed-code review or the suitable broad mode for repo review. It is mandatory in `full` and `strict`; in `quick`/`one`, record `skipped` and a concrete reason when it would add no evidence.

## Review Lanes

Run only applicable lanes, concurrently when active policy permits and scopes are independent:

- correctness/runtime and regression against prior behavior;
- security, auth, tenant/ownership, privacy, and secret exposure;
- money, state transitions, data, migrations, webhooks, queues, and integrations;
- tests and missing browser/runtime/provider/boundary proof; and
- structural maintainability.

Treat Fallow output as an inspection map, not an automatic finding. Confirm tool signals in source. A tool/config failure is evidence debt, not a product defect.

## Structural Bar

All modes evaluate conceptual load, ownership/boundaries, file growth, control-flow shape, type cleanliness, orchestration, and real-boundary tests. Prefer direct typed models, explicit boundaries, cohesive modules, atomic state changes, and tests at the real failure surface. A structural finding must name the concrete maintenance mechanism; style taste alone is not a finding.

The strict-mode reference is the authoritative detailed structural checklist; this file owns only the universal categories and evidence bar.

## Evidence And Ranking

A reported finding needs exact file/line or runtime evidence, a concrete failure or maintenance mechanism, impact, focused fix direction, verification, confidence, and the previous intent the fix must preserve. Label incomplete claims `Hypothesis` and keep them outside blocker lists.

Rank:

1. confirmed correctness/security/money/auth/data/destructive/migration/launch failures;
2. likely user-visible or operational regressions;
3. missing T1 invariant/ownership/state protection;
4. material structural regression or visible dramatic simplification;
5. realistic serious test gaps; then performance/observability/DX.

Do not pad. In `one` mode, follow its reference and return exactly one confirmed issue or its honest no-finding shape.

## Approval Gate

`PASS` requires no confirmed high-impact failure, no unjustified T1 proof gap, no clear architecture-boundary leak, no material spaghetti/optionality/wrapper growth, no unjustified 1,000-line threshold crossing, and no visible simpler structure that materially reduces risk. Otherwise return `PASS WITH RISKS`, `FAIL`, or `BLOCKED` and explain the unmet criterion.

Severity:

- `BLOCKER`: should not merge as-is.
- `MAJOR`: should fix before merge unless consciously accepted.
- `MODERATE`: real schedulable issue with understood risk.
- `MINOR`: include only when it is still material and no stronger issue displaces it.

## Output

Lead with ranked findings:

```text
[Severity] path:line — Title
Mechanism and impact:
Evidence:
Fix direction:
Preserve:
Verification:
Confidence: Confirmed | High | Hypothesis
```

Then report open questions, verdict, suggested next step, behavior-preservation confidence `0-100`, structural-quality confidence `0-100`, and for every JS/TS review:

```text
Fallow / structural-analysis evidence: <command> -> <pass|warn|fail|skipped>, <top signal or reason>
```

Separate previous intended behaviors, intentional changes, possible drift, and evidence. Missing Fallow disclosure makes a JS/TS review incomplete.

## Specialist Boundaries

- `launch-critical-sweep`: go-live catastrophic-risk decision.
- `safe-feature-slice`: one accepted risky fix or behavior-preserving refactor.
- `ripple`: one confirmed bug likely has siblings.
- `issue-fix-strategy`: multiple findings need executive priority/routing.
- `feature-orchestrator`: accepted multi-slice fixes need delivery.
- `cap`: verify/commit/push only when requested.

Recommend exactly one next step, plus at most one genuine alternative. A review request alone never authorizes fixes, commits, deploys, or publishing.
