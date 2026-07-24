# Deploy Watch and Recovery

Use this reference after a push in plain, `only`, `cleanup`, or `release` mode, and for an explicit `watch` target. Plain, `only`, and `cleanup` perform one current-status check; `release` and `watch` may wait. Skip it for an explicit no-push/local-only run.

Mode gate: release-sensitive plain, `only`, or `cleanup` runs are observation-only; `cap watch` is also observation-only. On `Error` or `Canceled`, collect the deployment identifier and failure evidence, recommend the next action, and stop without editing, committing, or pushing. A pushing mode does not gain recovery authority merely because it loaded this reference. The recovery loop below runs only in `cap release` or another mode whose current request explicitly authorizes deployment-recovery commits and push.

## When to Watch

Run the full deployment watch only when:

- the user asks for `cap release`, deploy, production proof, or live verification
- repository rules explicitly require it for the named change

Release-sensitive changes still need their risk stated in the final result, but do not silently turn plain `cap` into a foreground wait. Use `cap watch` later or `cap release` when the user wants terminal deployment evidence.

For plain, `only`, and `cleanup`, one association-aware status check is enough. If it is still Building, report that current state and finish.

## Vercel Status Check

If `vercel` is unavailable or the repo is not linked, record deployment observation as skipped with that reason.

- Check deployments with plain `vercel ls`; this installed CLI rejects `--limit`.
- Prefer an explicitly named deployment URL/identifier in `watch` mode. Otherwise identify the deployment produced by the pushed commit and target branch. Use `vercel inspect` or provider metadata to confirm the association; do not assume the first row belongs to this run when concurrent deployments are possible.
- If the pushed commit cannot be associated with a deployment, report deployment proof as blocked/unproven instead of watching an arbitrary latest row.
- If the associated deployment is already `Ready`, `Error`, or `Canceled`, report it inline.
- In plain, `only`, and `cleanup`, do not poll after this check, even when the deployment is Building.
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
