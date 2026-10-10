---
name: cap
description: Verify intended work, stage exact files or hunks, commit, and push safely. Ordinary cap is a fast completion path; on a worktree or feature branch it asks whether the task is done, then lands the tree on the default branch and removes its branch and worktree. Use cap release for full release proof. Use for plain cap, commit-and-push, cap dry-run, cap fast, cap verify, cap only, cap watch, cap release, cap cleanup, or local-only cap.
---

# Cap

## Outcome

Finish the intended work with the smallest mode that honestly proves it. Never turn “cap” into “push whatever is lying around.”

## Invariants

- Preserve unrelated work in both the worktree and index; stage exact paths only when every changed hunk belongs to the intended work, otherwise stage a contextual partial patch or stop.
- Never expose or commit secrets, `.env*`, keys, tokens, or credentials.
- Never use destructive/interactive git shortcuts or force-push.
- Verification is required unless the user explicitly accepts an unverified commit.
- Repair only safe, local, deterministic failures within the bounded loop defined by the verification reference.
- Obey repo rules and active UI/migration/deployment policies. A push does not imply deployment authority.
- For behavior changes, separate previous intended behavior, intentional changes, proof, and preservation confidence.

## Select One Mode

| Mode | Contract |
| --- | --- |
| `dry-run` | inspect, run safe read-only checks, propose staging/message; no mutation |
| `fast` | tiny bounded change; focused proof, exact-stage, commit, freshness guard, push |
| `verify` | verification and read-only diagnostics only |
| `only` | standard cap restricted to session/named files; ask if set is ambiguous |
| `watch` | post-push deployment/status observation only |
| `release` | full verify/repair/commit/push/deployment-proof and bounded recovery path |
| `cleanup` | a pushing mode plus safe post-land cleanup limited to run-owned or explicitly named targets |
| plain | default completion path: focused proof, exact-stage, freshness, commit, push, and one current deployment-status check; on a non-default branch, the finish question decides between land-and-clean-up and a branch push |

Escalate or stop when discovered risk exceeds the mode. `fast` is not valid for migrations/schema, auth/permissions/security, money, production config/env, dependencies/lockfiles, public API contracts, broad refactors, or unproved user-visible runtime behavior.

`only` limits the file/hunk scope; it does not disable the normal push. An explicit `local-only` or `do not push` request keeps the chosen mutation-capable mode commit-only.

Plain `cap` is intentionally a quick, safe completion path, not a release-proof workflow. It uses the smallest meaningful verification for the changed work and one association-aware deployment status check after a push when available. It does not automatically run a full suite, build, environment audit, browser proof, or wait for deployment completion. Use `cap release`, `cap watch`, or an explicit request for live/deployment proof when that fuller work is wanted.

Classify release sensitivity during preflight so the final result can name remaining risk. Sensitivity alone does not upgrade plain, `only`, or `cleanup` into a full deployment watch or grant recovery authority. Bounded recovery requires `release` or an explicit recovery request.

## Authoritative References

Load the files named for the selected mode before executing. These references own mechanics; do not restate or improvise them here.

- [`preflight-and-scope.md`](references/preflight-and-scope.md) — scope/project detection.
- [`verification-and-repair.md`](references/verification-and-repair.md) — check selection, env sync, repair loop.
- [`commit-and-memory.md`](references/commit-and-memory.md) — staging, commit, continuity review.
- [`push-and-branch-safety.md`](references/push-and-branch-safety.md) — branch intent, freshness, push, cleanup.
- [`finish-tree.md`](references/finish-tree.md) — finish question, intent, sync, land, and cleanup for the session's own worktree or branch.
- [`deploy-watch-and-recovery.md`](references/deploy-watch-and-recovery.md) — deployment observation and recovery.
- [`repo-special-cases.md`](references/repo-special-cases.md) — detected repo hooks only.
- [`output-format.md`](references/output-format.md) — final evidence contract.

| Mode | Required references |
| --- | --- |
| dry-run / verify | preflight, verification, output |
| fast | preflight, verification, commit, push, output; add finish-tree on a non-default branch |
| only / cleanup | preflight, verification, commit, push, deploy, output; add finish-tree on a non-default branch; skip deploy for explicit no-push/local-only |
| watch | deploy, output |
| release | every applicable reference |
| plain | preflight, verification, commit, push, deploy, output; add finish-tree on a non-default branch; skip deploy for explicit no-push/local-only; add repo special cases when detected |

## Sequence

1. Resolve mode, real repo/worktree/index state, branch intent, release sensitivity, and exact candidate files or hunks before mutation.
2. Execute the selected references in their stated order.
3. Stop on any reference exit criterion rather than weakening the contract.
4. Finish with the output reference and final workspace status.

Stop before commit/push for ambiguous scope or branch intent, unrelated pre-staged content, an unisolatable mixed file, no relevant change, unresolved required verification, failed freshness/divergence, rejected push, repeated deployment failure, or any authority boundary. Do not silently rebase, merge, pull, disable protections, fabricate config, or guess a risky production action. Finish-tree option `1` is the only standing authority to sync, land, and clean up, and only for the session's own tree.
