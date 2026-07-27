---
name: "playwright-ux-review"
description: "Run evidence-led targeted route reviews, named-flow reviews, or broad launch UI/UX/E2E audits against local or live web apps using Playwright. Use for a specific visual or interaction claim, a critical user journey, explicit every-route coverage, launch testing, admin/dashboard audits, route regressions, or mobile usability checks."
---

# Playwright Ux Review

## Overview

Use this skill to inspect a real product experience, not just to browse pages. The review must be grounded in fresh rendered evidence, complete for its declared scope, and separate visual/product judgment from implementation guesses.

The output should be a self-contained UX/E2E audit or bug packet that another developer can use to reproduce the issue, understand the user impact, locate the likely code path quickly, and protect the repaired behavior with an executable regression contract. When the audit will feed `issue-fix-strategy` or `feature-orchestrator`, its stable IDs and evidence must survive that handoff.

## Scope Tiers

- `TARGETED` — default when the user names one route, screen, visual claim, interaction, or bug. Inspect only that surface and the directly affected state at the relevant viewport. Capture fresh evidence for the claim; do not discover unrelated routes or build full ledgers.
- `FLOW` — use for a named workflow or feature. Cover its route sequence, actor/preconditions, happy path, one credible safe failure/recovery path, and fresh-read postcondition. Add mobile only when the flow is interaction-dense or layout-sensitive. Keep ledgers limited to the named flow and its routes.
- `BROAD-LAUNCH` — use only for explicit every-route/full-audit/launch requests or an orchestrator-ready audit. Retain the complete route, flow, state, role, viewport, browser, lens, gap, and durable-report contract.

Record the tier and declared boundary before browsing. Never silently broaden a targeted review into a product audit, or silently sample an explicit broad request. `Complete` always means complete for the declared tier, not for unvisited surfaces.

## Quick Start

1. Resolve `TARGETED`, `FLOW`, or `BROAD-LAUNCH`, then confirm the base URL, in-scope route/flow, auth expectations, relevant actor, and safe test-data boundary.
2. In `TARGETED`, record the named surface and claim. In `FLOW`, build only the named route/flow ledger. In `BROAD-LAUNCH`, discover routes and build the complete coverage ledgers before judging the UI.
3. Define primary, error/recovery, and persistence scenarios only for in-scope consequential flows. A route merely loading is never flow coverage.
4. Use the viewport relevant to a targeted claim. For `FLOW`, add 390px mobile when layout-sensitive or interaction-dense. For `BROAD-LAUNCH`, use the requested desktop/mobile matrix and default to 1440x900 plus 390px when unspecified.
5. Capture fresh screenshots for claims about layout, spacing, hierarchy, wrapping, density, contrast, responsive behavior, or usability.
6. Capture console errors, page errors, failed requests, accessibility signals, and any available server logs.
7. Classify each route by mode: landing/marketing, app/admin, editor/builder, form/onboarding/checkout, dashboard/reporting, content/docs/support, or other.
8. Evaluate each screen through the critique lenses and mode playbooks in `references/ux-principles.md`.
9. Produce route, flow, state, and lens coverage summaries before individual findings only for `BROAD-LAUNCH` audits.
10. Correlate serious problems with likely code paths before writing the report.
11. Write stable `UX-E2E-###` findings using the structure in `references/report-template.md`.
12. Save a durable report only for `BROAD-LAUNCH`, an explicit full-report request, or an orchestrator handoff. Otherwise return the targeted/flow evidence directly without creating a report artifact.

## Workflow

### 1. Set scope with minimal interruption

Ask follow-up questions only if the audit would otherwise be blocked. If the user gave a route list, use it. If not, infer a reasonable coverage set from the visible navigation, known entry points, or the URLs they mentioned.

Default assumptions:

- Use `TARGETED` for a named route/claim, `FLOW` for a named journey, and `BROAD-LAUNCH` only for explicit breadth. Test only viewports relevant to that tier.
- Treat the app as user-facing unless the user says the route is internal only.
- Prefer the existing local Playwright setup in the repo. If none exists and adding Playwright would change the project, pause before installing dependencies.
- If auth is required, use existing local test credentials, seeded sessions, or read-only inspection first. Pause before mutating production data or changing live account state.
- Default to non-destructive inspection. Exercise mutations only against an approved local/staging environment or clearly disposable test records; record the account, fixture, cleanup method, and any mutation you could not safely test.
- Use the repository's existing Playwright projects and configured browsers when available. Do not claim cross-browser coverage unless each claimed project actually ran.
- For product/admin tools, prioritize workflow completion, density, information scent, recovery states, and repeated-use ergonomics over decorative landing-page polish.
- For landing pages and marketing routes, prioritize conversion clarity: audience, product, outcome, proof, CTA, objections, and whether imagery supports the value proposition.
- In `TARGETED`, do not discover unrelated routes, run unrelated personas/states, or add a mobile pass unless the claim is responsive or layout-sensitive.

### 2. Build tier-appropriate route evidence

In `TARGETED`, do not run route discovery. Record the named route, claim, viewport/browser, stable screenshot when visual, repro/expected/actual result, console/network state, blocker, and likely source clue.

In `FLOW`, record only the routes needed by the named workflow. In `BROAD-LAUNCH`, enumerate the route set before critique:

- user-provided routes
- visible nav/sidebar/footer/header links
- sitemap, route manifests, app/router files, or framework route output when available
- links discovered from each visited route
- role-gated or auth-gated routes, marked separately if inaccessible
- dynamic routes with representative examples only when the full parameter space is too large

Use `scripts/discover_routes.py` to seed the ledger in common web repos, then verify and expand it in the browser:

```bash
python3 /path/to/playwright-ux-review/scripts/discover_routes.py --root "$PWD"
```

For client-router projects without file-system routing, add `--include-source-literals` and treat the extra candidates skeptically because application code can contain non-route path strings.

For `FLOW` and `BROAD-LAUNCH`, for each in-scope route, record:

- path and title
- source of discovery
- route mode
- desktop screenshot path
- mobile screenshot path only when layout-sensitive, interaction-dense, or explicitly in scope
- pass/fail status for load, primary task, responsive usability, and serious console/network errors
- flow IDs reached from the route; actor/role and preconditions where material
- primary-task, error/recovery, and postcondition/persistence status for critical flows
- notes on test data, role coverage, skips, and blocked actions, with the reason
- notes for skipped or inaccessible routes, with the reason

If "every route" is requested, select `BROAD-LAUNCH` and do not silently sample. Either cover every discovered route or explicitly list routes that could not be reached and why.

### 3. Reproduce the flow deeply

In `TARGETED`, inspect only the named claim and its directly affected state. Do not attempt unrelated primary tasks or evaluate the whole route as a cold visitor.

In `FLOW` and `BROAD-LAUNCH`, do more than confirm that each in-scope route loads:

- Capture the initial render state.
- Wait for the first stable state the user would actually see.
- Attempt the primary job-to-be-done on that screen.
- For marketing pages, read the above-the-fold message as a cold visitor: who is it for, what is being sold, what outcome is promised, what action is next?
- For tools and dashboards, attempt the normal repeated-use task: create, edit, filter, search, compare, export, publish, invite, or recover from an error.
- Note whether the failure happens on first load, after hydration, after a click, after a form submit, or after a redirect.
- Repeat on mobile if the route is layout-sensitive or interaction-dense.

In `TARGETED`, run the following depth only when the named claim concerns an interaction or mutation. In `FLOW` and `BROAD-LAUNCH`, apply it to every in-scope critical flow:

1. Start from a named clean state, actor/role, and route.
2. Exercise the happy path through the user-visible outcome.
3. Exercise the most credible failure, validation, slow, permission, cancellation, or recovery path when it can be done safely.
4. Confirm the postcondition using a fresh read: reload, reopen, revisit the list/detail view, or inspect the relevant read boundary. A click, toast, redirect, or optimistic update alone is not completion proof.
5. Capture the evidence for each step: URL, visible state, exact copy, network response, console/page errors, and screenshot or existing Playwright trace where available.

For auth- or role-sensitive `FLOW`/`BROAD-LAUNCH` work, cover each accessible role that changes the in-scope contract. In `TARGETED`, use the role relevant to the named claim. If credentials or safe test data do not exist, record the exact blocker; do not silently treat one role as broader coverage.

Prefer exact evidence over paraphrase:

- Exact URL and route params
- Exact button labels and error copy
- HTTP status codes and failed request URLs
- Console errors and page errors
- Screenshots or artifact file paths when available
- Timing details for dead-end spinners or deferred failures

If the app is already running in the current Codex thread, inspect terminal output after failures so the report includes server-side context as well as browser symptoms.

### 4. Critique the actual UI, not only breakage

Read `references/ux-principles.md` before writing a harsh visual/product critique. Apply these lenses:

- route purpose, user need, and information architecture
- content design, terminology, and scannability
- clarity of audience, product, value, next action, and state
- visual hierarchy, information scent, grouping, whitespace, scan path, and density
- cognitive load from unnecessary choices, decoration, text, hidden state, or unfamiliar patterns
- usability heuristics: feedback, real-world match, control/freedom, consistency, error prevention, recognition, efficiency, minimalism, recovery, help
- whether imagery, iconography, and motion directly support the product benefit
- conversion narrative: hero promise, proof, feature/objection sections, CTA continuity
- forms, onboarding, validation, and data-entry recovery
- search, filters, tables, lists, bulk actions, and retrieval states
- notifications, toasts, modals, drawers, and focus management
- mobile ergonomics, wrapping, overlap, tap targets, keyboard flow, and scroll traps
- accessibility and inclusion: semantic landmarks/headings, labels, focus order, visible focus, contrast, alt text, input modes, cognitive barriers, and reduced-motion tolerance
- state quality: loading, empty, success, error, destructive, offline, permission-denied, and long-running states
- trust and safety: misleading copy, hidden mutations, overpromising, irreversible actions, and unclear data/account consequences
- destructive, sensitive, permissioned, collaborative, and concurrent actions
- performance perception: meaningful first content, layout shift, skeleton quality, slow-action feedback, and graceful degradation
- AI-assisted and automation surfaces: scope, provenance, editability, uncertainty, cost/privacy, and commit control
- localization and edge-context resilience: long text, dates, currency, timezones, names, and translated copy
- design-system fit: component consistency, tokens, states, icon meanings, and justified deviations

For each screen, distinguish:

- `ship blocker`: breaks or blocks a core task
- `trust breaker`: misleads, hides risk, or makes success/failure ambiguous
- `conversion leak`: weakens visitor understanding, desire, proof, or CTA confidence
- `cognitive-load leak`: makes users parse, remember, choose, or decode more than needed
- `accessibility barrier`: blocks or materially worsens use for keyboard, screen reader, low-vision, cognitive, touch, or reduced-motion users
- `workflow friction`: slows repeated-use product work, data entry, creation, review, or recovery
- `polish issue`: noticeable quality gap with low task risk

### 5. Go beyond the visible symptom

Do not stop at "this route 500s" or "this spinner never ends." For serious failures, build a chain of evidence:

1. Show how to trigger the failure from a clean starting point.
2. Capture the user-visible state, including any overlay or fallback UI.
3. Capture network, console, and page error signals.
4. Open the likely route files and search for matching strings, loaders, actions, or API calls.
5. State the tightest likely failure point you can justify from the evidence.

Use `scripts/locate_issue_context.py` to bridge browser evidence back to the codebase. Give it the repo root, the route, and any exact error text or stack-frame tokens you captured.

Example:

```bash
python3 /path/to/playwright-ux-review/scripts/locate_issue_context.py \
  --root "$PWD" \
  --route "/interview/josh" \
  --text "Failed to create session" \
  --text "session-loader"
```

If the root cause is still uncertain, say so plainly and include the next best artifacts to collect. Separate observed facts from inference.

### 6. Calibrate findings by user impact

Use severity to reflect user harm, not code drama.

- `P0`: route is unusable, crashes at entry, blocks a core journey, or risks data loss
- `P1`: major dead-end, misleading state, or broken primary task with no reasonable recovery
- `P2`: strong friction, missing context, non-trivial responsive breakage, or hidden side effect
- `P3`: copy mismatch, polish gap, or lower-risk UX inconsistency

For non-fatal UX issues, still explain:

- what the user was trying to do
- why the current behavior is confusing or trust-damaging
- whether the issue is worse on mobile
- what would count as a correct or improved behavior

### 7. Produce a self-contained developer handoff

Every serious finding should be usable by a developer who has not seen the app before. Include:

- route and viewport
- exact repro steps
- expected result
- actual result
- user impact
- hard evidence from UI, network, console, or logs
- likely source files and line-level clues when available
- a probable fix direction or first inspection target
- a verification checklist for confirming the fix

Read `references/report-template.md` before writing the final report. Read `references/audit-workflow.md` if you need deeper heuristics for fatal errors, responsive bugs, contradictory messaging, or hidden mutations.

### 8. Make the audit executable by triage and delivery

For a broad audit, the final report must contain all of the following before it can be presented as complete:

- an audit header stating environment, commit/build when available, actor/role assumptions, data-mutation boundary, claimed browsers/viewports, and artifact location
- a route coverage ledger, a flow-and-state coverage ledger, and a lens coverage summary
- an explicit list of every blocked, skipped, or untested route, flow, role, browser, or state; a coverage gap is evidence debt, not a pass
- stable `UX-E2E-###` IDs for every finding and coverage gap that matters to product risk
- per-finding evidence, source correlation, behavior-preservation guards, and a concrete E2E regression contract
- an `Issue-Fix / Feature-Orchestrator Intake` section listing the IDs that should enter triage, their priorities, dependency or shared-state risks, and the proof each eventual graph node must retain

When the user asks for a full report, an orchestrator handoff, or durable evidence, write that report to `reports/ui-e2e/<audit-slug>.md` and return its path. This is an audit artifact, not a `plans/` artifact: `issue-fix-strategy` writes no plan files (its own durable triage, when warranted, sits alongside under `reports/issue-fix-strategy/`) and `feature-orchestrator` owns all plan files.

## Rules

- Fresh screenshots are mandatory before making claims about visual layout, spacing, alignment, wrapping, overlap, responsive fit, hierarchy, or polish.
- If a screenshot contradicts code assumptions, trust the screenshot and revise the conclusion.
- In `FLOW` and `BROAD-LAUNCH`, do not call a route covered until you have opened it in the browser, waited for a stable state, and recorded its result in the coverage ledger. In `TARGETED`, record the same evidence in the compact finding packet.
- Do not use generic design advice when an issue can be tied to a specific user goal, route, viewport, element, or screenshot.
- Do not call a primary flow passed because a control was clicked, a toast appeared, or a redirect happened. Verify the observable outcome and, for mutations, the relevant persisted postcondition.
- Do not silently collapse route coverage into flow coverage. A route can pass its initial render while every meaningful task on it remains untested.
- Do not silently collapse desktop coverage into mobile, an admin role into a member role, or one browser into cross-browser coverage.
- Do not make persistent mutations against live or non-disposable data without explicit approval. Report the untested mutation path and the safe evidence needed instead.
- Do not let a broad audit end with an unstructured finding list. Use stable `UX-E2E-###` IDs and include the triage/orchestrator intake section.
- Avoid "make it cleaner" findings. State what to remove, regroup, relabel, resize, reprioritize, or make progressive.
- For each serious design finding, include both a positive direction and a matching `Do not` guardrail so the fix does not preserve the same failure in a different visual style.
- When producing broad guidance, keep the number and specificity of `Do not` points roughly equal to the `Do` points.
- If the user asks for a fix plan, prioritize behavior-preserving slices and require browser proof after each slice.
- Prefer exact strings over summaries for error banners, overlays, and CTA labels.
- Distinguish observed behavior from inferred root cause.
- Verify both UI messaging and actual behavior when auth, access control, or permissions are involved.
- Call out hidden backend mutations that happen behind lightweight or misleading UI steps.
- For responsive issues, include the tested viewport width and name what is clipped, overlapped, or unreachable.
- For loading failures, note whether the interface recovers, degrades, retries, or strands the user.
- For Next.js development overlays, mention that the app is leaking dev internals and note whether the underlying issue appears to come from route code, a loader, a server action, or middleware.
- Do not present a vague "500 error" summary if you can capture the exact thrown string, status, stack frame, or matching source file.
- A `TARGETED` result is not a pass over unvisited routes, roles, states, viewports, or browsers.

## References

- Read `references/report-template.md` before drafting findings.
- Read `references/ux-principles.md` before visual, conversion, or product-design critique.
- Read `references/audit-workflow.md` when the audit includes route crashes, contradictory states, mobile layout issues, or hidden data mutations.
- Use `scripts/locate_issue_context.py` when you need to map a route and visible failure text back to likely source files.

## Example Requests

- `Use $playwright-ux-review to audit http://localhost:3000 across desktop and 390px mobile, then give me dev-ready findings.`
- `Use $playwright-ux-review to investigate why /interview/josh crashes and produce a bug brief a junior dev can action.`
- `Use $playwright-ux-review to review the admin flow, capture broken states, and tell me where in the codebase to start fixing them.`
- `Use $playwright-ux-review to go through every route and critical flow, prove task completion plus recovery on desktop and mobile, save an orchestrator-ready report, and give me a harsh UI/UX/E2E audit with fixes ranked by user impact.`
- `Use $playwright-ux-review to critique this landing page for cognitive load, conversion clarity, hierarchy, and whether the imagery supports the product value.`
