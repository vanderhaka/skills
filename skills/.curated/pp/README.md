# Pp

`pp` creates or improves a copy-paste prompt for Codex, ChatGPT, Claude, or the API. It helps express the outcome, context, constraints, authority, verification, and handoff clearly without carrying out the resulting task itself.

Use it when you want a strong new-task brief, a prompt review, or a reliable prompt for research, coding, drafting, or an API agent.

Invoke it by name: `$pp` in Codex, `/pp` in Claude Code.

In Claude Code, after writing a prompt it asks with a card whether to start a new thread with it now (in the same place as the current session) or copy it to the clipboard. Where no session-creation tool exists, it copies to the clipboard.

Example:

    /pp Create a Codex prompt to audit our checkout flow. It must be read-only, inspect the rendered UI, and give developer-ready findings.

The skill is explicit-only, and its description says so on both surfaces — Codex enforces this through `policy.allow_implicit_invocation`, Claude Code only through the description text, because it reads no invocation-policy field. Invoke it when you need prompt authoring; normal task requests should still be executed directly.

For a safe evidence-to-fix workflow, use `prompt-read` first and `prompt-action` only after you select verified findings and ask for the change.
