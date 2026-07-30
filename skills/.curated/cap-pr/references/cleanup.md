# Post-Merge Cleanup

Load this reference only after the exact pull request has been read back from GitHub as `MERGED`.

## Cleanup Gate

Capture the intended base branch, exact head branch, and the final guarded PR head SHA. Then run:

```bash
cap_pr_home="${CODEX_HOME:-$HOME/.codex}/skills/cap-pr"
python3 "$cap_pr_home/scripts/cleanup_after_merge.py" \
  --pr "<number-or-url>" \
  --base "<base-branch>" \
  --head-branch "<head-branch>" \
  --head-sha "<final-pr-head-sha>" \
  --preserve-generated "<exact-untracked-generated-file>"
```

Repeat `--preserve-generated` for every exact artifact. Omit it when the worktree is already clean.

The helper independently reads the PR and other open PRs through GitHub before mutation. It stops without cleanup unless the PR is exactly `MERGED`, the base, head, and SHA match, no open PR still uses the head, and the current worktree is attached to that exact head.

If the only dirt is reproducible generated output already classified during scope review, pass every exact file. The helper refuses tracked changes, symlinks, secret-like paths, partial dirty-path lists, and paths outside the worktree. It copies each artifact to `$CODEX_HOME/artifacts/cap-pr/`, verifies its SHA-256 digest, writes a manifest, and only then removes the source copy so normal clean-worktree cleanup can continue. Unknown or user-authored dirt remains a hard stop.

## Exact Cleanup Scope

For a linked worktree, the helper:

1. Preserves any exact classified generated artifacts outside the worktree with hashes and a manifest.
2. Removes only the current linked worktree with `git worktree remove` and never uses `--force`.
3. Deletes only the exact local merged PR branch after proving no worktree still has it checked out.
4. Deletes `origin/<head>` only when it still points to the merged PR head SHA.
5. Reads back the worktree registry and local and remote refs.

It does not run a broad prune or sweep. Unrelated worktrees and branches stay registered and untouched.

The primary checkout is never removed. If it is running the PR branch and the base is not checked out elsewhere, the helper switches it back to the base before deleting the exact PR branch. If another worktree owns the base, it retains the primary checkout and its local PR branch, deletes the verified remote PR branch, and reports the retained local state.

## Failure Semantics

A cleanup refusal does not change the already merged PR state. Report `merged; cleanup blocked` and include the exact retained path or branch plus the plain-English reason. Never force-remove a dirty, locked, missing, mismatched, primary, or unrelated worktree. When artifacts were preserved, report the bundle and manifest paths.
