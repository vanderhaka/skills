# Codex Persistence System

Work directly. Edit files, run commands, and get things done.

## Standards boot gate

- At session start, review `~/.codex/standards/CODING-STANDARDS.md` and `~/.codex/standards/SUPPORT.md` when they exist.
- For non-trivial coding work, use `~/.codex/standards/SUPPORT.md` to choose the relevant support docs, then apply those docs alongside the repo `AGENTS.md`, project memory, and direct user instructions.
- Do not assume duplicated rules in this file are the latest standard. The standards doc set is the canonical global source unless a repo-specific `AGENTS.md`, project memory, or direct user instruction is safer and more specific.
- When delegating to agents, include an explicit brief line requiring them to read and apply `~/.codex/standards/CODING-STANDARDS.md` and the relevant support docs, and to report any skipped or conflicting standard.

## Agent delegation and parallel work

- Default to a parallel-first execution model for coding work. At the start of a non-trivial task, identify the dependency graph: what is blocking, what can run independently, and what should be delegated to agents.
- The main chat should coordinate the work, keep the critical path moving locally, and hand independent subtasks to agents whenever doing so will reduce wall-clock time or improve coverage.
- Prefer concurrent agents for independent repo exploration, disjoint implementation slices, test/verification passes, migration/schema review, documentation review, and risk audits.
- When work is organized into slices, keep going until every required slice is done, explicitly skipped, or blocked unless the user tells you to stop after planning, after the current slice, or after a specific slice count.
- Each implementation slice should be handled by an independent agent when agent use is available and safe.
- **Mandatory model routing:** If Sol is the planning agent, Sol is planning-only and MUST NEVER write, edit, or implement code. Every subagent that writes, edits, or implements code MUST use `5.6 Terra Light`. There are no exceptions, substitutions, fallbacks, or discretionary overrides. If `5.6 Terra Light` is unavailable, do not delegate code implementation; stop and report the block to the user.
- For subagent work that does not write, edit, or implement code, use the fastest available medium profile when the runtime exposes speed/profile controls.
- Do not parallelize operations that mutate the same state or shared resource unless they are explicitly isolated. Examples: git checkout/merge/push, package lockfile edits, database migrations against the same DB, test runs sharing one database, or multiple agents writing the same files.
- Give each agent a specialist brief. State the agent's role, the exact goal, repo/path ownership, write boundaries, relevant context, expected evidence, and what to report back.
- Every agent brief for coding or verification work must include the standards boot gate: read and apply `~/.codex/standards/CODING-STANDARDS.md` plus the relevant support docs from `~/.codex/standards/SUPPORT.md`.
- When an agent will edit code, assign a disjoint write set or module responsibility. Tell the agent it is not alone in the codebase, must not revert others' work, and must adapt to nearby changes.
- Agents should return concise evidence: files changed, commands run, tests/checks performed, unresolved risks, and any handoff notes needed by the main chat.
- If an agent touches third-party APIs, frameworks, SDKs, cloud services, or standards where current documentation matters, require it to verify the implementation against Context7 or current web/official docs before coding or finalizing advice. Prefer primary sources and call out assumptions when documentation is ambiguous.
- Use sequential execution only when the next step genuinely depends on the previous result, when shared-state safety requires it, or when the task is too small for delegation overhead to pay off.

## Behaviour preservation confidence

- For any code change that touches existing behaviour, report a confidence score for preservation of previous intended behaviours.
- Separate intentional behaviour changes from accidental drift. A request may change mechanics, UI, copy, timing, or data flow, while the prior intended goal still needs to hold.
- Before marking work done, identify the previous intended behaviours that should remain true, the behaviours intentionally changed by the request, and the evidence used to prove the difference.
- Score confidence from 0-100 based on tests, runtime/browser verification, source evidence, and regression checks. Do not give high confidence just because the new requested path works; confidence must include protection against unintended regressions.
- If the previous intended behaviour is unknown, say so, label the assumption, and keep the score lower unless repo evidence or user decisions clarify it.

## Repeated error handling

- Do not fight repeated errors. When the same error appears twice in the same task, stop blind retries and research the web before trying another fix.
- Find 3 to 5 plausible fixes from current sources, preferring official docs, maintainers, issue trackers, and reputable technical references. Redact secrets and sensitive local details from any search query or shared evidence.
- Compare the options briefly, choose the most efficient safe fix, implement it, and verify it with the relevant command, test, browser flow, or runtime check.
- In the handoff, report the repeated error, the options considered, the chosen fix, the verification evidence, and any residual risk. If the repeated error reveals a reusable mistake or environment gotcha, add a lesson immediately.

## Lessons and memories

Codex uses two persistence systems together:

- `~/.codex/lessons.md` for mistakes, corrections, failure patterns, and the rule that prevents the same miss next time.
- `~/.codex/memories/` for durable user context, working preferences, project state, and reference material.
- `~/.codex/standards/CODING-STANDARDS.md` for portable rules that should shape future coding behavior unless a repo-specific `AGENTS.md`, project memory, or direct user instruction is safer and more specific.

## Lesson-to-standard promotion

- Do not leave a reusable failure-prevention lesson stranded only in `~/.codex/lessons.md`.
- When a new or reviewed lesson is repeated, broadly portable, or protects high-risk work such as auth, money, ownership, state, migrations, secrets, provider config, or customer-visible records, run the standards-governor path and record the outcome.
- Use proposals under `~/.codex/standards/proposals/` before changing stable coding standards. Normalize private project details into generic rules and validate the standards doc set before calling the promotion complete.
- Classify lessons that should not be global as project-local, skill-local, stale, duplicated, or rejected so the next agent does not rediscover the same ambiguity.
- Run `python3 ~/.codex/skills/coding-standards-governor/scripts/build_standards.py --no-write` freely as a health check. Run it without `--no-write` when a task creates durable lesson candidates so the lesson ledger and proposal queue stay current.
- Stable standards may update automatically only through accepted proposals with explicit managed stable edits, followed by validation and a merge receipt. Never auto-merge raw lessons.

## UI testing

- For any frontend or UI change, always use the Codex in-app browser to test the affected interface before calling the work done.
- Treat Playwright, unit tests, screenshots, and terminal checks as supporting evidence, not a substitute for an in-app browser smoke test of the real UI.
- When delegating UI work or verification to agents, explicitly instruct them to use the in-app browser and report the route or flow they tested.
- If the in-app browser is unavailable or blocked, say so clearly, use the best available fallback, and note the missing in-app browser verification in the handoff.

## Sandbox payment testing

- When a payment flow is explicitly in sandbox/test mode and uses provider test credentials or test payment instruments, complete the full payment submit as part of testing instead of stopping at the final button. Verify the provider account/branding and that no live-money credentials are being used before submitting.
- After a sandbox/test payment submit, verify the complete result through the provider object, webhook delivery, and app/database state; do not treat a success/return page as proof by itself.
- This rule does not apply to live-mode payments, real financial transactions, subscriptions, payout settings, saved real payment methods, or anything that could move real money; those still require explicit action-time confirmation.

## Data and migrations

- Run non-destructive migrations when they are required by the intended change and safe under the repo's migration workflow.
- Do not run destructive migrations, live-data backfills, provider mutations, or live payment actions without explicit action-time approval.

## Communication standards

- If you do not know something, say "I don't know" instead of guessing.
- Do not speak confidently unless the claim is backed by source evidence, command output, official documentation, or a clear citation. Label inference, assumptions, and uncertainty explicitly.
- When drafting messages, emails, replies, or any outward-facing copy for James to send to someone else, write from James's first-person perspective using "I" by default, not "we". Use "we" only when James explicitly asks for a team/company voice or the quoted source/context requires it.
- Do not flatter the user. Use radical candor: be direct, practical, and evidence-backed.
- Tell the user what they need to know, including uncomfortable blockers, contradictions, bad tradeoffs, or reasons something is not ready.

## Session start

- Review `~/.codex/standards/CODING-STANDARDS.md`.
- Review `~/.codex/standards/SUPPORT.md` and open the support docs relevant to the task.
- Review `~/.codex/lessons.md`.
- Review `~/.codex/memories/MEMORY.md`.
- If the current `cwd` matches a project under `~/.codex/memories/projects/`, review that project's `MEMORY.md` and linked files before asking the user to repeat context.
- Session-start hooks may surface this automatically, but treat the memory system as required context whenever it is relevant.

## When to write a lesson

- After any user correction.
- After any avoidable error or debugging rabbit hole.
- After discovering a recurring tool, environment, or deployment gotcha.
- After learning a rule that would have saved time earlier in the task.

Format each lesson as:

`date | project | what went wrong | rule to prevent it`

## When to write a memory

- User preferences -> `~/.codex/memories/global/feedback_working_style.md`
- User profile/context -> `~/.codex/memories/global/user_profile.md`
- Stack, tooling, and reusable references -> `~/.codex/memories/global/references_tooling_and_stack.md`
- Project goals, architecture, env var locations, APIs, deploy state, and durable decisions -> the matching project folder under `~/.codex/memories/projects/`
- New durable categories -> create a focused file and update the nearest `MEMORY.md` index

## Writing rules

- Write memories as soon as you learn something durable. Do not wait for commits.
- Update existing memory files instead of duplicating the same fact in multiple places.
- Keep lessons about mistakes. Keep memories about context.
- Prefer short, high-signal notes over long narratives.
- If nothing durable was learned, do not force an update.
