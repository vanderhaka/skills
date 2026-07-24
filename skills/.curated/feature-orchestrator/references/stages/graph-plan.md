# Feature Graph Plan

## Purpose

Convert the accepted outcome into independently completable delivery slices.

## Required Reads

- Relevant repository instructions, code, tests, contracts, and existing feature state.
- `references/graph-and-progress.md`.
- `decisions.md` only when it exists.

## Workflow

1. Create or update `plans/<feature-slug>/plan.md`; do not create competing plans for the same feature.
2. Record the outcome, previous behaviors, intentional changes, prohibited outcomes, material decisions, and out of scope.
3. Map every accepted requirement or issue to at least one slice.
4. Give each slice the seven-line outcome card:
   - Outcome
   - Must preserve
   - Must not
   - Depends on
   - Owns
   - Proof loop
   - Accepted when
5. Keep serial contract, fixture, implementation, correction, and proof steps inside the same slice when they share context or ownership.
6. Split only when each part can be independently accepted or a completed part unlocks parallel downstream work.
7. Record hard dependencies and shared-resource conflicts. Do not assign static waves.
8. Ensure the first ready conflict-free set is executable and every blocked slice names its blocker.

## Rules

- A file, test, fixture, review, report, or implementation phase is not automatically a slice.
- Migrations, package locks, git operations, deploys, generated files, provider state, and shared mutable test databases are conflicts unless explicitly isolated.
- Destructive or live work remains blocked until separately authorized.
- For failures, require root-cause evidence before fixes.
- For third-party behavior, require current authoritative documentation.
- Prefer the smallest graph that preserves every accepted outcome.
