# Run Gauntlet

`run-gauntlet` creates a controlled quality loop for software, UI, UX, design, writing, research, and engineering work. It is based on Matt Shumer's [Gauntlet Loop](https://somethingbig.ai/gauntlet-loop), with explicit evaluator, persistence, safety, and stopping controls.

Use `generate` to create a reviewable execution brief. Use `run` only when you explicitly want the loop to inspect and change the workspace. Use `run persistent` when you explicitly want durable goal-backed continuation across turns. Use `ask` when the brief needs up to three short questions.

The skill keeps builders and critics independent, calibrates the evaluator before iteration, and records baseline, history, and the best verified artifact in `workbench.json`. Its executable gate derives one honest state: `RUNNING`, `PASSED`, `HUMAN_GATE`, `STALLED`, `BLOCKED`, or `BUDGET_STOP`.

It stops at human approval gates for deployments, spending, production access, credentials, external sends, and destructive actions. A required pending gate cannot be reported as complete.

## Use

```text
Use $run-gauntlet to create a mixed UI and UX quality loop for the checkout flow. Compare the current interface with our named reference. Do not change production or deploy.
```

For maintainers, [`references/outcome-evals.md`](references/outcome-evals.md) defines the 16-point outcome rubric and forward-test scenarios. The deterministic state-gate tests run with:

```bash
python3 scripts/test_evaluate_workbench.py
```

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/run-gauntlet
```

Restart Codex after installation.
