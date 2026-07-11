---
name: ux-persona-review
description: Run evidence-backed UX and usability audits through 15 user-persona lenses. Use when the user asks for a persona review, UX persona review, usability audit/test, UX audit, accessibility/mobile/trust friction review, end-to-end app walkthrough, or a route-by-route UI critique with screenshots. Produces reports/ux-persona-review/ artifacts, persona notes, screenshot evidence, and a prioritized UX-REVIEW.md that can feed grill-me or UX fix planning.
---

# UX Persona Review

## Goal

Review a web app like real users would experience it: discover routes, inspect the live UI, interact safely with controls and forms, capture evidence, then analyze the results through 15 distinct persona lenses. The output is a prioritized, evidence-backed UX report, not a code-change pass.

Default output directory in the project root:

```text
reports/ux-persona-review/
  UX-REVIEW.md
  route-map.md
  exploration-log.md
  screenshots-index.md
  findings.json
  screenshots/
  personas/
```

## Inputs

- Base URL, defaulting to `http://localhost:3000` when none is provided.
- Optional focus area, such as `checkout`, `auth`, `dashboard`, or `mobile`.
- Optional test credentials for auth-gated flows.
- Optional statement that the app is local/test/sandbox mode.

## Operating Rules

Read these references before persona scoring:

- `references/personas.md`
- `references/review-criteria.md`

Use the Codex in-app browser for at least one real UI smoke of the target interface before calling the review complete. Use Playwright, existing E2E scripts, or browser automation as supporting coverage for route crawling, screenshots, console logs, and repeatable interactions. If the in-app browser is unavailable, say so in the report and use the best available fallback.

Do not silently modify project dependencies just to run this review. Prefer existing test/browser tooling, `npx` one-off commands that do not change package files, or the in-app browser. If a package install or lockfile edit is truly needed, ask first.

Default to read-only product review. Do not edit code, run destructive admin actions, send real invitations/emails/SMS, mutate provider dashboards, or submit live-money payment flows. For local/test/sandbox payment flows, verify sandbox mode and test credentials before submitting, then verify the app result if the user explicitly wants payment-flow UX included.

If auth exists and no safe test credentials are discoverable, ask once for credentials. If they are not provided, review public routes and mark auth-gated routes as `Blocked: credentials required`, not as product bugs unless the page is meant to be public.

Keep claims evidence-backed. Label `Confirmed`, `Inference`, and `Blocked` distinctly. Do not inflate a missing credential, missing seed data, or local server issue into a UX defect unless it is part of the real user experience.

Use parallel agents for route lanes, persona passes, or verification only when active instructions permit agent delegation. If agents are unavailable or not permitted, perform the same persona lenses locally and keep each persona's findings independent.

## Workflow

1. Resolve the target.
   - Use the provided URL or default to `http://localhost:3000`.
   - Check whether the server responds.
   - If needed, inspect `package.json` or framework config and start the repo's dev server.
   - Avoid broad `.env*` reads; only check non-secret key presence when required.

2. Create the report workspace.
   - Create `reports/ux-persona-review/`, `screenshots/`, and `personas/`.
   - If a prior report exists, preserve it by writing a timestamped run folder or clearly overwriting only when the user asked for a fresh report.

3. Discover routes.
   - Static scan: framework routes such as Next `app/**/page.*`, Next `pages/**`, Remix/SvelteKit/Astro route files, React Router config, and obvious Vite/router definitions.
   - Navigation scan: internal `<a href>`, `<Link>`, `router.push`, `navigate`, `redirect`, menu data, sitemap files, and footer/header links.
   - Runtime crawl: use the browser to follow visible navigation from the entry route.
   - Dynamic routes: infer safe sample values from fixtures, seed files, route params, screenshots, or existing tests. Mark unresolved dynamic routes as blocked rather than guessing unsafe IDs.
   - Write `route-map.md` with route, source file or runtime source, auth guess, dynamic status, and coverage status.

4. Explore the live UI.
   - First smoke with the in-app browser at desktop and mobile widths.
   - For each route in scope, capture load status, screenshot reference, major visible sections, primary action, nav state, console errors, failed network requests, and responsive behavior.
   - Inventory interactive controls: buttons, links, tabs, menus, dialogs, forms, filters, uploaders, accordions, and destructive-looking controls.
   - Interact with safe controls. For forms, fill harmless test data and submit only when local/test/sandbox mode is clear and the action is not destructive or externally sending.
   - For every interaction, record steps, result, URL change, state change, screenshot, and any error.
   - Write `exploration-log.md` and `screenshots-index.md`.

5. Run persona review passes.
   - Use all 15 personas in `references/personas.md`.
   - Each persona reviews the same exploration evidence independently.
   - A persona is a weighting lens, not permission to make unsupported claims or stereotypes.
   - Each persona writes `personas/NN-slug.md` with page scores, findings, blockers, and top concerns.
   - When using agents, give each one only the relevant persona definition, review criteria, exploration log, screenshot index, and output path. Do not let persona agents read each other's reports.

6. Consolidate findings.
   - Merge persona reports.
   - Deduplicate by underlying user-facing issue, not wording.
   - Preserve which personas noticed each issue.
   - Assign severity from user impact and priority from severity plus frequency.
   - Always write valid normalized `findings.json` so future fix planning can parse the report. If evidence collection is blocked, write an empty `findings` array plus a `blocked` array containing the route, reason, and missing evidence; never omit the file.

7. Write `UX-REVIEW.md`.
   - Lead with the verdict and the highest-impact issues.
   - Include evidence links to route, screenshot, viewport, and reproduction steps.
   - Separate confirmed UX defects from blocked coverage and assumptions.
   - Add a "Suggested Fix Direction" for each P0/P1, but do not start implementation unless the user asks.
   - Add "Next Review/Fix Skill" recommendations such as `$grill-me`, `$deep-ux-fix`, or `$safe-feature-slice` only when useful.

## Persona Report Template

```markdown
# Persona Review: <Name> - <Lens>

## Summary
- Pages reviewed:
- Findings:
- Blockers:
- Average gut feel:

## Page Reviews

### <route>
- Gut feel: <1-5> - <one sentence>
- Evidence checked: <screenshots/log refs>

| # | Category | Finding | Severity | Evidence | Why this matters to this persona |
|---|----------|---------|----------|----------|----------------------------------|

## Top Concerns
1. <highest-impact concern>
```

## Final Report Template

```markdown
# UX Persona Review

- App:
- URL:
- Date:
- Pages covered:
- Interactions tested:
- Screenshots captured:
- Personas:
- Coverage status: Complete | Partial | Blocked

## Verdict
<Plain-language assessment>

## Highest Priority Issues

| Priority | Route | Issue | Personas | Evidence | Suggested Fix Direction |
|----------|-------|-------|----------|----------|-------------------------|

## Blocked Or Untested Coverage

| Area | Reason | What would unblock it |
|------|--------|-----------------------|

## Findings By Priority

### P0 - Must Fix
### P1 - Should Fix
### P2 - Worth Fixing
### P3 - Polish

## Page Gut Feel

| Route | Average | Min | Max | Main Reason |
|-------|---------|-----|-----|-------------|

## Persona Highlights

| Persona | Unique Lens | Most Important Finding |
|---------|-------------|------------------------|

## Evidence Index

- Route map: `route-map.md`
- Exploration log: `exploration-log.md`
- Screenshot index: `screenshots-index.md`
- Persona reports: `personas/`
- Normalized findings: `findings.json`
```

## Quality Bar

A reportable finding should include:

- Route or flow.
- Viewport/device when relevant.
- Screenshot, console/network log, or source of observation.
- Reproduction steps.
- Expected versus actual user experience.
- Affected persona(s).
- Severity and priority.
- Suggested fix direction.
- Confidence: `High`, `Medium`, or `Low`.

Do not report generic taste as a defect. Report taste when it affects comprehension, trust, task completion, accessibility, perceived quality, or conversion.
