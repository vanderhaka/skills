# Three restructuring passes

The source was James's live `~/.codex/AGENTS.md` on 2026-10-07: 23 bullets,
42 lines and 805 words. Its SHA-256 was
`d0b676ecd7d980ae71d5f868731264b23962d909f605227734420930463296f7`.
The live file was left untouched.

Three subagents made successive proposals, each building on the preceding pass.
Each pass is a separate commit in this PR; the final files implement pass 3.

| Pass | Restructuring | AGENTS.md words | All operative files |
| --- | --- | ---: | ---: |
| Original | Every instruction always loaded | 805 | 805 |
| 1: Prune | Consolidate repeated clauses; extract coding standards | 576 | 800 |
| 2: Disclose | Add mandatory access and delegation references | 405 | 807 |
| 3: Compact | Keep universal boundaries and three explicit read conditions, with integration corrections | 237 | 768 |

Counts use whitespace splitting, exclude human documentation, and are not token
measurements. Pass 3 reduces the entry file by 70.6%. Most rules are relocated,
so the whole package shrinks by 4.6%; shortening alone does not establish better
adherence or lower runtime cost.

## Remove repetition, disclose procedures

The actual cuts consolidate wording already covered by another retained rule:

- A concrete current requirement excludes speculative future-proofing; authorized
  scope excludes unrelated cleanup.
- Meaningful uncovered behavior or regression risk justifies tests; a file change
  alone adds no reason.
- One global proportionality rule replaces repeated verification reminders.
- One no-renewed-permission rule covers general completion and routine login.
- Recoverable failures include stale targets, overlays and individual tool failures.

These are editorial equivalence judgments. Possible model-default no-ops, such as
plain-English style and routine-choice autonomy, have not been tested against a
fresh model; their meanings remain. No original bullet is discarded in full.

The final entry keeps scope, privacy, user-work preservation, proportionality,
communication and standing login permission visible. Explicit conditions require
reading sibling files before the relevant work. UI verification, persistence,
payments, provider changes and releases reach `CODING_STANDARDS.md` even when no
code is edited. `ACCESS.md` handles sign-in and consent; `DELEGATION.md` handles
substantial work and agent dispatch. References are read from Codex home, regardless of the task directory. The
source is `AGENTS.template.md`; the installation copies it to `AGENTS.md`.

## Original-rule disposition

IDs follow the original bullets in source order. Section names identify the
retained authoritative destination (`AGENTS` means the installed entry); split rows preserve global boundaries while
disclosing the procedure.

| ID | Original intent | Final destination |
| --- | --- | --- |
| 01 | Simplest maintainable solution and exact simplification question | CODING_STANDARDS: Implement |
| 02 | Current requirements only; no speculative additions or unrelated cleanup | CODING_STANDARDS: Implement; AGENTS scope |
| 03 | Proportionate safeguards; money, authentication, shared surfaces and customer data | AGENTS |
| 04 | Relevant checks, meaningful tests and observable completion | CODING_STANDARDS: Verify and finish |
| 05 | Routine choices; material clarification; continue independent work | AGENTS |
| 06 | Complete authorized work, recover and avoid renewed permission | AGENTS; coding completion; access submission |
| 07 | Review-only and exact limits; separate authority for unrelated actions | AGENTS |
| 08 | Preserve changes, inspect baseline, scope edits and stage intended paths | AGENTS; CODING_STANDARDS: Implement |
| 09 | Consider bounded delegation during substantial work | DELEGATION |
| 10 | Small justified team; appropriate model and effort; preserve explicit choices | DELEGATION |
| 11 | Concise briefs, source links, context choices and separate ownership | DELEGATION |
| 12 | Simple tasks local; reuse agents/results; justified reviews and total economy | AGENTS; DELEGATION; global proportionality |
| 13 | Existing-account login permission; Chrome, Google, LastPass; submit and continue | AGENTS; ACCESS |
| 14 | Resolve account; ask for ambiguity, missing credentials or user-only steps | ACCESS |
| 15 | Verify domain; protect secrets and customer data; bounded masked reads | AGENTS; ACCESS |
| 16 | Routine required consent allowed; optional consent and account/spend changes excluded | ACCESS |
| 17 | Direct UI checks, suitable runtime, proportional breadth and reused evidence | CODING_STANDARDS: Verify and finish |
| 18 | Durable provider state, deployed revision/live behavior and distinct evidence | CODING_STANDARDS: Verify and finish |
| 19 | Recover tools; report exact blocker and smallest action; security and honest claims | AGENTS |
| 20 | Plain concise English, evidence/uncertainty and proportionate Decision Cards | AGENTS |
| 21 | Figma/SwiftUI guidance only for actual translation | CODING_STANDARDS: Skill scope, unchanged |
| 22 | Supabase checks warranted by affected behavior; no automatic non-database query | CODING_STANDARDS: Skill scope, unchanged |
| 23 | Reuse Vercel evidence; proportionate dev-server smoke check | CODING_STANDARDS: Skill scope, unchanged |

## Static routing review

The following cases were checked by reading the entry and following its
conditions. These are static text checks, not observations of a running agent.

| Case | Required reference or visible boundary |
| --- | --- |
| Rewrite a sentence | No reference; simple tasks remain local |
| Review code without editing | Coding standards; global review-only scope |
| Fix a small UI label | Coding standards; meaningful, lightweight verification |
| Change checkout or login behavior | Coding standards; global money/authentication/data safeguards |
| Sign into a required provider | Access; visible standing permission |
| Encounter MFA or a locked vault | Access; James-required step |
| Encounter marketing consent or expanded OAuth | Access; separate authorization |
| Make a non-database Supabase edit | Coding standards; no automatic test query |
| Start a development server | Coding standards; appropriate smoke check |
| Delegate substantial work | Delegation; bounded brief and model/team choices |
| Read files containing secrets | Global privacy boundary; bounded masked checks |
| Work in a dirty checkout | Global preservation; coding standards for scoped staging |

All 23 rules and 12 cases are accounted for. Documentation links resolve, the exact
simplification question and completion criterion remain, and the three skill
scope exceptions are unchanged. The installation example passes shell syntax and isolated-filesystem checks,
including backup preservation and the template-to-`AGENTS.md` copy. It was not
executed against the live Codex home. Repository skill validation, the public-safety audit
and whitespace checks also pass.

Adoption requires copying all four operative files together, as described in
[README.md](README.md). Runtime reference-loading reliability and behavioral
no-op candidates have not been measured.
