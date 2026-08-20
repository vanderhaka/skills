# Run Gauntlet

`run-gauntlet` creates a controlled quality loop for software, UI, UX, design, writing, research, and engineering work.

Use `generate` to create a reviewable execution brief. Use `run` only when you explicitly want the loop to inspect and change the workspace. Use `ask` when the brief needs up to three short questions.

The skill keeps builders and critics independent. It requires direct evidence for each acceptance criterion. It stops at human approval gates for deployments, spending, production access, credentials, external sends, and destructive actions.

## Use

```text
Use $run-gauntlet to create a mixed UI and UX quality loop for the checkout flow. Compare the current interface with our named reference. Do not change production or deploy.
```

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/run-gauntlet
```

Restart Codex after installation.
