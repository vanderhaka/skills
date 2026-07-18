# Deploy Watch and Recovery

Use this reference after a push in plain, `only`, `cleanup`, or `release` mode, and for an explicit `watch` target. Skip it for an explicit no-push/local-only run.

Mode gate: `cap watch` and release-sensitive plain, `only`, or `cleanup` runs are observation-only. On `Error` or `Canceled`, collect the deployment identifier and failure evidence, recommend the next action, and stop without editing, committing, or pushing. A pushing mode does not gain recovery authority merely because it loaded this reference. The recovery loop below runs only in `cap release` or another mode whose current request explicitly authorizes deployment-recovery commits and push.

## When to Watch

Run the full deployment watch when:

- the user asks for `cap release`, deploy, production proof, or live verification
- the change touches deployment config, production env handling, public runtime behavior, auth redirects, payments, webhooks, cron, migrations, or other release-sensitive surfaces
- repo memory or local continuity says a deploy watch is expected for this project
- the latest linked deployment reports `Error` or `Canceled`

For plain `cap` on low-risk changes, a short post-push deployment status check is enough unless one of the escalation conditions applies.

## Vercel Status Check

If `vercel` is unavailable or the repo is not linked, record deployment observation as skipped with that reason.

- Check deployments with plain `vercel ls`; this installed CLI rejects `--limit`.
- Prefer an explicitly named deployment URL/identifier in `watch` mode. Otherwise identify the deployment produced by the pushed commit and target branch. Use `vercel inspect` or provider metadata to confirm the association; do not assume the first row belongs to this run when concurrent deployments are possible.
- If the pushed commit cannot be associated with a deployment, report deployment proof as blocked/unproven instead of watching an arbitrary latest row.
- If the associated deployment is already `Ready`, `Error`, or `Canceled`, report it inline.
- For a full watch, continue polling every 60 seconds until terminal status.

## Full Vercel Deployment Watch

- Stop the watch when deployment reaches `Ready`, `Error`, or `Canceled`.
- Treat `Ready` as deployment success only. It does not by itself prove the original live behavior, provider integration, migration effect, or external account state.
- In a recovery-authorized mode, treat `Error` or `Canceled` as the start of bounded recovery. In any observation-only mode, report and stop.
- If the watch cannot run in the background in the current environment, keep it in the foreground until terminal status or the user asks to stop.
- If the watch runs unusually long, continue reporting state rather than silently stopping.

## Automatic Recovery Loop

When a deployment fails:

- Inspect the failure immediately.
- Prefer Vercel MCP tools when available for deployment status and build/runtime logs.
- Otherwise use the best available CLI inspection commands such as `vercel inspect` and deployment logs.

Classify the failure:

- build error
- runtime error
- missing or mismatched env var
- config or routing issue
- external or authorization blocker

If the cause is local and deterministic, fix it automatically only in a recovery-authorized mode. Do not mutate hosted env vars, project settings, databases, payment/provider state, or other external systems without the authority required for that exact action.

Before the next recovery commit, re-run the narrowest relevant local verification:

- build issues -> build plus nearby typecheck or lint
- runtime issues -> most relevant app tests plus build when needed
- env or config issues -> relevant config validation plus build

Then:

- Stage only fix-related files.
- Create a follow-up Conventional Commit.
- Push it.
- Restart the 60-second deployment watch.

Continue diagnose -> fix -> verify -> commit -> push -> watch until the associated deployment reaches `Ready`.

Stop after 3 follow-up recovery commits in one cap run, or earlier if the same failure signature repeats after a fix.

When the recovery cap is reached, report the associated deployment identifier or URL, repeated failure evidence, and files changed during recovery.

## Hard Blockers

Stop recovery for:

- missing secrets or credentials Codex cannot safely create
- authorization, billing, quota, or org-level Vercel restrictions
- external outages
- ambiguous product decisions
- destructive schema or data migrations
- repeated nondeterministic failures where root cause is not knowable from repo and logs

When blocked, report the exact blocker, associated deployment identifier or URL, and log evidence.

Do not fabricate env values, disable protections, or guess at risky production changes just to force a green deploy.
