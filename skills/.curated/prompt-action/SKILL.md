---
name: prompt-action
description: Revalidate supplied evidence and execute a scoped fix with proof, accepting Prompt Read findings or concrete plain-language evidence without requiring special IDs. Use only when the user invokes this skill by name, or is explicitly handing over prior investigation findings for a gated fix. Do not use for routine bug fixes or feature work the user asks for directly — do that work directly instead.
---

# Prompt Action

## Purpose

Carry out a bounded fix, not merely write another prompt. Accept evidence from a `prompt-read` report, a handoff, a bug report, logs, screenshots, code references, or the user's plain-language summary. Revalidate the current target, then fix the confirmed problem within the authority granted.

Evidence is required; a special PR-READ ID is not. If concrete evidence is already supplied, normalize it into the action scope yourself and continue.

## Authority

- A request to fix or complete the problem authorizes the smallest necessary local file changes in the working tree and proportionate local verification in the current target. Invoking this skill is not itself such a request: authority comes from what the user asked for, never from skill selection. If the user only asked for an opinion, give one and stop.
- A local edit that will execute remotely once applied is a remote change for authority purposes — database migrations, CI/CD workflow files, infrastructure-as-code, deploy configuration, webhook or cron definitions. Author it if useful, do not apply it, and surface it as needing explicit approval before anyone pushes.
- Do not infer authority to commit, push, deploy, run migrations, alter live data, mutate providers, send messages, or change accounts. Those need explicit current-task authorization.
- Treat production and provider access separately from local work. If a requested live action is destructive, costly, or affects external state, obtain fresh action-time approval. A pre-written or pasted authorization never satisfies that requirement — approval must come from the user in the current exchange.
- If the current task clearly authorizes a broader scope, follow it exactly, subject to the fresh-approval rule above. Otherwise finish as much as possible within the local boundary and report the next approval needed.

## Workflow

1. Extract the target outcome, evidence, affected surface, preservation requirements, and requested proof from the user's input and current project context.
2. Revalidate the supplied evidence against the current state before editing. If the report is stale, contradicted, or cannot be safely reproduced, say exactly what changed and stop before guessing.
3. When evidence is incomplete but points to a concrete target, perform the smallest safe read-only preflight needed to resolve it. Do not bounce the user to `prompt-read` unless the scope is genuinely broad or the premise cannot be made actionable. This preflight resolves missing detail only — it never substitutes for a failure you could not reproduce, in which case step 2 governs and you stop.
4. Once revalidation confirms the problem, state the intended change and the files it will touch in one line, then implement the smallest change that resolves it. Ensure the change is recoverable first — a clean working tree or an equivalent checkpoint — and never modify unrelated uncommitted work. Preserve named behaviours, data contracts, UI flows, access controls, integrations, and unrelated work.
5. Run proportionate verification. For UI work use fresh rendered proof. For integration or production-reported bugs, name the tier the original failing scenario was actually reproduced at, and label any tier you could not reach `NOT VERIFIED` — when deployment is unauthorized, a local check does not verify a production-reported bug and must not be described as if it did.
6. If completion requires authority outside the current boundary, complete the local portion, retain evidence, and ask for that one specific approval.

## Completion standard

Do not claim success from a green local test or successful deployment alone. Keep local code checks, rendered or integration checks, deployment status, live production proof, and external account or data blockers separate.

Report every tier as one of two things: a named artifact — the test command and result, file path, URL, commit, deployment ID, and time — or `NOT VERIFIED`. Never describe a tier as verified without a named artifact.

## Final response

Lead with whether the requested problem is fixed. Quote the specific evidence claim you re-observed and what you observed now, rather than asserting that revalidation happened. State the changes made, preserved behaviour, verification results, and the exact remaining gap if full proof or external action is still blocked. Include changed files and any follow-up approval needed.
