# TDD Plan Grill

## What This Skill Does

`tdd-plan-grill` stress-tests a test-first plan before implementation. It makes sure the plan is clear, scoped, testable, and ready for the current implementation flow.

## Use It When

- A `plans/{slug}-tdd/plan.md` or `plans/{slug}/plan.md` exists.
- You want to harden a test-first plan before coding.
- The test strategy, dependencies, or acceptance criteria may be weak.
- You need focused questions and plan edits before implementation.

## How It Works

The skill reviews the plan for completeness, ambiguity, feasibility, independently completable slices, dependency conflicts, and proof quality. It updates the canonical `plan.md` directly and asks only material questions. A separate `grill-review.md` is optional for an explicit audit trail.

## What You Get

- TDD plan critique.
- Missing decision list.
- Better acceptance criteria.
- Proof matched to the work type, without manufactured RED.
- Updated plan ready for `safe-feature-slice` or `feature-orchestrator`.

## Not For

Inside a running `feature-orchestrator` flow, prefer its dedicated plan-grill stage (`references/stages/plan-grill.md`); this skill can still review a `plans/{slug}/plan.md` graph standalone. Use `safe-feature-slice` in `plan-only` mode when no plan exists yet.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/tdd-plan-grill
```

Restart Codex after installing new skills.
