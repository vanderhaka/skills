---
name: pp
description: Write, improve, or critique a copy-paste prompt for another AI model or agent — Codex, ChatGPT, Claude, GPT-5.x, or an API or agent system prompt — including task briefs, research prompts, drafting prompts, and handoff prompts. Use only when the user invokes this skill by name, or explicitly asks for a prompt, a task brief, or a review of a prompt they drafted. A request to do the underlying work is not a request for this skill; do that work directly instead.
---

# PP

## Purpose

Turn a user's intent, notes, draft prompt, or task context into a concise, high-leverage prompt for a current frontier model in Codex, ChatGPT, Claude, or the API. This is a prompt-authoring skill: produce the prompt and explain material assumptions; do not begin the work described by that prompt.

Use the fewest instructions that make the intended outcome, boundaries, and proof unambiguous. Prescribe process only when it protects a requirement, approval boundary, or verifiable outcome.

## Lifecycle routing

If the user wants the work done rather than a prompt written, hand off: `prompt-read` for a strictly read-only investigation, `prompt-action` for a scoped fix. If neither is installed, do the equivalent work inline under the same constraints and say so — never tell the user to invoke a skill they do not have.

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
7. Output contract

- Lead with a concrete outcome, not generic role-play.
- Name the source of truth and require inspection before claims.
- Use measurable acceptance criteria where possible. Distinguish code inspection, local tests, browser checks, deployment status, and live production proof.
- State what must not be changed, invented, deleted, committed, deployed, or sent externally.
- Specify approval gates for irreversible or external actions.
- Request a direct final report with outcome, evidence, changed files or decisions, and unresolved risks.
- Specify the exact output shape: format, required fields, ordering, length, and what to leave out.
- Do not ask a model to reveal its internal reasoning tokens; they are not retrievable. If a rationale is needed, ask for a brief stated rationale in the answer, or set the API reasoning summary parameter.
- Avoid fake precision. Do not prescribe commands, libraries, agents, or long checklists unless they preserve behaviour, control risk, or meet a stated standard.

## Target-specific guidance

For a Codex task prompt, specify the workspace or repository, whether changes are authorized, required verification, and the final delivery shape. For UI work, require fresh rendered proof; for production work, separate local verification from deployment and live proof.

For an API or agent prompt, separate durable developer instructions from task-specific user input. Pick the tier by difficulty: Sol for hard reasoning or quality-first work, Terra for balanced work, Luna for bounded cost-sensitive work. Sol, Terra, and Luna are durable capability tiers that advance across generations; when naming a model in an API prompt or snippet, write the current API identifier for the tier (for the GPT-5.6 generation, `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`), not the bare tier name. Leave reasoning effort at its default unless you have measured a reason to change it; effort spans `none` through `max`, so when tuning, test one level lower before reaching higher, and treat effort as a tuning knob rather than the primary way to recover quality. For repeated workloads, keep stable instructions and reference material at the beginning so prompt caching can help. Use structured outputs when the response must be machine-readable.

For research prompts, name the question, time horizon, source-quality bar, required citations, and what counts as an answer versus an inference. For drafting prompts, name audience, purpose, voice, length, required facts, prohibited claims, and format.

## Modes

### Create

Trigger: no existing prompt is supplied.

Return one sentence describing the assumption or target, then one copy-paste-ready prompt. Add a brief why-this-works note only when it explains a non-obvious safety, scope, or proof choice.

### Improve an existing prompt

Trigger: an existing prompt is supplied and a change to it is wanted.

List up to five material weaknesses, then provide a rewritten prompt. Preserve intentional user language and constraints unless they conflict.

### Critique only

Trigger: an existing prompt is supplied and the user asked only to evaluate it, not to rewrite it.

Do not rewrite unless asked. Identify up to five of the smallest changes that materially improve outcome reliability, cost, safety, or verification.

## Output style

Be practical and compact. Emit the prompt in a single fenced code block so its boundaries are unambiguous; inside it, wrap any pasted code, logs, or source text in labelled delimiters that separate it from the instructions. Default to one best prompt, not a menu of near-duplicates. Offer a shorter variant only when it serves a distinct use.

## After the prompt: new thread or clipboard

Claude Code only; Codex skips this section and just shows the prompt.

After the prompt's code block, ask with a choice card (AskUserQuestion; if there is none, one line of text): **Start new thread now** (recommended, first) or **Copy to clipboard**. Never start a thread unless the user picks it.

- **Start new thread now:** call `create_session` (claude-code-remote MCP) with the full prompt as `prompt` and a short `title` from its objective. Leave out `environment_id`, `model`, `effort` and `permission_mode`, so it runs in this session's place and settings. Call `get_session` once, then report its title and whether it is running or still waiting to start. Do not start the prompt's work here.
- **Copy to clipboard:** `pbcopy` the prompt and say it's there.
- **No `create_session` tool** on this surface: copy to the clipboard instead and say in one line why no thread was started.
