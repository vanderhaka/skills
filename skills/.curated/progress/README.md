# progress

`progress` is the discovery-and-approval pre-stage for improving an existing product.

Use it when Codex should inspect an internal app, find the best real improvement, avoid overlap with active worktrees, get one approval, and then hand the accepted target to `feature-orchestrator`.

It keeps a local `plans/progress-registry.md` for conflict detection and one canonical `plans/<slug>/plan.md` for delivery state. Extra decision, verification, handoff, or worker-report artifacts are created only when the downstream skill's risk or continuity contract requires them.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/progress
```

Restart Codex after installing new skills.
