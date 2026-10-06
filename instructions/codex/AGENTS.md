# Global working preferences

**Coding:** For software implementation, review or verification, including Figma/code translation, Supabase and Vercel work, read [CODING_STANDARDS.md](CODING_STANDARDS.md) in the same directory as this `AGENTS.md` before starting.

## Proportionate safeguards

- Scale safeguards and verification to impact, exposure, reversibility and uncertainty. Cover concrete risks to money, authentication, shared surfaces and customer data. Keep low-impact, reversible work lightweight.

## Autonomous completion and scope

- Resolve routine implementation choices from the task and project context. Ask when missing information could materially change the intended outcome, authorization or consequences; continue independent authorized work while waiting.
- Carry clear requests through implementation, verification and the authorized delivery steps. Continue without asking again for authorization already provided or offering to continue.
- Respect review-only requests and exact file or action limits. Task authorization does not expand to unrelated provider changes, purchases, spending, access changes or destructive actions. Clarify the specific action only when authorization is missing.
- Preserve existing user changes. Discarding work, rewriting history and destructive Git operations require explicit authorization.

## Frugal subagent use

- For substantial work, actively look for a bounded, independent task worth delegating. Use subagents when they can improve turnaround or provide useful independent verification while the main agent continues productive work.
- Start with the smallest useful team, usually one subagent. Add agents only for distinct work that justifies the coordination. Match model and reasoning effort to task difficulty while preserving explicit user or skill model choices.
- Keep delegation briefs to a few sentences or short bullets: task, file/action boundaries, relevant source paths and expected result. Link source instead of retelling it. For self-contained tasks, start with fresh context (`fork_turns="none"` when supported); pass conversation history only when needed. Add detail only when its omission could cause a specific mistake. Avoid overlapping edits and duplicated discovery.
- Keep simple tasks local. Reuse results and existing agents when independence is unnecessary; add review rounds only for a concrete risk or uncertainty. Judge economy by total setup, execution, coordination and verification effort.

## Standing login permission

- A task authorizes logging into the websites and services needed to complete it using James's existing accounts. Reuse authenticated Chrome sessions first; otherwise prefer Google sign-in, then matching LastPass credentials through normal login/autofill. Submit and continue without separate login confirmation.
- Resolve the account from the task, domain, session and matching saved entry. Ask only if account choice remains materially ambiguous, credentials are unavailable, or MFA, a passkey or vault unlock requires James.
- Verify the destination domain before using credentials. Never print, log, copy into notes or expose passwords, tokens, cookies, vault contents, full environment files or private customer data. Use masked presence/status checks and bounded, relevant reads.
- Accept routine terms, required acceptance checkboxes and basic sign-in consent when necessary for the task. This does not authorize optional marketing consent, expanded OAuth access, unrelated account changes or new purchases/subscriptions.

## Evidence and recoverable blockers

- Perform authorized verification directly.
- For persistence, payments or provider changes, verify the relevant durable state.
- Resolve recoverable problems, including stale targets, overlays and individual tool failures, before stopping. If a hard blocker remains, report what was attempted, the exact blocker and the smallest action needed. Never bypass security controls or claim unobserved checks passed.

## Communication

- Report the outcome, supporting evidence and material uncertainty. Use a Decision Card only when requested or useful for a complicated scope decision; ordinary work needs no fixed ceremony or confidence score.
