# Playwright UX Review

## What This Skill Does

`playwright-ux-review` runs an evidence-led browser review at one of three scopes: `TARGETED` for a named route/claim, `FLOW` for a named journey, or `BROAD-LAUNCH` for explicit every-route/full-audit/launch coverage. It captures only the evidence the declared scope needs and correlates material failures to likely code paths.

It is deliberately stricter than a screenshot review: a flow passes only when the user-visible outcome and relevant postcondition are verified. A click, redirect, toast, or optimistic state is not enough.

## Use It When

- You need fresh browser evidence for one route, visual claim, or interaction bug.
- You need a named workflow exercised through outcome, recovery, and postcondition.
- You need a full route and critical-flow audit before a feature, refactor, launch, or UX fix program.
- You want browser evidence for form, onboarding, checkout, dashboard, admin, editor, search, filter, permission, or recovery journeys.
- You need harsh UI/UX findings with exact reproduction, screenshots, console/network evidence, and likely source files.
- You want an audit report that `issue-fix-strategy` can triage and `feature-orchestrator` can turn into a delivery graph.

## What You Get

- A compact targeted evidence packet, an in-scope flow ledger, or full broad coverage ledgers depending on tier.
- Fresh evidence at relevant viewports. Full desktop/mobile/browser matrices are reserved for declared broad coverage; `FLOW` adds mobile when the workflow is layout-sensitive or interaction-dense.
- Stable `UX-E2E-*` finding IDs and explicit coverage gaps.
- Per-finding user harm, repro, source clues, fix direction, and E2E regression contract.
- A durable `reports/ui-e2e/<audit-slug>.md` report only for full, explicitly requested, or orchestrator-targeted audits.

## Safety Boundary

The default is non-destructive inspection. Mutations are exercised only with approved local/staging environments or disposable test records. The report lists any live, role, data, or integration path that could not be safely tested.

## Handoff

Run `issue-fix-strategy` on the finished report to translate accepted `UX-E2E-*` items into `I#` priorities while retaining evidence and regression contracts. Then use `feature-orchestrator` to map every accepted issue to delivery nodes and proof gates.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/playwright-ux-review
```

Restart Codex after installing new skills.
