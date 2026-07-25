# Prompt Read

`prompt-read` performs a strict, evidence-first, read-only investigation. It inspects the requested target and reports what is proven, unproven, blocked, and ready for a scoped fix without changing files, data, deployments, or external systems.

Invoke it by name: `$prompt-read` in Codex, `/prompt-read` in Claude Code. It is explicit-only — an ordinary request to look into something should be handled directly, not routed here.

Example:

    /prompt-read Audit the live preorder-delay dashboard. Do not change anything; prove which rows and workflows are actually affected.

Its findings can feed `prompt-action`, but formal PR-READ IDs are optional when concrete evidence is already available.
