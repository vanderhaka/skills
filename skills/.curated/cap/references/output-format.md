# Output Format

Use this structure for completed or stopped cap runs.

```text
## Cap Summary

### Scope
- Mode: fast | standard | verify | dry-run | only | watch | release | cleanup
- Files to commit: ...
- Staging: whole-file safe | contextual partial patch | blocked
- Pre-existing staged state: none | included by request | blocked (unrelated)
- Excluded unrelated changes: ...
- Verification repairs: <list or "none">
- Release sensitivity: low | elevated: <reason>

### Fast Mode
- Active: yes | no
- Focused checks run: ...
- Full-suite checks omitted: <list or "none">

### Checks
- Lint: PASS | FAIL | SKIPPED
- Types: PASS | FAIL | SKIPPED
- Tests: PASS | FAIL | SKIPPED
- Build: PASS | FAIL | SKIPPED
- UI/Browser: PASS | FAIL | SKIPPED
- Structural/Fallow: PASS | WARN | FAIL | SKIPPED

### Env Vars
- Synced | <n> local-only | <n> Vercel-only | Skipped (no Vercel)

### Commit
<sha> <type>(<scope>): <subject>

### Continuity
- Updated files: <list or "none">

### Branch Intent
- Current branch: <branch or detached>
- Default branch: <branch or unknown>
- Decision: default branch | current branch | new branch | PR/merge later | blocked
- Cleanup: skipped | snapshot only | candidates reported | completed

### Finish Tree
- Tree: <branch> at <path> (linked | host | branch) | not applicable (default branch)
- Intent: <one-line summary>
- Decision: done (landed) | not done (branch pushed) | PR | commit only | blocked
- Sync: up to date | rebased | merged | <n> conflicts resolved: <paths>
- Pre-existing failures (not repaired): <list or "none">
- Cleanup: removed <worktree, local branch, remote branch, intent log> | kept: <reason>
- Main checkout: fast-forwarded | behind: <reason>

### Push
Pushed to <remote>/<branch> | Skipped | Blocked: <reason>

### Open Branches
- <branch> | <last activity> | <last commit>

### Deployment
Ready | Checked only | Recovering after failure | Error (blocked) | Canceled (blocked) | Building | Skipped
- Association: <commit/branch and deployment url/id, or "unproven">
- Authority: observation only | bounded recovery authorized | not applicable
- Live behavior proof: <evidence or "not requested/not proven">

### Final Workspace
Clean | Dirty: <brief explanation>

### Behavior Preservation
- Previous intended behaviors preserved: ...
- Intentional behavior changes: ...
- Confidence: <0-100>

### Evidence
- Commands: <key commands run>
- Deployment: <url/id and final status, or "not applicable">
```

If the flow stops early, say exactly why:

- no relevant changes
- dry-run complete
- verify complete
- ambiguous staging scope
- unrelated pre-existing staged content
- deployment association unproven
- explicit no-push / local-only request
- verification failure after repair attempts
- freshness/divergence block
- sync conflict needs a decision
- push rejection
- deployment recovery blocker

Keep the transcript concise. It should be enough for handoff/debugging, not a full terminal log.
