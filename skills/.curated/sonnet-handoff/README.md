# Sonnet Handoff

## What This Skill Does

`sonnet-handoff` is an explicitly invoked planner/coder split for Claude Code sessions running on Opus or Fable: the orchestrator plans, writes an explicit Coding Contract, dispatches implementation to an available Sonnet worker, then independently verifies the result. It blocks rather than emulating this provider-specific handoff in another runtime.

## Use It When

- The user explicitly says "handoff to sonnet", "sonnet contract", "delegate this to sonnet", or similar while the session is Opus or Fable and a Sonnet worker is available.
- A `feature-orchestrator` flow is running under Opus or Fable and the user explicitly invokes this adapter; worker briefs then serve as the Coding Contracts.

## How It Works

Five stages per task: PLAN (decompose into bounded, contract-ready tasks) → CONTRACT (fill the packaged template: exhaustive allowed-file list, exact spec, forbidden actions, checkable acceptance criteria, report format) → DISPATCH (Sonnet subagent with an explicit `model`, whose only authority is the contract) → VERIFY (scope audit against the allowed list, full read of every changed file, independent re-run of all verification commands) → VERDICT (accept, micro-fix ≤5 lines, re-dispatch with the violation quoted — max 2 — or re-plan).

Five anti-rogue levers keep the subagent inside the lines: enumerated file scope, an explicit forbidden list, a stop-don't-improvise clause, forced deviation disclosure in the report, and independent verification so an optimistic report doesn't survive.

## What You Get

- A reusable Coding Contract template (`contract-template.md`).
- Deterministic dispatch and parallelization rules for Sonnet subagents.
- A verification protocol that treats subagent reports as claims, not evidence.
- A bounded failure loop that re-plans instead of thrashing.

## Not For

Planning, research, architecture, code review, docs, or config decisions — those stay with the planner model. Inert outside Claude Code or when the session model is not Opus or Fable.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/sonnet-handoff
```

Restart Codex after installing new skills.
