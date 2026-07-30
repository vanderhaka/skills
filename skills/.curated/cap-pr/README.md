# Cap PR

`cap-pr` takes a completed change through a guarded pull-request workflow: it verifies scope, checks conflicts and competing worktree intent early, opens the PR, repairs attributable CI failures, enables native auto-merge, and cleans up its merged branch and linked worktree.

## Use It When

- The change should go through GitHub checks and review rules instead of a direct push.
- You want deterministic PR-caused failures repaired automatically.
- You want the PR merged automatically when every repository and safety gate passes.
- You use multiple worktrees and want conflicts explained in plain English when intent is genuinely ambiguous.

The skill is explicit-only because invocation authorizes commits, pushes, PR creation, bounded repair commits, auto-merge, and exact post-merge cleanup.

## Safety Boundaries

- It never force-pushes, bypasses branch protection, disables checks, or weakens tests.
- It does not mutate another worktree or resolve ambiguous competing intent automatically.
- It stops for unrelated failures, product decisions, permission problems, destructive work, or unexpected PR state.
- It preserves exact reproducible generated artifacts with hashes and a manifest, then removes only its clean linked worktree and merged PR branches after GitHub reads the PR back as `MERGED`.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/cap-pr
```

Restart Codex after installing the skill.
