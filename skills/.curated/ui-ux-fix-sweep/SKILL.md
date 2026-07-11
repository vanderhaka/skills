---
name: ui-ux-fix-sweep
description: Independently audits, prioritizes, and repairs confirmed UI/UX defects across a web app with browser proof. Use when a user wants agents to find and fix interface or interaction problems across routes and critical flows, not merely produce an audit report.
---

# UI/UX Fix Sweep

## Purpose

Run a **sweep**: discover the real interface, identify confirmed friction, repair the smallest safe slices, and prove each repaired experience in the browser. The user should not need to find defects or write screenshots for the agent.

`ux-persona-review` is the published evidence-first audit companion. This skill is the delivery loop that consumes its route map, screenshots, normalized findings, and report, then fixes accepted issues. When no prior audit exists, apply the route/flow evidence contract below before editing.

## Safety Gate

Before browser actions or edits, record the environment, base URL, auth role, backend/API hosts, data classification, and mutation authority in the sweep ledger.

- Treat an unknown, mixed, shared, or live environment as production-like. A localhost frontend is not proof that its backend data is disposable.
- Default to read-only inspection plus local code edits and tests.
- This skill does not authorize deployment, push, provider calls, migrations, fixture replacement, database reset, seed, restore, or customer-visible writes.
- Before a local reset or reseed, preserve a recoverable snapshot or obtain action-time approval that names the data and loss scope.
- Use mutations only on an explicitly approved disposable record or environment. Capture pre-state, expected postcondition, fresh-read proof, and cleanup proof.
- Redact credentials, tokens, personal data, customer data, and sensitive internal details from artifacts.

Completion: the ledger names the environment and safe data boundary, or every stateful path is marked read-only/blocked.

## Sweep Loop

### 1. Inventory the experience

Build a route and flow ledger from the app's route structure, navigation, visible links, and existing audit artifacts. Cover every discovered route or explicitly list why it is blocked, skipped, or represented by a safe dynamic example.

For each route family, name the actor, primary task, credible recovery state, relevant viewport, and data boundary. Use current `ux-persona-review` evidence when available; otherwise collect one read-only interaction pass and analyze the resulting evidence against the same finding fields used below.

Completion: every route is `covered`, `represented`, `blocked`, or `skipped` with a concrete reason. A loading page alone is not coverage.

### 2. Confirm findings

Use fresh rendered evidence to turn observations into stable finding IDs. A finding must state route, viewport, repro, expected/actual behavior, user impact, source clue, and regression contract.

Accept only reproducible defects or clear inconsistencies. Log ambiguous visual preference as a decision instead of silently redesigning it. Read [`references/sweep-ledger.md`](references/sweep-ledger.md) before writing or updating the canonical ledger.

Completion: every accepted finding has evidence and a safe fix direction; duplicates are merged and evidence debt is explicit.

### 3. Prioritize and slice

Repair blockers, trust breaks, data-risk confusion, accessibility barriers, and broken primary tasks before polish. Group only findings that share one component boundary and proof gate.

Parallelize read-only discovery, source correlation, and disjoint route-family reviews. Serialize browser mutations, shared databases, migrations, dependency changes, generated files, canonical ledger writes, and git operations. Give each worker a route family, actor, data boundary, viewport, evidence path, and allowed write scope.

Completion: each active slice has one observable behavior, protected existing behavior, explicit write boundary, and proof gate.

### 4. Repair one slice at a time

For each accepted slice:

1. Reproduce the finding from a named safe state.
2. Add or identify a regression guard that fails for the intended reason.
3. Make the smallest coherent change; preserve unrelated behavior and nearby user work.
4. Run focused tests and the relevant repository gate.
5. Re-run the affected browser flow at every impacted viewport, including the original repro and credible cancel/error/recovery path where safe.
6. Capture fresh console/network evidence and a postcondition read for any mutation.

If the same failure repeats twice, stop retrying and investigate source, logs, and current authoritative guidance before choosing the next fix. Read [`references/repair-proof.md`](references/repair-proof.md) before marking a slice repaired.

Completion: the original symptom no longer reproduces, the regression guard passes, and browser proof covers the affected experience.

### 5. Continue safely

Continue independent safe slices when another slice is blocked. Stop only the unsafe slice for a product decision, untrusted data source, destructive test, permission change, external account action, or environment ambiguity.

Never close the sweep because a route looks better or a test passes. Re-run impacted flows after each slice and perform a final route-ledger smoke pass when the sweep reaches its end.

Completion: every accepted finding is `fixed`, `deferred-decision`, `blocked`, or `not-reproducible` with evidence.

## Closeout

Report separately:

- fixed findings, commits, regression guards, and browser proof;
- deferred decisions and exact choices required;
- blocked or skipped routes/flows/roles with owners and reasons;
- pre-existing baseline failures versus failures introduced by the sweep;
- local, staging, deployment, and production proof status; and
- confirmation that external and production systems were untouched unless explicitly approved.

Do not claim complete coverage when a ledger entry is missing or a critical flow only has click/toast evidence.

## Example Requests

- `Use $ui-ux-fix-sweep to find and fix the UX problems across this local app without relying on me to spot them.`
- `Sweep every admin route and critical workflow, fix confirmed defects in safe slices, and leave a ledger of anything blocked by data or access.`
- `Turn this UI/UX audit into verified fixes; do not deploy or mutate shared data.`
