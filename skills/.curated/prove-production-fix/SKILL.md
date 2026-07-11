---
name: prove-production-fix
description: Prove an explicitly authorized production fix through diagnosis, regression protection, deployment evidence, and live re-verification. Use when the user asks to fix and prove broken production behavior, a failed live route, a post-deploy failure, or says to keep going until a named fix is proven live. Do not trigger for an ordinary local bug fix.
---

# Prove Production Fix

## Overview

Drive a bug fix from confirmed production failure to confirmed production recovery. Do not call the work done because code changed, tests passed, a PR merged, or a deployment succeeded; close only when fresh production evidence satisfies the proof contract for the original issue.

Treat "100% proven" as "the declared production proof contract is fully satisfied." Do not imply universal absence of every related bug beyond the proven scope.

## Operating Rules

- Keep working through the loop until production proof passes or a real blocker prevents further progress.
- Separate local proof, staging proof, deployment proof, and production proof. Only production proof closes the issue.
- Prefer the repo's existing tooling, release path, test style, and observability surfaces.
- Add or update a permanent regression test for the root cause when feasible.
- Preserve unrelated user changes. Do not perform destructive production, database, or git actions without explicit approval.
- For UI bugs, verify the actual rendered production page with a fresh screenshot before making layout, spacing, alignment, wrapping, or usability claims.
- If production verification needs credentials, account access, approvals, third-party action, or a deployment controlled outside the agent, state the blocker exactly and do not claim fixed.
- Production diagnosis does not imply deployment authority. Before shipping, verify that the user explicitly authorized deployment in the current request and that active environment policy permits it. Otherwise finish at `Deploy-ready` with local proof, the exact deployment command or owner action, and the pending production proof contract.

## Required Loop

1. Lock the target.
   - Identify the production URL, environment, customer-visible behavior, failing input, affected route/API/job/data path, and the earliest known good/bad context.
   - If the user's report is vague, infer the most likely target from repo and deployment context, then confirm only when ambiguity would make production changes risky.

2. Define the proof contract before editing.
   - Original failure reproduction: the exact production action or request that currently fails, with timestamped evidence.
   - Fixed-state expectation: the precise visible result, API response, data state, background job outcome, or metric that must be true.
   - Regression guard: the local test, integration test, browser check, or script that protects the root cause.
   - Production confirmation: the live route/API/job/log/metric/screenshot evidence required after deployment.
   - Observation window: the repeat count or wait period needed for async, cached, flaky, scheduled, or data-pipeline issues.

3. Capture a production baseline.
   - Reproduce the bug against production whenever safe.
   - Use fresh evidence: hard refresh or no-cache requests, new browser context, current timestamp, real deployment alias, and relevant headers or deployment identifiers when available.
   - If direct reproduction would damage data or customers, reproduce a safe read-only variant and document the limitation.

4. Diagnose and patch.
   - Trace from symptom to root cause before changing code.
   - Make the smallest coherent fix that addresses the cause, not just the symptom.
   - Update tests, migrations, config, docs, or monitoring only when they are part of proving or preventing the bug.

5. Pass local gates.
   - Run the narrow regression check first, then the relevant broader tests/build/lint for the changed surface.
   - If a gate fails, fix it and rerun until it passes or the failure is unrelated and clearly documented.

6. Ship the fix.
   - Re-check deployment authority at action time. If it is absent, do not deploy; report `Deploy-ready` and the pending owner action.
   - Use the established deployment path for the repo or hosting provider.
   - Confirm the production environment is serving the intended commit, build, release, or artifact. A successful deployment alone is not proof.

7. Verify production.
   - Re-run the original failing scenario against production.
   - Verify the exact fixed-state expectation, not a nearby happy path.
   - Check related logs, errors, traces, metrics, database state, queue/job status, and screenshots as appropriate for the issue.
   - For cached/CDN/client-state issues, verify through a fresh session and, when relevant, after cache invalidation or propagation.

8. Loop on any miss.
   - If production still shows the original failure, record the evidence, form the next hypothesis, patch again, and repeat from diagnosis.
   - If production runs old code, solve the deployment/alias/cache problem before rechecking.
   - If a new user-impacting regression appears on the same path, treat it as part of the loop unless the user explicitly narrows scope.
   - If the result is flaky, require enough consecutive production passes to satisfy the proof contract.

9. Close only with production proof.
   - Report fixed only when every item in the proof contract passes in production.
   - If blocked, report blocked with the exact missing access/action and the last verified state.

## Evidence Standards

Use evidence matched to the bug class:

- UI: fresh production screenshot, route URL, viewport if relevant, and the exact interaction that used to fail.
- API: production request details, status code, response shape, important headers, and auth/account scope when safe to reveal.
- Backend/logging: post-deploy logs or traces showing the failing error stopped for the tested path.
- Data: before/after production records or aggregates with sensitive values redacted.
- Jobs/queues/cron: production job run identifier, trigger time, completion state, and side effect.
- Performance: production timing, error rate, or resource metric over the declared observation window.

Do not expose secrets, private customer data, tokens, payment details, or direct personal contact information in final evidence. Redact values while preserving proof quality.

## Tracking Artifact

For non-trivial fixes, create or update a repo-local artifact such as `plans/<issue-slug>/production-fix-proof.md`. Use an existing project convention if one exists. Keep it concise and current:

```markdown
# Production Fix Proof: <issue>

## Target
- Production surface:
- Original failure:
- Affected users/data:

## Proof Contract
- Reproduction evidence:
- Fixed-state expectation:
- Regression guard:
- Production confirmation:
- Observation window:

## Attempts
| Time | Hypothesis | Change | Local proof | Deployment proof | Production result | Next step |
| --- | --- | --- | --- | --- | --- | --- |

## Closeout
- Production deploy/commit:
- Production proof:
- Tests run:
- Residual risk:
- Blockers, if any:
```

## Final Response

Lead with the actual status:

- `Fixed in production`: include production URL/environment, deploy or commit identifier, timestamped production evidence, tests run, and any residual risk.
- `Not fixed yet`: include the failed production evidence and the next loop action already taken or queued.
- `Blocked`: include the exact blocker, who or what must change it, and the strongest verified state so far.
- `Deploy-ready`: include the tested commit/artifact, local and staging evidence, the exact authorized deployment action still required, and the production checks that remain pending.

Never say "done", "fixed", "resolved", or "100% proven" unless the production proof contract passed.
