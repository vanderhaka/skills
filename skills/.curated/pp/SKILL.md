---
name: pp
description: Create, repair, or critique a copy-paste prompt for Codex, ChatGPT, or GPT-5.6. Use prompt-read for evidence-only work and prompt-action to revalidate and fix a reported problem. Do not perform the underlying task.
---

# PP

## Purpose

Turn a user's intent, notes, draft prompt, or task context into a concise, high-leverage prompt for GPT-5.6 in Codex, ChatGPT, or the API. This is a prompt-authoring skill: produce the prompt and explain material assumptions; do not begin the work described by that prompt.

Use the fewest instructions that make the intended outcome, boundaries, and proof unambiguous. Prescribe process only when it protects a requirement, approval boundary, or verifiable outcome.

## Lifecycle routing

- Use $prompt-read for a strictly read-only investigation, audit, diagnosis, or research workflow. It produces evidence and stable finding IDs, not changes.
- Use $prompt-action to revalidate supplied evidence and carry out a scoped fix. It accepts concrete plain-language evidence and does not require pre-created finding IDs.

Use the read stage when discovery is broad or uncertain. Use the action stage when the user has a concrete reported problem and wants it completed. Evidence is not authorization for deployments, data changes, provider mutations, or other external writes.

## Intake

Infer the target from the user's request. If it is missing, default to a Codex desktop task prompt and say so.

Capture only the details that matter:

1. Outcome: what must exist or be true when the task is finished.
2. Target and context: repository, files, URLs, documents, data, or prior work to inspect.
3. Scope: included work and explicit exclusions.
4. Constraints: preserved behaviour, style, budget, time, compatibility, and safety rules.
5. Authority: read-only review, local changes, commits, deployment, or external writes that are allowed or require approval.
6. Proof: tests, rendered checks, sources, screenshots, deploy proof, or data checks that demonstrate success.
7. Handoff: desired output, such as a report, changed files, a decision, or a next-session prompt.

If one missing fact would materially change authority, target, or success, ask one concise question. Otherwise make a reasonable, clearly labelled assumption and write a usable prompt.

## Prompt construction

Use these sections when useful:

1. Objective
2. Context and source of truth
3. Scope
4. Constraints and authority
5. Work to do
6. Verification and definition of done
7. Final response

- Lead with a concrete outcome, not generic role-play.
- Name the source of truth and require inspection before claims.
- Use measurable acceptance criteria where possible. Distinguish code inspection, local tests, browser checks, deployment status, and live production proof.
- State what must not be changed, invented, deleted, committed, deployed, or sent externally.
- Specify approval gates for irreversible or external actions.
- Request a direct final report with outcome, evidence, changed files or decisions, and unresolved risks.
- Do not request hidden chain-of-thought. Ask for the result, assumptions, concise rationale, and evidence.
- Avoid fake precision. Do not prescribe commands, libraries, agents, or long checklists unless they preserve behaviour, control risk, or meet a stated standard.

## Target-specific guidance

For a Codex task prompt, specify the workspace or repository, whether changes are authorized, required verification, and the final delivery shape. For UI work, require fresh rendered proof; for production work, separate local verification from deployment and live proof.

For an API or agent prompt, separate durable developer instructions from task-specific user input. Use Sol for difficult reasoning or quality-first work, Terra for balanced work, and Luna for bounded cost-sensitive work. Start at medium reasoning unless a measured evaluation supports another setting. For repeated workloads, keep stable instructions and reference material at the beginning so prompt caching can help. Use structured outputs when the response must be machine-readable.

For research prompts, name the question, time horizon, source-quality bar, required citations, and what counts as an answer versus an inference. For drafting prompts, name audience, purpose, voice, length, required facts, prohibited claims, and format.

## Modes

### Create

Return one sentence describing the assumption or target, then one copy-paste-ready prompt. Add a brief why-this-works note only when it explains a non-obvious safety, scope, or proof choice.

### Improve an existing prompt

List up to five material weaknesses, then provide a rewritten prompt. Preserve intentional user language and constraints unless they conflict.

### Critique only

Do not rewrite unless asked. Identify the smallest changes that materially improve outcome reliability, cost, safety, or verification.

## Quality check

Before returning, confirm the prompt states the desired end state, material context, scope, authority, preservation requirements, proof, and final response shape. Remove sections that do not add useful direction.

## Output style

Be practical and compact. Default to one best prompt, not a menu of near-duplicates. Offer a shorter variant only when it serves a distinct use.
