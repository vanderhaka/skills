# Preflight and Scope

Run read-only inspections in parallel when possible.

## Git State

```bash
git status --short --branch
git diff --stat
git diff --cached --stat
git diff --cached --name-only
git log --oneline -5
git rev-parse --abbrev-ref HEAD
git rev-parse --show-toplevel
```

If the directory is not a git repo, stop before commit/push and report that cap can only verify the project locally.

## Project Detection

Detect from the repo root unless a monorepo package root is clearly the right scope.

- `package.json` -> Node / JS / TS
- `pyproject.toml`, `requirements.txt` -> Python
- `Cargo.toml` -> Rust
- `go.mod` -> Go
- `Gemfile` -> Ruby

For Node repos, detect package manager from the lockfile or `packageManager` field:

- `pnpm-lock.yaml` -> `pnpm`
- `yarn.lock` -> `yarn`
- `bun.lockb` or `bun.lock` -> `bun`
- otherwise use `npm`

In monorepos, run checks from the narrowest package root that contains the changed files unless the repo clearly requires root-level verification.

## Scope Decision

After inspection:

- Record pre-existing staged paths and hunks before any mutation. Treat them as user-owned unless the current request explicitly includes them.
- Reject secret-bearing paths before inspecting staged content. Never print `.env*`, credentials, keys, or token values while resolving scope.
- Decide the exact candidate files and hunks for staging.
- Classify each candidate file as whole-file safe or mixed-hunk.
- Use exact paths only when every changed hunk in that file belongs to the intended work.
- For mixed files, require contextual partial staging as defined in the commit reference; never let the filename alone define scope.
- Do not use `git add -A`.
- If the worktree or index is already dirty, leave unrelated changes and staged state alone.
- If `cap only` is active, include only the session/requested file set.
- In `cap only`, do not repair or stage outside that allowed set; report any blocking baseline failure instead.
- If no relevant changes remain after filtering, stop and say so.

## Release Sensitivity

Classify the candidate before mutation:

- `low`: no deployment-sensitive surface; plain, `only`, or `cleanup` uses one association-aware post-push status check when available.
- `elevated`: deployment config, production env handling, public runtime behavior, auth redirects, payments, webhooks, cron, migrations, or an equivalent release-sensitive surface.

For elevated work in plain, `only`, or `cleanup`, plan an observation-only full watch after push. Do not silently turn the mode into recovery-authorized `release`.

## Dry Run

In dry-run mode, stop after the proposed file/hunk scope, staging strategy, checks, release-sensitivity route, env warnings, and draft commit message. Do not mutate git, remotes, continuity files, memory files, or generated repair output.
