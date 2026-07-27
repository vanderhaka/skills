# Feature Orchestrator

## What This Skill Does

`feature-orchestrator` is the front door for delivering a whole feature or broad multi-slice fix. It owns one lean dependency graph, assigns one end-to-end owner per ready conflict-free slice, and verifies the complete outcome.

For a bounded low-risk feature with one independently verifiable outcome, use direct implementation or `safe-feature-slice` instead. If this skill is explicitly invoked for that small scope, it uses a no-plan, no-agent bounded mode and stops after focused proof.

## Use It When

- The user wants a complete feature shipped, not just a plan.
- The user has issue-fix-strategy triage, review findings, logs, UX complaints, or another messy issue source and wants the accepted fixes delivered.
- Work spans multiple slices or agents.
- Parallel execution would help, but write boundaries need control.
- Proof must match the work: TDD for deterministic behavior, browser proof for UI, boundary read-back for integrations, and lighter checks for config or documentation.
- The request says to keep going until the feature is complete.

Use `progress` first when the product target still needs discovery, active-work conflict checks, and one approval. Use `issue-fix-strategy` first when the target is a messy issue set that still needs triage.

## How It Works

The skill creates or reuses `plans/<feature-slug>/plan.md` as the only required state file. If the request starts as a messy issue set, it uses `issue-fix-strategy` as chat-first intake first — reading any durable triage under `reports/issue-fix-strategy/` before re-triaging — then records accepted outcomes, dependencies, ownership, live status, and evidence in that plan.

The six pipeline stages are packaged inside this skill as references under `references/stages/` — there is one dispatcher (`SKILL.md`) and one reference file per stage, loaded and executed in-session rather than invoked as separate skills:

- `references/stages/intake-grill.md` - resolve only graph-changing decisions.
- `references/stages/graph-plan.md` - create independently completable slices in `plan.md`.
- `references/stages/plan-grill.md` - stress-test the graph before worker launch.
- `references/worker-contract.md` - the single worker contract; assemble worker briefs from it.
- `references/stages/integrator.md` - verify each completed slice once, update `plan.md`, and recompute the ready set.
- `references/stages/proof.md` - run final requirement-level proof.
- `references/outcome-evals.md` - regression scenarios for ownership, scheduling, proof choice, and proportionality.

`progress` remains the product-target discovery and approval pre-stage. `issue-fix-strategy` remains the chat-first triage pre-stage for messy issue sources.

## What You Get

- One canonical `plan.md`.
- Optional decision, verification, or worker-report artifacts only when risk or continuity justifies them.
- Final summary with confidence and residual risk.

## Not For

Do not use the full graph workflow for a single bounded low-risk change. Use standalone `issue-fix-strategy` when you have issues but only want a decision-ready strategy. Use `safe-feature-slice` in `plan-only` mode when you explicitly want planning only.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/feature-orchestrator
```

Restart Codex after installing new skills.
