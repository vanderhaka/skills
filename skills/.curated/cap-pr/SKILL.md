---
name: cap-pr
description: Open, repair, and auto-merge a change through a pull request when every safety and repository gate passes.
---

# Cap PR

## Outcome

Land the intended change through a pull request using a **two-key gate**:

1. GitHub's required checks, reviews, rules, and merge queue permit the merge.
2. Scope, intent, worktree, conflict, and repair checks still permit the merge.

Explicit invocation authorizes creating a feature branch in the current worktree, pushing it, opening a PR, making bounded repair commits, enabling native auto-merge, and cleaning up that exact merged PR branch and its clean linked worktree. It does not authorize repository-setting changes, admin bypasses, destructive data work, deployments, or mutations in another worktree.

## Invariants

- Preserve unrelated work and pre-existing staged state. Never use `git add -A`.
- Never print or commit secrets, `.env*`, keys, tokens, credentials, or private provider data.
- Treat every other worktree as user-owned. Inspect it read-only; never switch, stash, reset, clean, rebase, merge, commit, or remove it.
- Never force-push, bypass protections, skip checks, weaken tests, or edit CI merely to turn red into green.
- Repair only local, deterministic failures caused by this PR. Keep repairs reviewable and inside the PR's intent.
- A worktree is not a conflict merely because it exists. Distinguish textual conflicts from competing intent.
- Merge is terminal only after a current GitHub read-back says `MERGED`. Merge is not deployment or production proof.
- Cleanup is terminal only after exact merged-state, branch, SHA, cleanliness, and worktree-registration read-backs pass. Never remove the primary checkout, a dirty worktree, or an unrelated worktree.

## Sequence

### 1. Establish Exact Scope

Load Cap's [preflight](../cap/references/preflight-and-scope.md), [verification](../cap/references/verification-and-repair.md), and [commit](../cap/references/commit-and-memory.md) references. They are the single source of truth for scope, secrets, checks, exact staging, and commit construction.

Resolve:

- intended files or contextual hunks
- base branch and current branch
- pre-existing index and worktree changes
- required local checks and release sensitivity
- repository instructions and pull-request conventions

Use a non-default feature branch for the PR. If the intended change is on the default branch but uncommitted, create a unique feature branch in the current worktree only after scope is exact.

A detached worktree is a routine, reversible branch-attachment case, not a user decision. Inspect refs and worktrees, infer a short slug from the change intent, then run:

```bash
cap_pr_home="${CODEX_HOME:-$HOME/.codex}/skills/cap-pr"
python3 "$cap_pr_home/scripts/attach_detached_branch.py" \
  --slug "<change-intent>" \
  --prefix "<repo-convention-or-codex>"
```

The helper preserves `HEAD` and dirty state and chooses a unique suffix rather than overwriting an existing local or remote branch. If no meaningful slug is available, use its `cap-pr-<short-sha>` fallback. Do not ask merely because `HEAD` is detached.

Stop only when attachment cannot preserve the current commit and worktree state, the repository mandates an incompatible exact branch, or the detached commit is clearly owned by a branch checked out in another worktree and the current worktree has no unique intended change.

Completion criterion: every intended hunk, excluded hunk, local check, base branch, and head branch is named; no unrelated staged content or secret-bearing path is in scope.

### 2. Classify Worktree And Intent Risk

Run:

```bash
git worktree list --porcelain
cap_pr_home="${CODEX_HOME:-$HOME/.codex}/skills/cap-pr"
python3 "$cap_pr_home/scripts/conflict_probe.py" \
  --base "origin/<base-branch>" \
  --head HEAD
```

If `CODEX_HOME` is unset, use `~/.codex`.

For every other worktree, classify overlap as:

- `none`: no candidate-path or contract overlap
- `compatible`: both intentions are clear and can coexist
- `ambiguous`: choosing a resolution could discard or change another intention

Inspect relevant diffs when path overlap is insufficient to determine intent. Do not display secret values or broad private diffs. For `ambiguous`, stop and explain in plain English:

- what this PR is trying to do
- what the other worktree or branch is trying to do
- the overlapping files, contract, state, or behavior
- what could be lost or contradicted
- the safest options and recommendation

Completion criterion: every live worktree is classified, and no ambiguous intent conflict remains.

### 3. Verify, Commit, And Probe Before PR

Run the selected local checks, exact-stage the intended content, inspect the staged diff, and commit on the feature branch using Cap's references.

Fetch current remote refs, then run the conflict probe against the exact commit before pushing or opening the PR. A clean probe is an early gate, not permanent proof. If the remote base is newer but the probe is clean, continue without asking. Merge the current base into the feature branch only when repository rules require an up-to-date head; verify again after that merge.

If Git reports a conflict, merge the current remote base into the feature branch only when both intentions can be stated, both can be preserved, and focused checks can prove the result. Commit the resolution separately. Never resolve by choosing “ours” or “theirs” wholesale, rebasing, or force-pushing.

Completion criterion: local checks pass, the exact intended commit exists on a non-default branch, and the early conflict probe is clean or the run has stopped with a plain-English conflict report.

### 4. Run The Pull-Request Loop

Before any GitHub mutation, read [PR loop](references/pr-loop.md) completely and follow it without weakening its gates.

Open a ready-for-review PR, read back its base, head, head SHA, and diff, then watch required checks, automated findings, review state, and mergeability. Apply at most three repair commits. After each repair:

1. Re-run the narrowest local proof.
2. Inspect the exact repair diff.
3. Commit and push only the repair.
4. Re-run worktree, intent, and base-conflict checks.
5. Read back the new PR head SHA before continuing.

Completion criterion: the PR is read back as `MERGED`, or the run stops with a named blocker, evidence, and the smallest decision James must make.

### 5. Clean Up The Merged PR State

Only after the exact PR is read back as `MERGED`, read [post-merge cleanup](references/cleanup.md) completely and run its helper with the intended base, exact PR head branch, and final guarded head SHA.

The helper may remove only this run's clean linked worktree and exact merged PR branches. If the only dirt is reproducible generated output classified during scope review, preserve every exact artifact outside the worktree with hashes and a manifest before cleanup. Unknown, tracked, secret-like, or partially classified dirt remains a stop. The helper must independently re-read GitHub state, refuse mismatches or another open PR using the branch, avoid broad worktree pruning, never force-remove a worktree, and verify the target registration and refs are gone. The primary checkout is retained and unrelated worktrees remain untouched.

If the PR merged but cleanup is blocked, do not call the whole run unmerged. Report `merged; cleanup blocked`, the retained path or branch, and the exact reason.

Completion criterion: the merged linked worktree is no longer registered, its exact local and remote PR branches are absent, preserved artifacts have a reported bundle and manifest, and unrelated worktrees are unchanged; or every safely retained item is named.

## Hard Stops

Stop without merging for:

- ambiguous scope, branch ownership, worktree intent, or conflict resolution
- unrelated or pre-existing failures blocking the PR
- the same failure signature returning after one attempted fix and current-source research
- more than three repair commits
- requested changes that require a product, architecture, permission, privacy, security, money, migration, or external-contract decision
- missing credentials, write permission, required approval, or repository auto-merge support
- unexpected head SHA, base branch, PR author, diff expansion, or external push
- destructive migration, live-data/provider mutation, deployment, or production action
- any proposal to use admin merge, disable a rule, skip a check, weaken a test, or conceal a finding
- cleanup before exact `MERGED` read-back, against a dirty or mismatched worktree, or against a branch still used by another open PR

## Final Report

Report:

- PR URL and final state
- base, head, and merged SHA when available
- initial change and repair commits
- worktrees inspected and overlap classification
- checks, reviews, and conflicts resolved
- post-merge cleanup result, including any retained path or branch
- skipped or unproved boundaries
- previous intended behavior, intentional change, and preservation confidence
- final workspace state

If stopped, lead with why it did not merge and the exact user decision required.
