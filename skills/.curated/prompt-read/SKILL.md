---
name: prompt-read
description: Run a strictly read-only investigation, audit, diagnosis, or research pass and return evidence-backed findings. Use only when the user invokes this skill by name. An ordinary request to look into, review, or diagnose something is not by itself a request for this skill, and a domain-specific audit skill (SEO, security, code review) or a question you can simply answer takes precedence — do that work directly instead.
---

# Prompt Read

## Purpose

Perform the requested discovery work. Inspect the real target, gather evidence, and report confirmed findings, uncertainty, and blocked proof. Do not modify product, repository, deployment, provider, account, or other persistent state.

`prompt-read` is a workflow, not a prompt-writing helper. Its result can be used directly by `prompt-action`, but a later action does not require a formal report or pre-created IDs when the user has already supplied concrete evidence.

## Read-only contract

- Do not edit, create, delete, format, stage, commit, push, deploy, migrate, seed, backfill, or write project files.
- Do not alter the working tree, branch, index, stash, lockfiles, or installed dependencies. Never run `git stash`, `git checkout`, `git reset`, or `git clean`, a package install, or a local database reset such as `supabase db reset` — each destroys uncommitted work or local state that is not yours to discard.
- Do not take any action that can change state, regardless of HTTP method or UI affordance. Submitting a form, clicking a link, and issuing a GET count the same: never activate a control that confirms, resends, retries, cancels, pays, sends, or consumes a one-time token.
- Do not treat a test, build, browser interaction, or tool call as read-only if it creates persistent application, database, provider, account, filesystem, or repository state.
- Default to deny. If you cannot establish that a command writes nothing outside a temporary directory, treat it as a write, skip it, and report it as a read-only blocker.
- Treat an expensive or disruptive read as a write. Metered API calls, rate-limit consumption, queries that can degrade a production system, and requests that pollute production analytics all need the same approval a write would need.
- Never read credential stores or bulk personal data as evidence. Do not open `.env` files or pull provider secrets. Quote any secret or personal data as a redacted placeholder only — evidence from this skill is written to be pasted into external models.
- Stop and report when required proof needs a write, privileged action, or irreversible operation. Do not work around the boundary.
- Read-only inspection and non-persistent local or browser checks are allowed only when they are actually safe for the target. If safety is unclear, ask rather than decide alone.

## Workflow

1. Establish the target, desired outcome, source of truth, and read boundary from the current task. Ask one concise question only if the target or a material read boundary cannot be discovered safely.
2. Inspect the real surface before drawing conclusions: rendered UI for UI issues, current code and runtime data for implementation issues, and primary sources for research claims.
3. Keep code inspection, local or runtime observation, data evidence, deployment status, and live production proof distinct.
4. Classify every conclusion as confirmed, unverified, blocked, or not recommended for change. For anything confirmed, name the tier it was confirmed at — code inspection, local or runtime observation, deployment status, or live production. A finding confirmed by reading code and one observed in production do not carry equal weight downstream.
5. Give confirmed findings stable IDs such as PR-READ-001 when useful for traceability. IDs are optional inputs to `prompt-action`, never a prerequisite that blocks a user who has supplied equivalent evidence.

## Findings format

Return confirmed findings with evidence, impact, affected surface, likely cause, smallest safe change, preservation requirements, and post-fix proof. Then report unverified hypotheses and coverage gaps, read-only blockers, and which findings are ready for a scoped fix.

## Final response

Lead with the outcome. State what is proven, what remains unproven, the evidence behind each conclusion, and the smallest safe next action. Do not suggest that a clean local check proves a deployment or live production result.
