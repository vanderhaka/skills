---
name: git-repo-sync
description: Safely sync committed Git work between two computers through their shared remotes. Use when manually making a development machine current or when scheduling a machine-specific repository sync that must leave uncommitted work untouched.
---

# Git Repo Sync

Use this explicit skill to synchronize committed work in repositories below one
development root. The remote is the handoff point; local uncommitted work is
never part of the sync.

## Setup

1. Install this skill on each computer.
2. On each computer, create a local file at
   `$HOME/.config/codex/git-repo-sync.conf`:

   ```text
   machine_id=A
   repos_root=Desktop/Development
   ```

   Use `machine_id=B` on the second computer. This file is machine-local and
   must not be committed.
3. Create separate scheduled jobs for each computer. Stagger their start times
   (for example, A at 03:00 and 05:00; B at 04:00 and 06:00) and pass the same
   `--machine` and `--root` values shown in its local config.

## Run

For a manual run, the script reads that local config automatically:

```bash
bash "$HOME/.codex/skills/git-repo-sync/scripts/git-repo-sync.sh"
```

Use the installed skill path above. If this skill is being run from its source
checkout before installation, run its `scripts/git-repo-sync.sh` from that
checkout instead. Scheduled jobs should pass `--machine` and `--root`
explicitly so their identity and scope are visible in the automation itself.

## Safety contract

- Fetch remote state before deciding what to do.
- Push committed local-only work. A dirty worktree does not block this safe
  remote-only action.
- Attempt to fast-forward the currently checked-out branch even when it has
  uncommitted work. Git must accept the fast-forward without overwriting local
  work; otherwise leave the branch and worktree unchanged and report the
  blocker.
- Never commit, stash, reset, checkout, force-push, merge non-fast-forward, or
  rebase.
- Do not resolve divergence. Report it as attention required; no commits are
  lost or overwritten.
- Sync the current branch in every discovered repository. Also push committed
  local-only work from inactive branches that already exist on `origin`; never
  recreate a remote branch that was deleted elsewhere.
- Treat repositories without `origin`, detached `HEAD`s, failed or timed-out
  fetches, and stale locks as explicit warnings. Fetches disable interactive
  Git credential prompts and time out after 45 seconds by default; set
  `GIT_REPO_SYNC_FETCH_TIMEOUT_SECONDS` to a positive integer to adjust it.

## Output

Report the machine identifier, one result per repository branch, and a compact
summary. Do not print uncommitted file names or remote URLs. State whether the
run needs attention and give the repository/branch for every warning.

## Verify changes to this skill

Run the script test after changing its behavior:

```bash
bash scripts/test-git-repo-sync.sh
```

Then run the skills-repository validators from the repository root.
