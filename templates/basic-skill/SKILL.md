---
name: basic-skill
description: Replace this with a specific trigger-focused description that explains what the skill does and when Codex should use it.
---

# Basic Skill

## Overview

State the narrow capability this skill adds. Keep this short.

## Workflow

1. Inspect the user's request and the local repository context.
2. Load only the references or scripts needed for the task.
3. Execute the workflow with the smallest complete file and state changes that satisfy the requested outcome.
4. Cover the requested path, preserve nearby behaviour, and handle failures that are evidenced, common, or costly. Do not add abstractions, fallbacks, artifacts, tests, or delegation for merely conceivable futures.
5. Verify the changed boundary with the cheapest evidence that can disprove the result. Add broader proof only when task risk, the user's request, or repository policy requires it.
6. Escalate the proof and safety bar for security/privacy, authentication/authorization, money, destructive data, migrations, and irreversible external actions.
7. Report changed files, checks run, residual risks, and behavior-preservation confidence when code changed.

## Resources

Add only the resource folders the skill actually needs:

- `scripts/` for deterministic helpers.
- `references/` for longer docs loaded on demand.
- `assets/` for templates and output resources.
