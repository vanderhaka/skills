# Verification and Repair

Run code verification and env sync checks in parallel only when their outputs and generated files are isolated.

## Contents

- [Parallel Safety](#parallel-safety)
- [Fast Mode](#fast-mode)
- [Node / JS / TS](#node--js--ts)
- [Python](#python)
- [Other Ecosystems](#other-ecosystems)
- [Vercel Env Sync Check](#vercel-env-sync-check)
- [Failure Handling](#failure-handling)

## Parallel Safety

- Only parallelize checks when their outputs are isolated.
- Do not parallelize commands that write the same generated output, cache, build directory, test database, lockfile, or other shared state.
- For Next.js and similar frameworks, do not run `build` and typecheck in parallel when either command may touch shared generated types such as `.next/types`.
- For database-backed tests, serialize test commands unless each process has an isolated database.

## Fast Mode

Start from the changed files and identify the smallest command that proves the intended behavior or packaging contract.

- For Codex skill changes, prefer `python3 ~/.codex/skills/.system/skill-creator/scripts/quick_validate.py <skill-folder>` when available, plus the repo's skill validator or public-safety audit when publishing a skills repository.
- For docs-only changes, use configured markdown, link, formatting, or repository validators if they exist. If none exist, use staged-diff review plus public-safety or spell/link spot checks relevant to the change.
- For a tiny source-code change, run the most focused test, typecheck, lint, or smoke that covers the touched path.
- Use normal cap if no focused command gives meaningful coverage.
- Do not let fast mode hide a known red baseline. If the repo documents a required cap command for the changed surface, either run it or explicitly report why this request is a focused exception.
- If a repair expands the run beyond a tiny bounded change, exit fast mode, disclose the expanded scope, and follow plain cap before further mutation.

## Standard Cap

Plain `cap` and `cap only` use the smallest meaningful check for the changed surface. They do not automatically run every configured check.

- Use focused tests, a targeted lint/typecheck, format check, or a small smoke that directly covers the intended change.
- Run a full suite, build, broad structural analysis, environment audit, or browser/live proof only when the user asks, repository rules require it, the changed surface makes it necessary for the focused proof, or `cap release` is active.
- Reuse recent valid evidence only when the changed files and relevant runtime conditions have not changed since that evidence was collected; say when evidence is reused.
- If no focused check can meaningfully cover a risky behavior change, stop and recommend `cap release` rather than quietly substituting a broad, slow workflow.

## Node / JS / TS

Choose from these checks based on the changed surface and active mode. In plain cap, do not treat this list as an instruction to run every command.

- Lint: repo lint script if present, otherwise `eslint` if configured.
- Typecheck: repo typecheck script or `tsc --noEmit` if TypeScript is present.
- Format check: only if a formatter is configured.
- Tests: repo test script if it is real, or the established project runner.
- Build: repo build script if present.
- Structural analysis: run `fallow audit --no-cache` when the repo has adopted Fallow. For unadopted repos, use `npx fallow --no-cache`, `npx fallow dead-code --no-cache --format json`, `npx fallow dupes --no-cache --format json`, or `npx fallow health --no-cache --format json` only when dead code, duplication, complexity, dependency drift, circular imports, or boundary drift are relevant to the change.
- Do not apply `fallow fix` during cap unless the user explicitly asked for cleanup and the dry run has been reviewed.

## Python

- Lint: `ruff check .` or `flake8`.
- Typecheck: `mypy` when configured.
- Tests: `pytest`.
- Format check: `black --check .` when configured.

## Other Ecosystems

Use the standard lint, test, build, migration, or smoke commands when they are clearly configured in the repo. If the repo does not make commands clear, say so instead of inventing commands.

## Vercel Env Sync Check

Run this check only when the candidate touches environment/config files, deployment configuration, auth/recovery/callback URLs, or the user asks for `cap release` or an environment audit. Otherwise record it as not applicable; it is not a default pre-push delay.

If the `vercel` CLI is unavailable or no project is linked, record the required env check as skipped with that reason.

- Extract key names from `.env.local`, ignoring blank lines and comments.
- Never print `.env.local` values.
- Use a line-based parser that reports only key names or redacted presence flags.
- Run `vercel env ls` for the linked project.
- Compare both directions:
  - local-only keys: missing at deploy time
  - Vercel-only keys: stale or not pulled locally
- Report mismatches as warnings, not blockers.

For auth-capable web apps, sanity-check public URL and auth redirect envs:

- Identify URL-like keys such as `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `SITE_URL`, `APP_URL`, `AUTH_URL`, `NEXTAUTH_URL`, `SUPABASE_AUTH_EXTERNAL_*`, and callback or redirect URL vars.
- Never print secret values. It is acceptable to print non-secret public URL origins and redacted presence flags.
- Flag production URL values that are localhost, preview-only domains, missing `https://`, or contain leading/trailing whitespace/newlines.
- If Supabase auth is used, verify the app builds recovery and invite links through the intended public origin and callback route, not `window.location.origin` alone when that could inherit localhost or a preview URL.
- If the Management API token is not safely available, do not guess or mutate Supabase Auth settings. Report required dashboard checks instead: Auth Site URL should be the production domain, redirect allowlist should include the callback route, and recovery/invite templates should use `{{ .ConfirmationURL }}` unless the app intentionally verifies tokens itself.
- When a URL env value is changed, trigger or watch a fresh deployment before declaring release complete, because Vercel env changes are only picked up by new deployments.

## Failure Handling

When a required focused check fails, first decide whether it is safe to repair locally within the intended diff. Any repair expands the candidate scope and must be disclosed and rechecked against the active mode before mutation.

In `cap dry-run` and `cap verify`, do not apply repairs. Report the failures and the repair plan instead.

- Keep requested changes and verification-repair changes distinct in reasoning and staging.
- In plain, `fast`, and `cap only`, do not repair baseline failures outside the intended candidate set. Record them as separate follow-up work; do not turn a commit/push into an unrequested repair project.
- In `cap only`, never repair outside the named/session file set. In `fast`, leave fast mode before any repair that is not tiny and in scope.
- Target auto-fixers to exact candidate paths. Never run a repo-wide lint/format fixer over a dirty worktree unless the writes are isolated and the expanded scope is already approved.
- After every fixer, inspect the worktree diff and stop if it changed unexpected files or hunks.

Lint or format failures:

- Auto-fix when the tool supports it.
- Keep only safe, mechanical fixes.
- Re-run the check.
- Limit to 3 fix loops per category.

Typecheck or build failures:

- Fix when failures are caused by the current changes. Repair an unrelated baseline only in `cap release` or when the user explicitly asks for it.
- Safe examples include stale imports, drifted type signatures, broken test typings, or narrow config mismatches.
- If the repair touches files outside the intended scope, prefer a separate preparatory commit when that keeps history clearer.
- Re-run after each fix.
- Limit to 3 fix loops per category.

Test failures:

- Fix failures when they are local, deterministic, and caused by the current changes. Repair an unrelated baseline only in `cap release` or when the user explicitly asks for it.
- If failures look flaky, environment-specific, externally blocked, or risky to diagnose automatically, stop and report them instead of guessing.
- If required services, env vars, or fixtures are missing, say so explicitly.
- Limit to 3 fix loops per category.

Baseline failures outside the intended diff:

- In plain, `fast`, and `cap only`, report the failure and leave it untouched. Candidate-focused verification may still support the requested commit.
- In `cap release`, treat green verification as the preferred outcome. Repair a small, reviewable baseline only when it is unlikely to hide a product decision.
- Keep a release-time baseline repair in a separate commit when that makes history clearer.

Hard stop:

- Stop before committing if required candidate-focused verification still fails after bounded repair attempts, unless the user explicitly authorizes a best-effort commit.
