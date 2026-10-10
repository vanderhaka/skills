# Push and Branch Safety

Use this reference only for modes that permit commit or push.

## Contents

- [Branch Intent Gate](#branch-intent-gate)
- [Push Default](#push-default)
- [Upstream Check](#upstream-check)
- [Freshness Guard](#freshness-guard)
- [Push Rules](#push-rules)
- [Branch Snapshot And Cleanup](#branch-snapshot-and-cleanup)

## Branch Intent Gate

Before committing in modes that permit commits, detect the current branch and the repo's default branch:

```bash
current_branch=$(git branch --show-current)
default_branch=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null | sed 's|^origin/||')
if [ -z "$default_branch" ]; then
  default_branch=$(git remote show origin 2>/dev/null | awk '/HEAD branch/ {print $NF; exit}')
fi
if [ -z "$default_branch" ]; then
  default_branch=main
fi
```

If `current_branch` is empty, the repo is in detached HEAD. Stop before committing unless the user explicitly provides a branch target.

Resolve branch intent from explicit user language first:

- If the user said to commit or push to `main`, `master`, or the default branch, target the default branch.
- If the user said to keep the work on the current branch, open a PR, or push the branch, target the current branch.
- If the user said not to push, keep the run commit-only or stop after verification as requested.
- If the user says `continue` at the branch-target prompt, choose option `1`.

If `current_branch` is not the default branch and the mode can commit, load [`finish-tree.md`](finish-tree.md). Its finish question replaces the menu below, and its option `1` lands the tree and cleans it up. Use the menu below only on the default branch, or when the user asks for a target that the finish question does not cover.

If branch intent is not explicit, ask one concise branch-target question after scope and verification are known but before `git commit`. Always use this numbered list, with option `1` first:

1. Cap, merge/land on the default branch, and push. Also triggered by `continue`.
2. Cap and keep the work on the current branch, then push that branch.
3. Cap on a new feature branch from the default branch, then push that branch.
4. Commit only; do not push yet.
5. Verify only; do not commit or push.

Apply option `1` by branch state:

- On the default branch: commit and push the default branch.
- On a non-default branch: merge an already-committed branch into the default branch, or port only the exact intended uncommitted diff onto the default branch, then re-run required staged-diff/freshness checks before committing or pushing.
- On protected or release branches other than the default branch: ask before committing or pushing even if option `1` was selected.

Do not create branches, switch branches, merge, rebase, pull, or port diffs across branches without an explicit branch-target decision. Option `1` of the finish question is that decision for the session's own tree.

When moving a scoped diff from one branch to another, preserve exact staging boundaries. If unrelated dirty files, generated artifacts, lockfile churn, or branch divergence makes the move unsafe, stop and report the options instead of guessing.

## Push Default

After branch intent is resolved, a normal `cap` run pushes the resulting commit(s) to the chosen branch target. Shared branches such as `main`, `master`, `production`, or `release` are allowed only after the branch-intent gate and freshness checks pass.

Stop before pushing only when:

- the user explicitly asks for `cap dry-run`
- the user says not to push
- the user asks for local-only packaging
- branch intent is unresolved
- freshness/divergence/branch-protection checks fail

## Upstream Check

Check whether the branch has an upstream:

```bash
git rev-parse --abbrev-ref --symbolic-full-name @{u}
```

## Freshness Guard

Before pushing to a shared branch, fetch remote refs first:

```bash
git fetch --prune
git status --short --branch
```

If the branch has diverged or is behind its upstream, stop and report the divergence instead of attempting to push. In a finish-tree option `1` run, the land step's ancestor check against the default branch replaces this guard; the session's own branch may diverge from its upstream after the sync.

Do not rebase, merge, or pull automatically during cap unless the user explicitly asked for that. Option `1` of the finish question counts as that request for the session's own tree; follow the finish-tree sync rules.

## Push Rules

- If the chosen target is the current branch and upstream exists, push normally.
- If the chosen target is the current branch with no upstream, or a new branch, and `origin` exists, use `git push -u origin HEAD`.
- If the chosen target is the default branch from a non-default branch, move only the exact intended diff after explicit confirmation, then re-run the relevant staged-diff and freshness checks before pushing. Finish-tree option `1` instead lands the whole tree branch with its land step.
- If no suitable remote exists, stop and report that instead of guessing.
- Never force-push.
- If push is rejected because of non-fast-forward or branch protection, report the exact reason and stop. In finish-tree option `1`, a non-fast-forward rejection returns to its sync step instead, up to 3 rounds.

## Branch Snapshot And Cleanup

Branch snapshot is not part of the default fast path. Run it for `cap release`, when the user asks about branch hygiene, or when branch state is relevant to the handoff.

```bash
git for-each-ref --sort=-committerdate refs/heads/ \
  --format='%(refname:short)|%(committerdate:relative)|%(subject)'
```

Summarize each branch in one line with:

- branch name
- how recently it changed
- latest commit subject

Flag branches untouched for 2 or more weeks as stale.

Branch cleanup is opt-in. Run it only when the user says `cleanup` in the cap request or explicitly asks for branch/worktree hygiene.

Always clean up temporary worktrees created by the cap run before the final response. Use `git worktree remove <path>` for known temporary worktrees created by this run, then `git worktree prune` to drop stale administrative records. Do not remove pre-existing user worktrees unless the user explicitly named them, they are missing on disk and `git worktree prune` can safely clear the stale record, or the finish-tree flow removes the session's own landed tree.

When the user asks for cleanup, collect candidates before deletion and report what was removed in the final response:

```bash
git fetch --prune
git branch --merged "origin/$default_branch"
git branch --no-merged "origin/$default_branch"
git branch -r --merged "origin/$default_branch"
```

Compare mergedness against `origin/$default_branch`, not the local default branch, whenever the local default branch is stale, behind, dirty, missing, or not currently checked out.

Cleanup rules:

- Never delete the current branch, the default branch, protected/release branches, or unmerged branches without an explicit branch-by-branch confirmation.
- If fresh ancestry evidence proves a local branch merged but non-force deletion still refuses because local `HEAD` is stale, keep the branch and report the refusal. Do not rewrite its upstream metadata or escalate to force deletion merely to make cleanup pass.
- If the user said `cleanup`, remote feature branches tied to this cap run or explicitly named by the user should be deleted after fresh remote evidence proves they are merged into `origin/$default_branch`. Use `git push origin --delete <branch>` only for non-current, non-default, non-protected remote branches with matching fresh evidence.
- Do not delete arbitrary old remote branches just because they are merged. Report them as candidates unless they were created/pushed by this cap run or explicitly named by the user.
- Use non-force deletion for local branches. If Git refuses despite fresh ancestry evidence, report that refusal instead of altering tracking metadata or escalating to force deletion.
- After cleanup, run a fresh branch snapshot and report what changed.
