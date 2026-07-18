---
name: handoff
description: Persist next-session continuity for an active project by gathering repo status, checking build health, and writing or refreshing HANDOFF.md. Use when the user asks for a project handoff, durable wrap-up, resumable session summary, or a next-session prompt tied to the current repository.
---

# Session Handoff

## Overview

Write a concise HANDOFF.md in the project root with the minimum context needed to resume work next session. Also give the user a copyable prompt and a short copyable handoff summary they can paste into a fresh chat.

The next-session prompt must state the outcome, sources of truth, scope, constraints and authority, verification, and the expected final response. Keep it concise; do not add process that does not protect continuity, safety, or proof.

## Workflow

1) Gather context
- Run `git diff --stat HEAD` and `git status` to capture uncommitted changes.
- Run `git log --oneline -1` to capture the last commit.
- Find any `STATUS-*.md` or `PLAN-*.md` files.
- Detect project type from config files, then run the most appropriate build check:
  - If TypeScript (e.g., `tsconfig.json` exists), run `npx tsc --noEmit`.
  - Otherwise run the closest equivalent for the detected stack, or note that no build check was run.

2) Write HANDOFF.md
Write a single `HANDOFF.md` file with this exact structure:

```markdown
# Handoff - {DATE}

## Objective / last task
{One sentence: what was being worked on}

## Current state and evidence
- Git: {clean tree | uncommitted changes}; {last commit or branch context}
- Checks: {clean build | N errors to fix | no build check}
- Runtime/deployment/live proof: {known evidence, or not checked}

## Scope, preservation, and authority
- Scope: {the work still in scope}
- Preserve: {unrelated changes, contracts, or important behaviour}
- Authority: {explicitly authorized writes, or no commit/deploy/external write authority recorded}

## Sources of truth
- {5-10 files most relevant to resuming work, with 1-line descriptions}

## Next approved step
- {What to do next, derived from STATUS/PLAN files or conversation; state any needed approval}

## Active plans and blockers
- {STATUS-*.md or PLAN-*.md files that are in progress, plus unresolved blockers if any}
```

3) Handle uncommitted changes
If there are uncommitted changes, ask:
"You have uncommitted changes. Want me to commit before ending?"

4) Confirm and provide copyable next-session material
- Tell the user where `HANDOFF.md` was written.
- Include a "Next-session prompt" section with a fenced plain-text code block the user can copy directly.
- The prompt must include the absolute project root and instruct the next session to read `HANDOFF.md` first before editing.
- Keep the prompt concise and standalone. Populate every section from `HANDOFF.md`; label unknown state rather than inventing it. Use this shape:

```text
## Objective

Continue the handoff objective: {one-sentence objective / next approved step}.

## Context and sources of truth

Work in `{ABSOLUTE_PROJECT_ROOT}`. Read `HANDOFF.md` first, then the listed source files and active plans. Inspect the current git status and relevant runtime surface before making claims or edits.

## Scope

Resume only the next approved step and the selected active plan. Do not expand into unrelated cleanup or features.

## Constraints and authority

Preserve unrelated changes and the behaviours/constraints recorded in `HANDOFF.md`. Treat its authority notes as a boundary, not an assumption: do not commit, push, deploy, migrate, alter production data, or mutate external systems unless the handoff or current user request explicitly authorizes it. Stop and report if the required action exceeds that authority.

## Work to do

Revalidate the handoff evidence against the current state. If it is stale or contradicted, report the mismatch before widening scope. Then carry out the approved next step.

## Verification / definition of done

Run proportionate checks for the approved work. Keep code inspection, local checks, rendered or integration checks, deployment status, and live production proof distinct.

## Final response

Report the outcome, evidence, changed files or decisions, remaining risks, blockers, and any missing proof.
```
- Include a "Copyable handoff summary" section with a second fenced plain-text block.
- The summary must be short, standalone, and useful even if pasted without surrounding chat context.
- The summary must point to `HANDOFF.md` and the most important docs/plans/status files from "Key files" and "Active plans" so the next chat can open the right source documents quickly.
- Use this shape:

```text
Project: {ABSOLUTE_PROJECT_ROOT}
Objective: {one-sentence handoff objective}
Read first: HANDOFF.md
Docs/plans: {repo-relative docs/plans/status paths, comma-separated}
Scope/authority: {one sentence boundaries and approvals}
State/evidence: {one sentence current state and strongest verification}
Next: {one sentence approved next action}
```

## Rules

- Always write to `HANDOFF.md` in the project root (overwrite if it exists).
- Use `YYYY-MM-DD` for `{DATE}`.
- Keep the file under 30 lines; brevity is the point.
- Only list files relevant to resuming, not every file touched.
- One HANDOFF.md per project; always overwritten.
- Record unknown authority, missing verification, and blocked proof explicitly; do not infer permission or claim production proof from a local check.
- Do not edit `.gitignore` automatically. If repository conventions indicate `HANDOFF.md` should remain local and it is not ignored, report the exact suggested ignore entry for the user to approve.
- Never assume project type; detect from config files.
- Always include both the copyable next-session prompt and the copyable handoff summary in the final response; do not only say `HANDOFF.md continue`.
