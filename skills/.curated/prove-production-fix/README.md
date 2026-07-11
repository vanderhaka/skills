# prove-production-fix

`prove-production-fix` keeps an explicitly authorized live-fix run moving until the original production issue is proven recovered or a precise authority/access blocker is reached.

Use it when the user explicitly asks for a named production/live issue to be fixed and proven through deployment. Do not use it for an ordinary local bug fix. If deployment was not explicitly authorized, it stops at `Deploy-ready` with the pending owner action and production proof contract.

It forces a proof contract before editing, separates local/staging/deployment evidence from production proof, and loops on any failed production check. It is especially useful for customer-visible bugs, broken live routes, post-deploy regressions, UI issues, API failures, background jobs, data defects, and flaky production behavior.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/prove-production-fix
```

Restart Codex after installing new skills.
