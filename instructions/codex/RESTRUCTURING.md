# Pass 2: stronger progressive disclosure

This staged draft applies `writing-for-agents` to the original 23 bullets and improves on pass 1. It changes no live configuration. `AGENTS.md` keeps authorizations, scope, secrets, user-work protection, proportionate evidence and communication visible on every branch. Three mandatory pointers disclose code, login/required consent and delegation procedures. Each target resolves in the directory containing `AGENTS.md`, independent of the task's working directory.

The login authorization remains visible even before its reference is read. Credential and private-data protection remains visible during file inspection without login. Provider-only persistence, payment and change verification remains global, so it requires no coding trigger. The code pointer names Supabase work and Figma/SwiftUI translation explicitly to reach the provider-specific scope exceptions. The login pointer covers required consent as well as sign-in. The delegation pointer fires for substantial work even before an agent is selected, and again before any dispatch; simple tasks stay local.

## Disposition of all original bullets

IDs match `work/sources/inventory.md`. None of the 23 original bullets is removed in full. Meaning moved behind a pointer remains an instruction, not optional reading.

| ID | Decision | Authoritative destination and retained meaning |
| --- | --- | --- |
| 01 | Moved | `CODING_STANDARDS.md` / Simple implementation. Preserves the simplest maintainable solution and the exact question: `can you radically simplify the implementation without losing quality.` |
| 02 | Moved; duplicate sentence removed | `CODING_STANDARDS.md` / Simple implementation. Concrete current requirements remain the condition for abstractions, dependencies, configuration and infrastructure. This already excludes speculative future-proofing; unrelated cleanup remains outside the task limits in `AGENTS.md` / Boundaries. |
| 03 | Retained; merged | `AGENTS.md` / Evidence and communication, first bullet. Preserves impact, exposure, reversibility, uncertainty, money/authentication/shared-surface/customer-data risks and lightweight treatment of reversible work. |
| 04 | Moved; duplicate clause removed | `CODING_STANDARDS.md` / Verification and completion. Existing and required project checks, meaningful uncovered behavior/regression risks and the observable stop criterion remain. The removed file-change clause repeats the meaningful-risk condition. |
| 05 | Retained; merged | `AGENTS.md` / Complete authorized work, first bullet. Routine choices come from task/context; material outcome/authorization/consequence uncertainty triggers a question while independent authorized work continues. |
| 06 | Retained; merged | `AGENTS.md` / Complete authorized work. Completion through authorized delivery and no repeated permission/offering to continue sit in the first bullet. Recovery is co-located in the second bullet with 19. |
| 07 | Retained | `AGENTS.md` / Boundaries, first bullet. Review-only and exact file/action limits remain, with all provider/purchase/spending/access/destructive-action exclusions and the missing-action-authorization clarification rule. |
| 08 | Retained | `AGENTS.md` / Boundaries, second bullet. Preserves existing work, baseline inspection, scoped edits, intended-path staging and explicit authorization for discarding work, rewriting history or destructive Git operations. Keeping baseline inspection global also covers non-code edits. |
| 09 | Moved with explicit trigger | `AGENTS.md` / Conditional references routes substantial work to `DELEGATION.md`, first bullet. Active assessment, a bounded independent task, useful delegation and productive main-agent work remain. |
| 10 | Moved | `DELEGATION.md`, second bullet. Preserves the smallest useful team, usually one agent; distinct justified additions; difficulty-matched model/effort; and explicit user or skill model choices. |
| 11 | Moved | `DELEGATION.md`, third bullet. Preserves concise bounded briefs, source links, fresh context for self-contained tasks, history only when needed, sufficient detail and edit/discovery separation. |
| 12 | Retained and moved; duplicate clause removed | Simple work stays local in `AGENTS.md` / Conditional references. Agent/result reuse, justified review rounds and total setup/execution/coordination/verification economy move to `DELEGATION.md`, fourth bullet. Proportionate verification is already authoritative globally under 03. |
| 13 | Retained and moved | Standing permission for needed logins with James's existing accounts remains in `AGENTS.md` / Boundaries, fourth bullet. Chrome, Google sign-in, LastPass/autofill and submission without separate confirmation move to `ACCESS.md`, steps 3–4. |
| 14 | Moved | `ACCESS.md`, step 2. Preserves account resolution from task/domain/session/saved entry and all ambiguity, missing-credential, MFA, passkey and vault-unlock escalation conditions. |
| 15 | Retained and moved | Secrets/private-data protection, masked checks and bounded reads remain always visible in `AGENTS.md` / Boundaries, third bullet. Domain verification moves to `ACCESS.md`, step 1, reached before credentials are used. |
| 16 | Retained and moved; merged | `AGENTS.md` / Boundaries, fourth bullet authorizes necessary routine terms, required acceptance checkboxes and basic sign-in consent, and retains every optional-marketing/OAuth/account-change/purchase/subscription exclusion. `ACCESS.md`, step 4 performs the authorized acceptance and submission. Repeated login/account-selection permission is consolidated with 13–14. |
| 17 | Retained; merged | `AGENTS.md` / Evidence and communication, first two bullets. Preserves direct verification, affected UI behavior/rendering, suitable runtime, proportional breadth, evidence reuse and tool-versus-proof distinction. |
| 18 | Retained and moved | Durable-state verification for persistence, payments and provider changes and separation of local checks/deployment/business results remain in `AGENTS.md` / Evidence and communication, second bullet. Intended deployed revision/live behavior move to `CODING_STANDARDS.md` / Verification and completion under the explicit release trigger. |
| 19 | Retained; merged | `AGENTS.md` / Complete authorized work, second bullet preserves recovery examples and precise blocker reporting. `AGENTS.md` / Boundaries, third bullet pairs recovery with respecting security controls and reporting only observed checks. |
| 20 | Retained | `AGENTS.md` / Evidence and communication, third bullet. Plain English, direct sentences, concise updates, outcome/evidence/uncertainty and the specific Decision Card/ceremony/confidence-score rule all remain. Pass 1's assumed-default writing-style cut is restored. |
| 21 | Moved | `CODING_STANDARDS.md` / Skill scope, first bullet, unchanged. The pointer specifically reaches actual Figma/SwiftUI translation. |
| 22 | Moved | `CODING_STANDARDS.md` / Skill scope, second bullet, unchanged. The Supabase-work trigger reaches affected-service guidance even without code; database checks remain warranted rather than automatic for non-database edits. |
| 23 | Moved | `CODING_STANDARDS.md` / Skill scope, third bullet, unchanged. Software verification reaches shared smoke/full-flow evidence and proportionate dev-server smoke checks. |

## No-op assumptions and limits

This pass removes no behavior on the assumption that a model already obeys it. Pass 1 treated the writing-style sentence as a possible no-op in the current Codex setup; this pass restores it because no comparison established that assumption. Removed clauses are semantic duplicates of retained conditions, not claims about model defaults. Their equivalence is an editorial judgement and could still need revision if a behavior test exposes a difference.

The pointers and coverage map were inspected. No agent-loading experiment or model comparison was run in this pass, so reliable routing remains unverified. Moving procedures reduces always-loaded context while adding three reference files for the human to maintain. Login and delegation remain separate because their triggers and procedures differ; combining them would load irrelevant procedures for either branch.

## Sizes

Counts are recorded below after file verification. Words use whitespace splitting; bytes use UTF-8. These are file-size proxies, not model token counts. `NOTES.md` is audit material, not an agent reference.

| File | UTF-8 bytes | Words | Lines |
| --- | ---: | ---: | ---: |
| `AGENTS.md` | 3,065 | 405 | 27 |
| `CODING_STANDARDS.md` | 1,198 | 168 | 17 |
| `ACCESS.md` | 565 | 78 | 6 |
| `DELEGATION.md` | 1,078 | 156 | 6 |
| Agent files combined | 5,906 | 807 | 56 |

The always-loaded file is 405 words, 49.7% shorter than the original (805 words) and 29.7% shorter than pass 1 (576 words). All agent files together total 807 words; the reduction comes from conditional loading rather than dropping requirements.
