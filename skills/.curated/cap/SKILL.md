---
name: cap
description: Verify intended work, repair bounded safe failures, exact-stage, commit, and push safely. Use for plain cap, commit-and-push, cap dry-run, cap fast, cap verify, cap only, cap watch, cap release, or cap cleanup. Each mode preserves unrelated changes and loads only its disclosed operational references.
---

# Cap

## Outcome

Finish the intended work with the smallest mode that honestly proves it. Never turn “cap” into “push whatever is lying around.”

## Invariants

- Preserve unrelated changes and stage exact paths only.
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
| `only` | plain flow restricted to session/named files; ask if set is ambiguous |
| `watch` | post-push deployment/status observation only |
| `release` | full verify/repair/commit/push/deployment-proof and bounded recovery path |
| `cleanup` | a pushing mode plus only safe run-owned post-land cleanup |
| plain | standard verify/repair/exact-stage/commit/freshness/push/status path |

Escalate or stop when discovered risk exceeds the mode. `fast` is not valid for migrations/schema, auth/permissions/security, money, production config/env, dependencies/lockfiles, public API contracts, broad refactors, or unproved user-visible runtime behavior.

## Authoritative References

Load the files named for the selected mode before executing. These references own mechanics; do not restate or improvise them here.

- [`preflight-and-scope.md`](references/preflight-and-scope.md) — scope/project detection.
- [`verification-and-repair.md`](references/verification-and-repair.md) — check selection, env sync, repair loop.
- [`commit-and-memory.md`](references/commit-and-memory.md) — staging, commit, continuity review.
- [`push-and-branch-safety.md`](references/push-and-branch-safety.md) — branch intent, freshness, push, cleanup.
- [`deploy-watch-and-recovery.md`](references/deploy-watch-and-recovery.md) — deployment observation and recovery.
- [`repo-special-cases.md`](references/repo-special-cases.md) — detected repo hooks only.
- [`output-format.md`](references/output-format.md) — final evidence contract.

| Mode | Required references |
| --- | --- |
| dry-run / verify | preflight, verification, output |
| fast / only / cleanup | preflight, verification, commit, push, output |
| watch | deploy, output |
| release | every applicable reference |
| plain | preflight, verification, commit, push, output; repo special cases when detected |

## Sequence

1. Resolve mode, real repo/worktree state, branch intent, and exact candidate files.
2. Execute the selected references in their stated order.
3. Stop on any reference exit criterion rather than weakening the contract.
4. Finish with the output reference and final workspace status.

Stop before commit/push for ambiguous scope or branch intent, no relevant change, unresolved required verification, failed freshness/divergence, rejected push, repeated deployment failure, or any authority boundary. Do not silently rebase, merge, pull, disable protections, fabricate config, or guess a risky production action.
