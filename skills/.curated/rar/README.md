# RAR

Review and repair application flows directly, with proportionate executable verification and a concise persistent record.

- `/rar direct <target>` covers the named flow and its connected behavior.
- `/rar auto` explicitly requests a whole-repository review.
- Review-only requests leave application code unchanged.

RAR recovers requirements, repository state, setup, access, verification needs and existing authorization before editing. It asks only for essential information or intent that remains unresolved, and continues independent work while blocked.

The default is one agent with no mandatory review stages, HTML report, or new mapping infrastructure. Existing repository tooling instructions still apply. Concrete material risks or an explicit request can warrant independent review; the separate blind-audit-loop skill handles a full gauntlet.

Reuse the designated repository work record, otherwise `docs/rar.md`. Preserve decisions and unfinished work across sessions. Verify real user journeys and authoritative state where relevant, and distinguish local checks from deployment or provider proof. RAR itself grants no release or external-action authority.
