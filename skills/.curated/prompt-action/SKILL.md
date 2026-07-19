---
name: prompt-action
description: Revalidate supplied evidence and execute a scoped fix with proof. Use when the user wants a reported problem completed; accept Prompt Read findings or concrete plain-language evidence without requiring special IDs.
---

# Prompt Action

## Purpose

Carry out a bounded fix, not merely write another prompt. Accept evidence from a $prompt-read report, a handoff, a bug report, logs, screenshots, code references, or the user's plain-language summary. Revalidate the current target, then fix the confirmed problem within the authority granted.

Evidence is required; a special PR-READ ID is not. If concrete evidence is already supplied, normalize it into the action scope yourself and continue.

## Authority

- A request to fix, complete, or invoke $prompt-action authorizes the smallest necessary local code or configuration changes and proportionate local verification in the current target.
- Do not infer authority to commit, push, deploy, run migrations, alter live data, mutate providers, send messages, or change accounts. Those need explicit current-task authorization.
- Treat production and provider access separately from local work. If a requested live action is destructive, costly, or affects external state, obtain fresh action-time approval.
- If the current task clearly authorizes a broader scope, follow it exactly. Otherwise finish as much as possible within the local boundary and report the next approval needed.

## Workflow

1. Extract the target outcome, evidence, affected surface, preservation requirements, and requested proof from the user's input and current project context.
2. Revalidate the supplied evidence against the current state before editing. If the report is stale, contradicted, or cannot be safely reproduced, say exactly what changed and stop before guessing.
3. When evidence is incomplete but points to a concrete target, perform the smallest safe read-only preflight needed to resolve it. Do not bounce the user to $prompt-read unless the scope is genuinely broad or the premise cannot be made actionable.
4. Once revalidation confirms the problem, immediately implement the smallest change that resolves it. Preserve named behaviours, data contracts, UI flows, access controls, integrations, and unrelated work.
5. Run proportionate verification. For UI work use fresh rendered proof; for integration or production-reported bugs, verify the original failing scenario at the highest authorized level.
6. If completion requires authority outside the current boundary, complete the local portion, retain evidence, and ask for that one specific approval.

## Completion standard

Do not claim success from a green local test or successful deployment alone. Keep local code checks, rendered or integration checks, deployment status, live production proof, and external account or data blockers separate.

## Final response

Lead with whether the requested problem is fixed. State the evidence revalidated, changes made, preserved behaviour, verification results, and the exact remaining gap if full proof or external action is still blocked. Include changed files and any follow-up approval needed.
