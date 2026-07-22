# Pp

$pp creates or improves a copy-paste prompt for Codex, ChatGPT, or GPT-5.6. It helps express the outcome, context, constraints, authority, verification, and handoff clearly without carrying out the resulting task itself.

Use it when you want a strong new-task brief, a prompt review, or a reliable prompt for research, coding, drafting, or an API agent.

Example:

    $pp Create a Codex prompt to audit our checkout flow. It must be read-only, inspect the rendered UI, and give developer-ready findings.

The skill is explicit-only. Invoke it when you need prompt authoring; normal task requests should still be executed directly.

For a safe evidence-to-fix workflow, use $prompt-read first and $prompt-action only after you select verified findings and grant change authority.
