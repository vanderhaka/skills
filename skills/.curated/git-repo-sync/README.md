# Git Repo Sync

`git-repo-sync` safely moves committed Git work between two computers through
each repository's `origin` remote. It is intended for a shared development
root such as `~/Desktop/Development`.

It never includes uncommitted work. A dirty repository may still push commits
that are only local, but it will never pull, merge, rebase, stash, reset, or
checkout that worktree.

## Use It When

- You are about to switch computers and want the current computer's committed
  work published or the receiving computer fast-forwarded.
- You want a conservative scheduled sync on each computer.

## Machine Setup

Create this local, uncommitted file on each computer:

```text
$HOME/.config/codex/git-repo-sync.conf
```

Its contents use that computer's identity and development root:

```text
machine_id=A
repos_root=Desktop/Development
```

Use `B` on the other computer. The identity only labels logs and isolates the
local overlap lock; it does not change Git history.

Run the skill manually, or configure separate daily jobs for each computer.
Stagger jobs by at least a few minutes. A typical handoff is A at 03:00 and
05:00, then B at 04:00 and 06:00.

## Safety

The script fetches first, pushes local-only commits, and fast-forwards only a
clean currently checked-out branch. It never force-pushes or resolves a
divergent branch automatically. A divergence remains intact and is reported
for deliberate resolution.

An offline or sleeping computer cannot run a scheduled job, so manual use is
the reliable immediate handoff before changing computers.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/git-repo-sync
```

Restart Codex after installing new skills.
