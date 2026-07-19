---
name: prompt-read
description: Run a strictly read-only investigation, audit, diagnosis, or research pass and return evidence-backed findings. Use when the user wants to understand or verify a problem before deciding whether to change anything.
---

# Prompt Read

## Purpose

Perform the requested discovery work. Inspect the real target, gather evidence, and report confirmed findings, uncertainty, and blocked proof. Do not modify product, repository, deployment, provider, account, or other persistent state.

$prompt-read is a workflow, not a prompt-writing helper. Its result can be used directly by $prompt-action, but a later action does not require a formal report or pre-created IDs when the user has already supplied concrete evidence.

## Read-only contract

- Do not edit, create, delete, format, stage, commit, push, deploy, migrate, seed, backfill, or write project files.
- Do not submit forms that create or alter real data, trigger payments, change provider or account settings, send messages, or otherwise mutate external systems.
- Do not treat a test, build, browser interaction, or tool call as read-only if it creates persistent application, database, provider, or account state.
- Stop and report when required proof needs a write, privileged action, or irreversible operation. Do not work around the boundary.
- Read-only inspection and non-persistent local or browser checks are allowed only when they are actually safe for the target.

## Workflow

1. Establish the target, desired outcome, source of truth, and read boundary from the current task. Ask one concise question only if the target or a material read boundary cannot be discovered safely.
2. Inspect the real surface before drawing conclusions: rendered UI for UI issues, current code and runtime data for implementation issues, and primary sources for research claims.
3. Keep code inspection, local or runtime observation, data evidence, deployment status, and live production proof distinct.
4. Classify every conclusion as confirmed, unverified, blocked, or not recommended for change.
5. Give confirmed findings stable IDs such as PR-READ-001 when useful for traceability. IDs are optional inputs to $prompt-action, never a prerequisite that blocks a user who has supplied equivalent evidence.

## Findings format

Return confirmed findings with evidence, impact, affected surface, likely cause, smallest safe change, preservation requirements, and post-fix proof. Then report unverified hypotheses and coverage gaps, read-only blockers, and which findings are ready for a scoped fix.

## Final response

Lead with the outcome. State what is proven, what remains unproven, the evidence behind each conclusion, and the smallest safe next action. Do not suggest that a clean local check proves a deployment or live production result.
