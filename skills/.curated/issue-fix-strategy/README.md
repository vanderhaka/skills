# Issue Fix Strategy

## What This Skill Does

`issue-fix-strategy` turns a messy pile of issues into a blunt, plain-English fix strategy. It is chat-first and does not create plan files or edit code. A large or audit-sourced triage is also recorded verbatim under `reports/issue-fix-strategy/` so the IDs, crosswalk, and regression contracts survive the session.

## Use It When

- You have review findings, UI/UX/E2E audit reports, UX complaints, screenshots, logs, failing tests, or tool output.
- You want to know what each issue is and why it matters.
- You want priorities and a fix order before implementation.
- You want the agent to make the obvious calls and ask only material clarifying questions.

## How It Works

The skill normalizes the issue list, merges duplicates, separates symptoms from likely root causes, ranks each issue, recommends a fix path, names behavior that must not regress, and identifies proof needed before work is called done. For a `playwright-ux-review` report, it preserves `UX-E2E-*` evidence, coverage gaps, and E2E regression contracts while mapping accepted items to `I#` strategy IDs.

It ends by routing to the right next step.

## What You Get

- Executive call.
- Priority order.
- Plain-English explanation per issue.
- Fix approach.
- Regression protection.
- Proof required.
- E2E audit ID to issue-ID crosswalk when applicable.
- Next suggested step.

## Not For

Use `feature-orchestrator`'s graph-plan stage when the strategy is already clear and ready to become independently completable slices in one `plan.md`. Use `feature-orchestrator`'s intake-grill stage when a missing decision materially changes scope or safety. Use `safe-feature-slice` when the work is one narrow fix on a risky surface and a full dependency graph would be overhead.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/issue-fix-strategy
```

Restart Codex after installing new skills.
