---
name: code-review
description: Review code changes or implementation plans for correctness, safety, tests, behavior preservation, structural quality, and merge readiness. Use for a current diff or named-file quick review, a PR/branch/full review, implementation-plan or code-focused design review, one strongest confirmed issue, or an explicitly strict/thermonuclear maintainability review. For cross-layer T1/T2 work, use invariant-audit as the specialist contract-completeness lane. For JS/TS, use Fallow as required by mode.
---

# Code Review

## Outcome

Produce a read-only, findings-first merge judgment backed by source and runtime evidence. Do not approve code merely because the new path works; protect prior intended behavior and reject material structural or contract drift. Do not edit unless the user separately asks for implementation.

## Select One Mode

| Mode | Trigger | Scope | Required disclosure |
| --- | --- | --- | --- |
| `quick` | current diff, named files, or implementation plan, concise review | narrow changed/planned surface | this file |
| `full` | PR, branch, repo area, merge readiness | all relevant lanes | this file; Fallow for JS/TS; invariant-audit verify for applicable T1/T2 cross-layer work |
| `one` | single biggest/high-impact/actionable issue | strongest confirmed candidate only | [`references/one-mode.md`](references/one-mode.md) |
| `strict` | strict, thermonuclear, code-judo, deep maintainability | full review plus maximum structural pressure | [`references/strict-structural-bar.md`](references/strict-structural-bar.md); Fallow for JS/TS; invariant-audit verify for applicable cross-layer work |

Ambiguous current-diff requests default to `quick`; ambiguous PR/branch/repo requests default to `full`. The disclosed references own the special mode mechanics and output variations; do not duplicate them here.

## Preflight

1. Check `pwd`, `git status --short --branch`, relevant diff/base, and a narrow tree.
2. Read repo instructions, changed files in full, nearby tests, public contracts, schema/migrations, configs, and docs needed to understand intended behavior.
3. Record previous intended behaviors, requested intentional changes, authoritative requirements, approved deferrals, and realistic unsafe outcomes before ranking findings.
4. Classify risk: `T1` money/auth/ownership/data/destructive/state/migration/webhook/customer records; `T2` integrations/jobs/admin/deploy/shared domain/generated artifacts/delivery/retention; `T3` display/copy/simple local logic.
5. Verify current framework/provider claims against primary current docs. Exclude secrets, raw `.env*`, dependencies, and generated output from broad reads.
6. For JS/TS, load the `fallow` skill now (Claude Code: call the Skill tool with `fallow`; Codex: read the `$fallow` skill's `SKILL.md`) and run it in `audit` mode for changed-code review or the suitable broad mode for repo review. It is mandatory in `full` and `strict`; in `quick`/`one`, record `skipped` and a concrete reason when it would add no evidence.
7. When a T1/T2 change crosses at least two configuration, provider, persistence, state, generated-output, delivery, retention, build-harness, or completion-claim boundaries, load the `invariant-audit` skill now (Claude Code: call the Skill tool with `invariant-audit`; Codex: read the `$invariant-audit` skill's `SKILL.md`) and run it in `verify` mode against the exact target. Use its detector catalogue and evidence collector as a specialist lane, then independently confirm every candidate before reporting it.

## Review Lanes

Run only applicable lanes, concurrently when active policy permits and scopes are independent:

- correctness/runtime and regression against prior behavior;
- security, auth, tenant/ownership, privacy, and secret exposure;
- money, state transitions, data, migrations, webhooks, queues, and integrations;
- authority-to-code contract coverage, global gate propagation, side-effect acknowledgement, business-key uniqueness, output parity, build-harness coverage, and completion-claim accuracy;
- tests and missing browser/runtime/provider/boundary proof; and
- structural maintainability.

Treat Fallow and invariant-audit collector output as inspection maps, not automatic findings. Confirm tool signals in source, authority, and executable behavior. A tool/config failure is evidence debt, not a product defect.

## Structural Bar

All modes evaluate conceptual load, ownership/boundaries, file growth, control-flow shape, type cleanliness, orchestration, and real-boundary tests. Prefer direct typed models, explicit boundaries, cohesive modules, atomic state changes, and tests at the real failure surface. A structural finding must name the concrete maintenance mechanism; style taste alone is not a finding.

The strict-mode reference is the authoritative detailed structural checklist; this file owns only the universal categories and evidence bar.

## Cross-Layer Bar

For applicable high-risk work, review from the side-effect sinks and required outputs backwards rather than only from changed functions forwards. Confirm:

- every applicable global and local gate reaches every sink;
- success acknowledges the exact external target or is independently read back;
- ambiguous results do not create false success or blind duplicate retry;
- technical IDs and business keys are both complete and unique;
- missing data stays missing rather than becoming zero/success/deleted/sent;
- one canonical result reaches every required workbook, email, UI, API, export, audit, and documentation output;
- operational scripts and generators are inside typecheck/test/build/smoke proof;
- runtime imports exist in the production dependency closure; and
- handoff, deployment, migration, schedule, provider, and production claims match the exact evidence level.

A green suite is not sufficient when its assertions cannot detect these violations.

## Evidence And Ranking

A reported finding needs exact file/line or runtime evidence, the authoritative requirement or invariant, a concrete failure or maintenance mechanism, impact, focused fix direction, verification, confidence, and the previous intent the fix must preserve. Label incomplete claims `Hypothesis` and keep them outside blocker lists.

Rank:

1. confirmed correctness/security/money/auth/data/destructive/migration/launch failures;
2. broken cross-layer hard invariants, unsafe side effects, or false durable states;
3. missing required business outcome or required output;
4. likely user-visible or operational regressions;
5. missing T1 invariant/ownership/state protection;
6. material structural regression or visible dramatic simplification;
7. realistic serious test gaps; then performance/observability/DX.

Do not pad. In `one` mode, follow its reference and return exactly one confirmed issue or its honest no-finding shape.

## Approval Gate

`PASS` requires no confirmed high-impact failure, no broken hard invariant, no unjustified T1/T2 proof gap, no required output or business rule silently omitted, no clear architecture-boundary leak, no material spaghetti/optionality/wrapper growth, no unjustified 1,000-line threshold crossing, and no visible simpler structure that materially reduces risk. Otherwise return `PASS WITH RISKS`, `FAIL`, or `BLOCKED` and explain the unmet criterion.

Severity:

- `BLOCKER`: should not merge as-is.
- `MAJOR`: should fix before merge unless consciously accepted.
- `MODERATE`: real schedulable issue with understood risk.
- `MINOR`: include only when it is still material and no stronger issue displaces it.

## Output

Lead with ranked findings:

```text
[Severity] path:line — Title
Invariant / authority:
Mechanism and impact:
Evidence:
Why tests miss it:
Fix direction:
Preserve:
Verification:
Confidence: Confirmed | High | Hypothesis
```

Then report open questions, verdict, suggested next step, behavior-preservation confidence `0-100`, structural-quality confidence `0-100`, and for every JS/TS review:

```text
Fallow / structural-analysis evidence: <command> -> <pass|warn|fail|skipped>, <top signal or reason>
```

For applicable cross-layer reviews also report:

```text
Invariant-audit evidence: <prevent ledger source or none>; <collector/verify command> -> <pass|warn|fail|blocked>, <top confirmed signal or reason>
```

Separate previous intended behaviors, intentional changes, possible drift, approved deferrals, and evidence. Missing required Fallow or invariant-audit disclosure makes an applicable review incomplete.

## Specialist Boundaries

- `invariant-audit`: before/after cross-layer contract, gate, state, output, test-oracle, packaging, and evidence verification.
- `launch-critical-sweep`: go-live catastrophic-risk decision.
- `safe-feature-slice`: one accepted risky fix or behavior-preserving refactor.
- `ripple`: one confirmed bug likely has siblings.
- `issue-fix-strategy`: multiple findings need executive priority/routing.
- `feature-orchestrator`: accepted multi-slice fixes need delivery.
- `cap`: verify/commit/push only when requested.

Recommend exactly one next step, plus at most one genuine alternative. A review request alone never authorizes fixes, commits, deploys, or publishing.
