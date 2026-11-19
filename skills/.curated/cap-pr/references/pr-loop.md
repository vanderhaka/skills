# Pull-Request Loop

Load this reference before the first GitHub mutation.

## Eligibility

Verify without printing credentials:

```bash
gh auth status
git remote get-url origin
git fetch --prune origin
```

Stop if the remote is not GitHub, the authenticated account lacks the required write permission, the head is the default branch, or no repository-supported merge method exists.

Follow repository instructions for PR title, body, labels, reviewers, merge method, and merge queue. If no merge method is established, infer it from enabled methods and recent merged PRs; prefer squash when several methods remain equally valid.

## Open And Read Back

Push the feature branch without force:

```bash
git push -u origin HEAD
```

Open a ready-for-review PR with a truthful title and body. Unless repository instructions define the body, use these sections and keep prose brief:

- **Summary**: the intent, plus the smallest visual that makes the change clear (pseudocode, call tree, file tree, Mermaid, or a diff sketch). Omit the visual for a trivial change.
- **Behavior preserved**: what must not change and how it was checked.
- **Evidence**: before and after for each claim. Prefer a screenshot for a visual change; otherwise show the test or command that failed before and passes after. List the checks run.
- **Merge danger**: `one-way` or `two-way` door (whether a revert fully undoes it, including data, migrations, and external side effects), then the blast radius (which users, consumers, or data the change can affect).

Do not claim deployment or production proof.

Immediately read back at least:

- PR number, URL, author, state, and draft state
- base and head branches
- head SHA
- changed files and diff scope
- mergeability and merge-state status
- required checks and review decision

Stop if read-back differs from the intended repository, author, base, head, SHA, or diff.

## Diagnose Red State

Inspect failed check logs, annotations, automated findings, review requests, and the relevant local code. Classify each red item:

| Class | Action |
| --- | --- |
| PR-caused, local, deterministic | Repair, prove locally, commit, push, and re-check |
| Flaky or infrastructure | Re-run once when safe; if it repeats, stop with evidence |
| Pre-existing or unrelated | Do not edit; stop and identify the blocking baseline |
| Ambiguous review intent | Stop and explain the decision in plain English |
| External permission, service, quota, or secret | Stop; do not fabricate or mutate settings |
| Protection, test, or CI inconvenience | Preserve the gate; never silence or weaken it |

Repairs must preserve the original PR intention. A repair that changes product meaning or expands the PR into unrelated cleanup is not attributable.

Use no more than three repair commits in one run. If the same failure signature appears twice, stop blind retries, consult current official documentation or maintainer evidence, compare plausible fixes, then attempt at most one evidence-backed repair. Stop if it repeats.

## Recheck Conflicts

After every pushed repair and immediately before auto-merge:

```bash
git fetch --prune origin
cap_pr_home="${CODEX_HOME:-$HOME/.codex}/skills/cap-pr"
python3 "$cap_pr_home/scripts/conflict_probe.py" \
  --base "origin/<base-branch>" \
  --head HEAD
```

Also read back GitHub's mergeability, merge-state status, head SHA, checks, and review decision. A local clean merge does not override GitHub state, and GitHub mergeability does not clear a local intent conflict.

When branch rules require the head to be current, prefer the repository's merge queue. If no queue exists, update the branch by merging the current base into the PR branch only after the same intent and conflict gates pass. Never rebase or force-push.

## Two-Key Merge Gate

Key A — GitHub:

- PR is open and not draft
- current head SHA is known
- required checks and deployments pass
- required reviews approve and no blocking requested changes remain
- rulesets, branch protection, and merge queue requirements are satisfied
- GitHub reports no merge conflict

Key B — Cap PR:

- exact scope and PR intent remain unchanged
- no unrelated repair or unexplained diff expansion exists
- every worktree is classified and no ambiguous intent conflict remains
- local proof covers every repair
- repair limits and all hard stops remain clear

Only with both keys green, enable native auto-merge with a head-SHA guard:

```bash
gh pr merge <number> --auto --match-head-commit <head-sha> <repo-supported-method>
```

For a required merge queue, omit the method when GitHub does not require one and let the queue own final integration checks. Never use `--admin`.

If all requirements already pass and GitHub merges immediately, that satisfies the requested auto-merge path. If auto-merge is unavailable or disabled, stop; do not change repository settings.

## Terminal Read-Back

Watch current PR state until one occurs:

- `MERGED`: capture the merge SHA, base, exact head branch, and final head SHA, then continue to post-merge cleanup.
- `CLOSED`: stop and report who or what closed it when available.
- checks, review, merge queue, conflict, or head SHA becomes red: return to diagnosis within the repair bounds.
- external blocker or hard stop: leave the PR open and report the blocker.

Do not report success merely because auto-merge was enabled or checks were green once.
