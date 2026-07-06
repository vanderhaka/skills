# Sonnet Handoff

## What This Skill Does

`sonnet-handoff` enforces a planner/coder split for Claude Code sessions running on Fable: Fable plans, writes an explicit Coding Contract, dispatches the implementation to a Sonnet 5 subagent, then independently verifies the result before accepting it. Fable never writes production code directly.

## Use It When

- The session model is Fable and any code-writing task is about to start — features, fixes, tests, refactors, migrations, scripts.
- The user says "handoff to sonnet", "sonnet contract", "delegate this to sonnet", or similar.
- A `feature-orchestrator` flow is running under Fable — worker briefs then serve as the Coding Contracts and workers are routed to Sonnet 5.

## How It Works

Five stages per task: PLAN (decompose into bounded, contract-ready tasks) → CONTRACT (fill the packaged template: exhaustive allowed-file list, exact spec, forbidden actions, checkable acceptance criteria, report format) → DISPATCH (Sonnet 5 subagent whose only authority is the contract) → VERIFY (scope audit against the allowed list, full read of every changed file, independent re-run of all verification commands) → VERDICT (accept, micro-fix ≤5 lines, re-dispatch with the violation quoted — max 2 — or re-plan).

Five anti-rogue levers keep the subagent inside the lines: enumerated file scope, an explicit forbidden list, a stop-don't-improvise clause, forced deviation disclosure in the report, and independent verification so an optimistic report doesn't survive.

## What You Get

- A reusable Coding Contract template (`contract-template.md`).
- Deterministic dispatch and parallelization rules for Sonnet subagents.
- A verification protocol that treats subagent reports as claims, not evidence.
- A bounded failure loop that re-plans instead of thrashing.

## Not For

Planning, research, architecture, code review, docs, or config decisions — those stay with the planner model. Inert outside Claude Code or when the session model is not Fable.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/sonnet-handoff
```

Restart Codex after installing new skills.
