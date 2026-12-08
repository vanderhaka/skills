# Finish Tree

Use this reference when a mutation-capable cap run starts on a non-default branch. It replaces the branch-target menu for that case. On the default branch, skip it.

The finish flow lands only the session's own tree. Never land, sync, rebase, clean, or delete any other worktree or branch.

## Contents

- [Detect The Tree](#detect-the-tree)
- [Gather Intent](#gather-intent)
- [Finish Question](#finish-question)
- [Commit](#commit)
- [Sync With Default](#sync-with-default)
- [Verify And Repair](#verify-and-repair)
- [Land](#land)
- [Clean Up](#clean-up)

## Detect The Tree

Use `current_branch` and `default_branch` from the branch intent gate, then:

```bash
toplevel=$(git rev-parse --show-toplevel)
git_dir=$(cd "$(git rev-parse --git-dir)" && pwd -P)
common_dir=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)
main_checkout=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
safe_branch=$(printf '%s' "$current_branch" | sed 's|/|__|g; s|[^A-Za-z0-9._-]|-|g')
intent_log=$(git rev-parse --path-format=absolute --git-path "claude-intent/$safe_branch.md")
```

Shell variables do not persist between tool calls. Record these values and pass them as literal, quoted paths in later commands.

Confirm the default branch before any mutation:

- `git remote get-url origin` must succeed. Without `origin`, offer only option `4` of the finish question.
- `git fetch --prune origin`, then `git rev-parse --verify -q "refs/remotes/origin/$default_branch"` must succeed.
- `default_branch` must come from `origin/HEAD` or `git remote show origin`, not from the `main` fallback. If it came from the fallback, ask for the default branch.

Classify the tree:

- `linked`: `git_dir` differs from `common_dir`. The session works in a linked worktree.
- `host`: a `linked` tree that the host made, such as a desktop-app session worktree or one entered through a host worktree tool. Treat it as `host` when the host exposes a sync or worktree tool for the session.
- `branch`: `git_dir` equals `common_dir`. The session works on a feature branch in the main checkout.

Stop and ask before any mutation when:

- HEAD is detached.
- `current_branch` is `main`, `master`, `develop`, `production`, `staging`, or `release/*`.
- `git status` reports a rebase, merge, or cherry-pick in progress. Offer to continue it or abort it.

## Gather Intent

Build the tree's intent from these sources, in order:

1. The intent log at `$intent_log`, when it exists. A `UserPromptSubmit` hook writes each user prompt for this branch there, and `rst` adds `restated intent` entries. Read all of it. Start from the latest `restated intent` entry, then apply the prompts that came after it.
2. The current session conversation.
3. `git log --format='%h %s%n%b' "origin/$default_branch..HEAD"`, `git diff --stat "origin/$default_branch...HEAD"`, and the uncommitted diff.

Write a 3–5 line intent summary: the goal, what changed, and what must stay true. Say when the sources are thin or disagree.

The intent log can hold pasted secrets. Summarize it; never quote raw entries in output, commits, or files. Never stage or commit the log.

## Finish Question

Skip the question when the request already names the outcome:

- `cap 1`, "land it", "merge to main", or "done" select option `1`.
- "push the branch" or "not done" select option `2`.
- "PR" selects option `3`.
- "local-only" or "do not push" select option `4`.

If the tree has 0 commits ahead of `origin/<default>` and no uncommitted changes, nothing can land. Do not ask the finish question. Ask only whether to remove the empty tree.

Otherwise ask once, after the fetch, preflight, and intent summary, and before any commit:

```text
Tree: <branch> at <toplevel> (<linked | host | branch>)
Ahead of origin/<default>: <n> commits, <uncommitted summary or "no uncommitted changes">
Intent: <summary>

Is this task done?
1. Done: land on <default>, push, and remove this branch and worktree. Also `continue` or `yes`.
2. Not yet: commit and push this branch only. Also `no`.
3. Done, but open a PR instead. Hands off to babysit.
4. Commit only; do not push.
```

Option `1` authorizes, for this tree only: commit, sync with the default branch, repair, push to the default branch, then delete this tree's local branch, its remote branch, its worktree, and its intent log. It authorizes nothing outside this tree. It does not add deployment-recovery authority.

Option `2` runs plain cap on the current branch. Do not sync or rebase. Option `4` stops after the commit.

## Commit

Run the focused pre-commit verification, then commit with the commit reference. In a finish run, treat uncommitted changes in this tree as task work when they match the intent.

The sync needs a clean tree. If a change does not match the intent, ask whether to commit it with the task or stop. Do not stash, autostash, or discard it.

## Sync With Default

```bash
git fetch --prune origin
git rev-list --count "HEAD..origin/$default_branch"
```

Skip the sync when the count is `0`. Otherwise, record the incoming commits before the sync starts:

```bash
git log --format='%h %s%n%b' "HEAD..origin/$default_branch"
```

Then sync:

- `host` tree with a host sync tool, such as `sync_with_base_branch`: use that tool instead of git merge or pull. Resolve the conflicts it reports, then commit.
- Other trees: run `git rebase "origin/$default_branch"`. If conflicts come back in more than one commit, or a resolution is not clear, run `git rebase --abort`. Then run `git merge --no-edit "origin/$default_branch"` and resolve the conflicts once.

The rebase rewrites only this tree's branch, which cleanup deletes. Never force-push the branch.

Resolve each conflict with both intents:

- Take the incoming intent from the recorded commits that touch the conflicted paths.
- Keep the incoming default-branch change and apply this tree's change on top of it.
- Never drop an incoming change to make this tree's change apply. Never take one side of a file as a whole unless the other side is fully superseded. State the reason in the commit.
- Regenerate lockfiles with the package manager. Never hand-merge them.
- Stop and ask when two migrations clash, or when the two intents need incompatible behavior. Name both commits.

Before any stop during a sync, run `git rebase --abort` or `git merge --abort`. Never leave the tree mid-rebase or mid-merge.

## Verify And Repair

After every sync that brought in commits, verify again. Run verification on the full tree diff, `git diff "origin/$default_branch...HEAD"`, not only the last commit. Use the standard-cap check selection. Also run the typecheck and the build when the sync brought in commits that touch files this tree changed.

Repair every failure that this tree causes, also when the repair is in a file outside the tree diff. This overrides the plain-cap repair limits in the verification reference for this run. Stop and ask when one failure survives 3 repair attempts, or when a repair needs a product decision.

A failure belongs to this tree when it is in a file from `git diff --name-only "origin/$default_branch...HEAD"`, or when such a change causes it. When this is not clear, run the same command on a temporary detached worktree of `origin/$default_branch`, then remove that worktree. A failure that also occurs on that baseline is pre-existing. Report it, do not repair it, and do not let it block the landing. If the baseline cannot run, treat the failure as this tree's when a changed file appears in the error output. Otherwise ask.

## Land

```bash
git fetch origin
git merge-base --is-ancestor "origin/$default_branch" HEAD
git push origin "HEAD:$default_branch"
```

If the ancestor check fails, or the push is rejected because the default branch moved, return to the sync step. That loop runs the verification again. Stop and report after 3 rounds. Never force-push.

After the push, fast-forward the main checkout only when it is on the default branch and clean:

```bash
[ "$(git -C "$main_checkout" branch --show-current)" = "$default_branch" ] \
  && [ -z "$(git -C "$main_checkout" status --porcelain)" ] \
  && git -C "$main_checkout" merge --ff-only "origin/$default_branch"
```

If the main checkout is dirty or on another branch, leave it and report that it is behind. Then run the plain-cap deployment status check from the deploy reference.

## Clean Up

Run every cleanup command from `$main_checkout`, never from the tree under removal. Fetch first, then confirm all conditions:

- `<branch>` is not `$default_branch`, not the `origin/HEAD` target, and not `main`, `master`, `develop`, `production`, `staging`, or `release/*`.
- `git merge-base --is-ancestor <branch> "origin/$default_branch"` passes.
- `git -C "$toplevel" status --porcelain` is empty.
- `git -C "$toplevel" status --porcelain --ignored` shows no ignored files except regenerable output, such as `node_modules`, `.next`, `dist`, `build`, caches, and coverage. Ignored files such as `.env*`, local databases, or notes are lost when git removes the worktree. Name them, never print their contents, and ask before removal.

If a condition fails, keep the tree and report the reason. Then clean up in this order:

1. Remote branch: when `git ls-remote --exit-code --heads origin <branch>` finds it, run `git cherry "origin/$default_branch" "origin/<branch>"`. If no line starts with `+`, run `git push origin --delete <branch>`. Otherwise keep the remote branch and report the commits that did not land.
2. Local branch:
   - `linked` and `host`: run `git -C "$toplevel" switch --detach`, then `git -C "$toplevel" branch -d <branch>`. The detached HEAD holds the landed commit, so `-d` passes when the main checkout is stale or dirty.
   - `branch`: run `git -C "$main_checkout" switch "$default_branch"`, then `git -C "$main_checkout" merge --ff-only "origin/$default_branch"`, then `git -C "$main_checkout" branch -d <branch>`. If the switch fails, stop and report. Keep the branch.
   - If git refuses `-d`, keep the branch and report the refusal. Never use `-D`.
3. Worktree, for `linked` and `host` only:
   - `host`: use the host's worktree exit or cleanup tool when one exists. Otherwise run `git -C "$main_checkout" worktree remove "$toplevel"`.
   - `linked`: run `git -C "$main_checkout" worktree remove "$toplevel"`. Never add `--force`. Git deletes the intent log with the worktree's git directory.
4. Intent log: for a `branch` tree, delete the log at the absolute `$intent_log` path. For other trees, confirm that it is gone.
5. Run `git worktree prune`. Confirm that the worktree, the local branch, and the remote branch no longer exist.

After a worktree removal, the session's working directory no longer exists. Say so in the final output, and give the main checkout path for further work.
