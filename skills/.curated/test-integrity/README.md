# test-integrity

Stops an AI agent from writing tests that just suit its own code.

## What it does

When Claude builds, changes or fixes a feature, separate agents do separate jobs:

1. **Rules.** One agent writes plain-English rules the feature must follow. A second hunts for rules the first missed.
2. **Tests.** Another agent writes tests for those rules before any code exists. Then the rules and tests are locked.
3. **Build.** Another agent builds the feature. A hook stops it touching the tests or rules.
4. **Review.** A cold reviewer plants bugs on purpose to prove the tests catch them.

You get one plain-English verdict: READY, READY WITH GAPS, or NOT READY.

**Checking code that already exists (audit mode).** Ask it to review or audit existing code. The rules and tests are then written by agents who can't see that code: a hook blocks reading or searching it, its copies and build output. Test writers get only the code's names and types, and try their tests against stand-ins that throw. The tests are locked, run once against the real code, and a judge gives every failure a verdict: bug, rule wrong or test wrong. See `references/audit-mode.md`.

It decides the risk itself. It skips cosmetic changes, runs a light version for normal work, and runs the full version for money, client data, logins, automated emails and deleting data. It only stops to ask about decisions where a wrong guess could really hurt.

## What it adds to a repo

The first time it runs in a repo, it opens a separate "Add test-integrity" PR with:

- `.test-integrity/`: the tool (`ti.mjs`) and its config
- `.claude/agents/ti-*.md`: the five agents
- `.claude/settings.json`: the hook that keeps each agent to its job
- `.github/workflows/test-integrity.yml` and `test-integrity-tests.yml`: two checks, one for history and tampering, and one that runs the locked tests on a fresh install with hidden must-fail tests. After the install PR merges, the skill runs `ti protect` to make both required on the main branch, so a red check blocks the merge.
- `tests/RULES.md`: where the rules live

## Requirements

- Claude Code. The lock relies on its agents and hooks. In Codex, the CI checks still apply but the local lock doesn't.
- Node 22, git and GitHub Actions. Vitest, Jest, or Node's built-in runner (`node --test`) for the tests.
- `gh` access to this repo to download the tool, unless the skill is installed locally.

## Files

- `SKILL.md`: instructions for the agent
- `scripts/ti.mjs`: the tool, one file with no dependencies
- `references/audit-mode.md`: how audit mode works and what it can't stop

## How it was tested

It was tested on a real Next.js and Supabase app:

- A real feature run: 75 rules and 131 tests.
- A real audit of existing code: 39 rules and 227 tests written blind. All 227 reached the code (they failed against the stand-ins), and 37 of 39 planted bugs were caught.
- Blind reviewers passed the honest build and rejected a faked one.
- Red-team agents tried to cheat. Every bypass they found is now a regression case: 221 hook cases, 122 audit hook cases and 45 git-history scenarios.
- More than 700 real agent commands were replayed. On honest work there was 1 false alarm, kept on purpose: unpacking a copy of the repo, which can't be checked before it runs.
- Several rounds of Codex review.
