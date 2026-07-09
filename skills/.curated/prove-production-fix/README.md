# prove-production-fix

`prove-production-fix` keeps a bug-fix run moving until the original issue is proven fixed in production.

Use it when Codex should diagnose a live bug, patch it, test it, deploy it, and re-check the exact original failure in production before calling the work fixed.

It forces a proof contract before editing, separates local/staging/deployment evidence from production proof, and loops on any failed production check. It is especially useful for customer-visible bugs, broken live routes, post-deploy regressions, UI issues, API failures, background jobs, data defects, and flaky production behavior.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/prove-production-fix
```

Restart Codex after installing new skills.
