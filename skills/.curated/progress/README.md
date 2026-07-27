# progress

`progress` is the discovery-and-approval pre-stage for improving an existing product.

Use it when Codex should inspect an internal app, find the best real improvement, avoid overlap with active work, get one approval, and then choose the smallest safe delivery path. One bounded low-risk slice can run directly; broad, shared-boundary, or high-risk work hands off to `feature-orchestrator`.

It keeps a local `plans/progress-registry.md` for conflict detection. A canonical `plans/<slug>/plan.md` exists only when orchestrated delivery needs one. Extra decision, verification, handoff, or worker-report artifacts are created only when the downstream skill's risk or continuity contract requires them.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/progress
```

Restart Codex after installing new skills.
