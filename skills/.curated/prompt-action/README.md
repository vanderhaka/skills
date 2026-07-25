# Prompt Action

`prompt-action` revalidates supplied evidence and completes a scoped fix. It accepts a Prompt Read report, handoff, bug report, logs, screenshots, code references, or a plain-language summary; it does not require special finding IDs.

Invoke it by name: `$prompt-action` in Codex, `/prompt-action` in Claude Code. It is explicit-only — routine bug fixes and feature work you ask for directly should be done directly, not routed here. Naming the skill does not by itself authorize changes; the request has to ask for the fix.

Example:

    /prompt-action Revalidate this evidence and complete the remaining local fix with proof. Do not deploy or alter production data without asking first.

It makes the smallest authorized local change, verifies it, and asks only for a specific external approval when that is truly required.
