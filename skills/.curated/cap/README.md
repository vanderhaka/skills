# Cap

## What This Skill Does

`cap` verifies intended work, repairs safe verification failures when possible, commits only the right files or hunks, and pushes safely. It is the "finish this properly" workflow.

The skill now routes the run through the smallest mode that honestly proves the work. Ordinary `cap` is a quick, safe completion path; release proof is an explicit follow-up, not an automatic wait.

## Use It When

- You want current work checked, committed, and pushed.
- You want a clean commit without sweeping unrelated dirty files into it.
- You want verification failures fixed when the repair is safe and deterministic.
- You finished a task in a worktree or feature branch and want it landed and cleaned up.
- You say `cap`, `cap cleanup`, `cap fast`, `fast cap`, `cap dry-run`, `cap verify`, `cap only`, `cap watch`, or `cap release`.

## How It Works

The skill inspects git state, protects pre-existing staged work, identifies the intended file/hunk set, chooses repo-appropriate checks, runs verification, fixes safe failures, stages exact content, reviews staged and unstaged diffs for secrets and scope drift, commits with a Conventional Commit message, then pushes when safe.

Fast mode keeps checks focused for tiny changes. Plain `cap` uses focused proof, commits and pushes safely, then reports one current deployment status when available. Dry-run mode stops before mutating git or remote state. `cap release` adds full verification, deployment watching, and bounded automatic deployment recovery.

## Everyday Calls

- `cap fast`: tiny docs, skills, copy, metadata, or focused one-file changes.
- `cap`: normal 1–3 minute completion path — focused proof, exact commit, push, and one linked-deployment status check. It does not wait for a build or automatically run a full suite, build, environment audit, or browser proof.
- `cap` on a worktree or feature branch: asks once whether the task is done. Done lands the tree on the default branch: it syncs, resolves conflicts with both sides' intent, repairs failures the tree caused, pushes, and removes the tree's branch and worktree. Not done pushes the branch only. Other worktrees stay untouched.
- `cap cleanup`: normal cap plus safe cleanup of cap-created worktrees and merged local/remote feature branches tied to the run or explicitly named by you.

## Specialist Calls

- `cap release`: full verify/commit/push/deployment-watch/recovery path, including broader checks and live proof when relevant.
- `cap dry-run`: no-mutation rehearsal of what cap would do.
- `cap verify`: checks only.
- `cap watch`: observation-only deployment follow-through after a push.
- `cap only`: restrict the commit to the explicit/session file set, then push normally unless you also say local-only or do not push.

## Intent Log (Optional)

The finish flow reads an optional per-branch intent log at `$(git rev-parse --git-path claude-intent/<branch>.md)`. A Claude Code `UserPromptSubmit` hook can append each prompt there. The log lives in git's private directory, is never committed, and git deletes it with a linked worktree. Without the log, cap uses the session and the branch's commits.

## What You Get

- Verification summary.
- Exact files staged and committed.
- Commit message.
- Push result or clear blocker.
- Any skipped checks and residual risk.
- Behavior-preservation confidence when code or behavior changed.

## Not For

Do not use this when you only want a review. Use `code-review` (including its `one` mode), or `launch-critical-sweep` first if the work is not ready to ship.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/cap
```

Restart Codex after installing new skills.
