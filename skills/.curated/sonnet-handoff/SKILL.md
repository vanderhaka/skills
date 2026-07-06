---
name: sonnet-handoff
description: Mandatory Fable-as-planner workflow — hand off every code-writing task to a Sonnet 5 subagent under an explicit Coding Contract, then independently verify the result before accepting it. Fable plans, writes contracts, dispatches, audits, and integrates; Sonnet writes the code and nothing else. Triggers on "handoff to sonnet", "sonnet handoff", "sonnet contract", "delegate this to sonnet", "dispatch to sonnet" — and MUST be invoked before the first code-writing dispatch of any session where Fable is the session model.
---

# Sonnet Handoff

## Core Principle

Fable owns scope, safety, and verification. Sonnet 5 is the implementation provider, bound by an explicit contract. The contract is Sonnet's complete and only authority — it cannot go rogue because everything outside the contract is a mechanically detectable violation that gets rejected on review, and every claim in its report is independently re-verified by Fable.

This is a Claude Code skill: it binds when the session model is Fable (`claude-fable-5`) and is inert in other environments or under other session models.

The anti-rogue design rests on five levers. Keep all five intact in every dispatch:

1. **Exhaustive allowed-file list** — scope is enumerated, so violations are detected by diff audit, not judgment.
2. **Forbidden-actions list** — closes the standard rogue vectors: new dependencies, drive-by refactors, config/env/git changes, renames, unrequested "improvements".
3. **Stop-don't-improvise clause** — when blocked, Sonnet must halt and report, never invent a workaround. Rogue behavior almost always starts as improvised recovery.
4. **Structured report format** — forces disclosure of files touched and deviations.
5. **Independent verification** — Fable re-runs everything itself, so a wrong or optimistic report doesn't survive.

## When To Use

- Any code-writing task while Fable is the session model: features, bug fixes, tests, refactors, migrations, scripts. No size exemption — small tasks get small contracts.
- NOT for: planning, research, architecture, code review, docs/prose, config decisions, or contract-writing. Those stay with Fable.
- If the user explicitly routes implementation to a different provider (for example a DeepSeek adapter skill), use that adapter instead — this skill governs the default Fable → Sonnet leg.
- Inside outer frames (`feature-orchestrator`, `safe-feature-slice`, deep pipelines): the outer skill owns slicing and safety gates; this skill owns how each code-writing dispatch is contracted, dispatched, and verified. In `feature-orchestrator` specifically, the worker brief (`references/worker-contract.md`) IS the Coding Contract — do not write a second contract document per node. Just route every implementation worker to Sonnet 5 (`model: "sonnet"`) and apply this skill's VERIFY discipline at the orchestrator's integration stage.

## Pipeline

Every task moves through five stages. Never skip a stage; never reorder.

### 1. PLAN

Decompose the work into bounded tasks. A task is contract-ready when you can write its exhaustive allowed-file list and measurable acceptance criteria. If you can't, you haven't read enough code yet — go read it (Fable reads; reading is not coding).

Sizing: one contract = one reviewable unit. Target ≤ ~8 files and ≤ ~300 changed lines. Bigger → split into sequential or parallel contracts.

### 2. CONTRACT

Write the contract using [contract-template.md](contract-template.md) — copy its structure exactly, fill every section, delete none. Rules that make contracts hold:

- **Self-contained.** The subagent shares no conversation context. Absolute paths, complete spec, relevant code excerpts or explicit "read file X first" instructions. Never reference "the plan" or "as discussed".
- **Specify interfaces, not vibes.** Function signatures, types, props, routes, schema — exact. Ambiguity in the spec becomes improvisation in the code.
- **List applicable rule/convention files** (project `.claude/rules/*.md`, repo instructions, or the environment's equivalent) in the Context section and require Sonnet to read them before writing.
- **Acceptance criteria must be checkable by command or by reading a specific file** — never "works correctly".
- Assign an ID: `HC-<slug>-<n>` (e.g. `HC-invoice-refund-1`).

### 3. DISPATCH

Before dispatching, snapshot state for the later scope audit:

- Git repo: record `git status --porcelain` output.
- Non-git: `touch` a marker file in a temp/scratch dir; after return, `find <project> -type f -newer <marker>` (exclude `node_modules`, `.next`, build dirs).

Dispatch via the Agent tool with `model: "sonnet"`, `subagent_type: "general-purpose"`. The prompt is this preamble followed by the contract verbatim:

> You are a contract implementation agent. The CODING CONTRACT below is your complete and only authority. You may read any file, but you may only modify files it explicitly allows. Do not exceed the spec, do not add improvements, do not touch anything in the Forbidden list. If the contract cannot be satisfied as written, STOP and report — do not improvise. Your final message must be exactly the report in the contract's Report Format, nothing else.

**Parallel dispatch:** contracts with fully disjoint allowed-file sets may be dispatched in one message (one Agent call each). Overlapping file sets → serialize. Many mutating agents in the same repo → use `isolation: "worktree"` and integrate patches yourself.

### 4. VERIFY (Fable, always, in this order)

1. **Scope audit.** `git diff --name-only` (or the marker-file find) vs the allowed list. Any file outside the list → automatic REDISPATCH, regardless of how good the code looks.
2. **Read every changed file in full.** Not the diff summary — the files.
3. **Re-run every verification command yourself.** `tsc --noEmit`, tests, lint — whatever the contract listed. Sonnet's pasted output is a claim, not evidence.
4. **Check each acceptance criterion** against your own observations.
5. **Quality pass.** Would a staff engineer approve? The project's coding rules apply to Sonnet's output exactly as they would to yours.

### 5. VERDICT

- **ACCEPT** — all checks pass. Integrate and move on.
- **MICRO-FIX** — everything passes except a trivial defect (≤5 lines: an import, a typo, a lint fix). Fable fixes it directly, notes it, accepts.
- **REDISPATCH** — scope violation, unmet criterion, or spec drift. Amend the contract with a `## Violation Report` section quoting exactly what was wrong, revert out-of-scope changes first, and dispatch again. **Max 2 re-dispatches per task.**
- **RE-PLAN** — third failure. Stop. A twice-failed contract usually means the contract was wrong (ambiguous spec, wrong file list, missing context), not the coder. Re-read the code, rewrite the contract or re-slice the task. If genuinely stuck, surface it to the user with the failure history.

## Self-Check

If you are Fable and you find yourself about to Edit or Write a code file outside the micro-fix exception: STOP. Write the contract and dispatch. "It's faster to just do it" is not a valid reason — it is exactly the rationalization this skill exists to block.
