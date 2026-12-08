# Batch

Read this when the user wants several PRs landed together: "babysit all", a list of PRs, or the branches from a parallel run. One babysitter runs the whole **train**, so the PRs merge one at a time instead of racing each other.

Why one at a time: most repos require a PR to be up to date with its base before it merges, so every merge leaves the other PRs behind. Catch up only the PR that merges next. Catching up the rest early is wasted work, because the next merge leaves them behind again, and every push costs a fresh CI run and bot review.

Everything in SKILL.md still applies per PR: the hard limits, 3 rounds each, the fix rules in step 3 and the merge in step 4.

## 1. Collect

1. Branches from the run that have no PR yet: open one for each, following SKILL.md step 1 inside that branch's worktree.
2. Run `batch`. With no `--pr` it reads every open PR you authored; pass `--pr N` once per PR when the user named a set.

Done when the `prs` list is exactly the set the user meant.

## 2. Run the train

Repeat until every PR is merged or has dropped out:

1. Run `batch`. Its `prs` come in merge order (fewest overlapping files first, then smallest) and `next` names the PR to move now.
2. Fix every `RED` PR as one of its rounds, in a babysit worktree (below). The PRs are independent, so fix several side by side where your harness has subagents, one writer per PR.
3. Move `next`:
   - `merge`: merge it (SKILL.md step 4).
   - `catch_up`: in its worktree, `git fetch origin` then `git merge origin/<base>`, and push. A catch-up with no conflicts is not a round but uses one of the PR's 3 catch-ups (SKILL.md step 3); one that needed conflicts resolved is a round. Then `watch --pr <n>` until it settles: `GREEN` merges, `RED` gets fixed as a round.
   - `null`: nothing can move yet. If any PR is `WAITING`, `watch --pr` the first one in order. Otherwise every PR left has dropped out; go to step 3.
4. A PR drops out of the train, with its reason, when it goes `NEEDS_HUMAN`, runs out of rounds or catch-ups, waits five `watch` runs in a row on one head, or hits a stop reason from SKILL.md step 3. The rest carry on.

Done when every PR in the list is `MERGED` or has dropped out with a named reason.

## Worktrees

A PR's own worktree may still have a session working in it, so make your changes in a babysit worktree per PR:

```bash
git fetch origin <head>
git worktree add --detach "${TMPDIR:-/tmp}/babysit-<repo>-<n>" origin/<head>
# fix or catch up, commit, then:
git push origin HEAD:<head>
```

The push fast-forwards the PR branch. Reuse the worktree for later rounds on that PR (`git pull --ff-only origin <head>` first), and remove it with `git worktree remove <path>` once the PR merges or drops out.

## 3. Report

Lead with the count: "12 of 15 merged, 3 need you". Then one line per PR: merged with its link, or dropped out and why, with the decision the user has to make. Add SKILL.md step 5's detail (rounds used, review comments and what you did) only for PRs that needed work.
