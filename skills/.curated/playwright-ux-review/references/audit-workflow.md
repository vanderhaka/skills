# Audit Workflow

Use this reference when the work is more complex than a quick smoke test.

## Scope Tiers

- `TARGETED`: one named route, screen, visual claim, interaction, or bug. Capture the relevant viewport/state and directly affected evidence only; do not discover unrelated routes or build full ledgers.
- `FLOW`: one named workflow or feature. Cover its route sequence, actor/preconditions, happy path, one credible safe recovery/error path, and fresh-read postcondition. Add mobile only when layout-sensitive or interaction-dense.
- `BROAD-LAUNCH`: explicit every-route/full-audit/launch coverage. Use the complete route, flow, state, role, viewport/browser, lens, gap, and durable-report contract.

Never silently broaden `TARGETED`/`FLOW`, and never silently sample `BROAD-LAUNCH`. Record the tier and boundary before collecting evidence.

## Route Discovery

When the user asks to review "every route", create an explicit route inventory before judgment.

Discovery sources:

- user-provided URLs
- visible links in header, sidebar, footer, tabs, breadcrumbs, cards, and menus
- sitemap files, robots hints, and framework route manifests
- app/router/source directories such as `app`, `pages`, `src/routes`, `routes`, or router config files
- links discovered while visiting each route
- representative dynamic route examples from seed data, API results, docs, or existing hrefs

Run the bundled helper for a first pass in common web repos:

```bash
python3 /path/to/playwright-ux-review/scripts/discover_routes.py --root "$PWD" --format markdown
```

For React Router or other client-router projects without file-based routes, rerun with `--include-source-literals` and manually discard non-route strings. Treat all output as candidates. Confirm each route in the browser and add routes discovered from rendered links.

Rules:

- Mark auth-gated, role-gated, missing-data, or destructive routes separately.
- Do not invent dynamic params unless there is a credible source for an example.
- If the route set is too large for one pass, define a sampling boundary explicitly and ask for confirmation only if sampling would violate the user's request.
- Preserve route coverage as a ledger in the final report.

## Coverage Standard

For each declared in-scope route or flow, leave enough evidence that someone can answer the relevant questions without reopening the app:

- What was the user trying to do?
- What exact route and viewport were used?
- What happened on screen?
- What screenshot proves the visual state?
- Did the browser emit console, page, or network failures?
- Is the issue tied to first load, a user action, or a mutation side effect?
- Which files are most likely involved?

For every in-scope critical user flow in `FLOW` or `BROAD-LAUNCH`, also answer:

- Which actor/role, preconditions, and test records were used?
- What is the happy-path action sequence?
- What credible validation, permission, slow, cancellation, error, or recovery state was attempted?
- What fresh read proves the intended postcondition or proves that no unintended mutation occurred?
- Which viewport and browser/project actually ran?

Treat these as separate coverage dimensions. A desktop route render does not prove mobile usability, task completion, role behavior, recovery, persistence, or cross-browser behavior.

## E2E Flow Inventory

For `FLOW` and `BROAD-LAUNCH`, enumerate the in-scope critical flows rather than inferring them from screenshots afterward. For each flow, record a stable `F-##` ID, actor/role, starting state, route sequence, primary task, recovery scenario, expected postcondition, and safety boundary. `TARGETED` needs a flow record only when the named claim is itself a consequential interaction.

Prioritize flows that create, edit, submit, publish, delete, invite, pay, export, change access, or otherwise cross a consequential boundary. For read-only pages, the primary task can be discover, compare, filter, search, or navigate; test the state that proves the user actually achieved that job.

Default `FLOW`/`BROAD-LAUNCH` depth:

1. Happy path from a clean state to an observable outcome.
2. The most credible failure or recovery path that can be exercised safely.
3. A fresh-read assertion after reload, direct revisit, or relevant list/detail view.
4. Mobile repetition for interaction-dense or layout-sensitive workflows.
5. Every existing configured Playwright browser project when the repository supplies it and the flow is launch-critical; otherwise list the browser gap explicitly.

Never create live records, alter live permissions, charge money, delete data, or trigger consequential external effects merely to obtain coverage. Use approved fixtures and disposable records, or record the exact safe test-data blocker.

## Evidence And Artifact Standard

Give each material finding and coverage gap a stable `UX-E2E-###` ID. Preserve the exact relationship between `F-##` flow evidence and each finding.

For `BROAD-LAUNCH`, an explicit full report, or an orchestrator handoff, save `reports/ui-e2e/<audit-slug>.md` unless repository conventions specify another non-plan report directory. `TARGETED` and ordinary `FLOW` work return compact evidence directly unless the user requests a durable artifact. Include screenshot paths and existing Playwright trace/video/HAR paths where available. Do not modify Playwright configuration only to manufacture artifacts unless the user asked for test-infrastructure changes.

The report must say whether the audit is complete for its declared scope, partial, or blocked. `BROAD-LAUNCH` must list every untested route, flow, role, viewport, browser, and state with the reason. `FLOW` must list gaps within the named workflow. `TARGETED` records only blockers and unknowns that affect the named claim. Untested work is never an implicit pass.

## Screenshot Standard

Use screenshots as evidence, not decoration.

Capture at minimum for the declared tier:

- `TARGETED`: the relevant viewport and interaction/state needed by the claim
- `FLOW`: the initial and outcome/recovery states for the named flow; add 390px mobile only when interaction-dense or layout-sensitive
- `BROAD-LAUNCH`: desktop initial stable state plus 390px mobile for public pages, dense tools, and layout-sensitive routes
- post-interaction state for the primary task or error
- hover/focus/selected/open states when the critique depends on them

Before claiming visual quality, inspect the screenshot directly. Check for:

- overlapping text or controls
- clipped content, hidden CTAs, or unreachable actions
- line wrapping that changes meaning or breaks buttons/cards
- density that prevents scanning
- hierarchy where too many elements compete as primary
- imagery or animation that distracts from the page's job

If the screenshot disagrees with source assumptions, the screenshot wins.

## Design Critique Pass

After route coverage, run a second pass for product quality:

- `User need`: Does the route serve a clear user job in this context?
- `Information architecture`: Does navigation, naming, and grouping match the user's mental model?
- `Content`: Is copy specific, frontloaded, skimmable, and written in the user's language?
- `Clarity`: Can a new user state what this route is for and what to do next?
- `Hierarchy`: Is there one primary focal point and an obvious scan path?
- `Cognitive load`: What can be removed, grouped, defaulted, or made familiar?
- `Value support`: Do visuals and examples support the product benefit or task?
- `Interaction`: Are controls, affordances, modes, focus, feedback, and shortcuts predictable?
- `Forms`: Are questions necessary, labels persistent, validation specific, and values preserved?
- `Search/lists`: Are retrieval, filters, tables, sort, pagination, selection, and empty results usable?
- `Overlays`: Are toasts, modals, drawers, banners, and notifications appropriate, persistent when needed, and focus-safe?
- `State`: Are loading, empty, success, error, and permission states explicit?
- `Responsiveness`: Does mobile preserve the primary job without overlap or hidden controls?
- `Accessibility and inclusion`: Are labels, headings, focus, contrast, keyboard paths, input modes, reduced motion, and cognitive barriers handled?
- `Trust`: Are mutations, permissions, pricing, data use, and destructive actions clear?
- `Sensitive actions`: Are publish, delete, billing, export, role, ownership, AI mutation, and production actions scoped and recoverable?
- `Collaboration`: Are stale data, versioning, multi-tab, and multi-editor conflicts handled?
- `AI/automation`: Are scope, provenance, uncertainty, editability, privacy/cost, and commit boundaries visible?
- `Localization`: Does layout and meaning survive longer text, dates, currency, timezones, names, and translations?
- `Performance perception`: Does the UI orient users quickly and handle slow or partial data honestly?
- `Design-system fit`: Does the route reuse established patterns unless a deviation is justified?

Use `references/ux-principles.md` for detailed lenses when the user asks for a harsh UI/UX review or landing-page critique.

## Fatal Error Triage

When a route fails with a 4xx or 5xx, or when a framework overlay appears:

1. Record the exact route, navigation path, and any preconditions.
2. Record whether the failure happens:
   - on first request
   - after hydration
   - after a click
   - after a form submit
   - after a redirect or session bootstrap
3. Capture:
   - visible error copy
   - HTTP status
   - failed request URL and method
   - console error text
   - page error text
   - screenshot path if available
   - server log excerpt if available
4. Search the repo for:
   - the route implementation
   - exact error strings
   - loader, action, or API helper names from stacks or console output
5. Write the finding with a probable failure point, not just a symptom.

## Dead-End Loading States

Treat a dead-end spinner as a serious UX failure if the user cannot tell:

- whether work is still happening
- whether the action succeeded
- how long to wait
- how to retry

For these issues, capture:

- how long the spinner or skeleton persisted
- what final text or fallback appeared
- whether the UI exposed retry, cancel, or escape actions
- whether the browser logs show the root problem earlier than the UI does

## Responsive and Density Bugs

Always note the exact viewport width. Describe what the user loses:

- clipped columns or buttons
- overlapping step labels
- unreachable controls
- broken scrolling containers
- lost context above the fold

When helpful, mention whether the layout needs:

- stacking
- horizontal overflow handling
- wrapping
- a compact action menu
- a mobile-specific summary card

## Landing Page And Conversion Bugs

For public landing, product, pricing, and persona pages, test whether the page answers the cold visitor's questions without relying on prior context:

- Who is this for?
- What is being sold?
- What outcome does it create?
- Why should I believe it?
- What action should I take next?

Treat these as real UX findings when the page fails:

- hero headline is a slogan rather than a product description
- CTA appears before enough clarity or proof
- imagery is attractive but unrelated to the product, audience, workflow, or outcome
- bento/card grids create many equal focal points
- features list capabilities without explaining user value or objections
- social proof is generic, missing, or disconnected from the claim

Suggest concrete fixes: rewrite the hero around the product/outcome, remove or subordinate competing visual elements, replace decorative imagery with product/use-case proof, regroup features around value props, or repeat CTA after stronger proof.

## Contradictory Messaging

If the product copy says one thing and the behavior says another, verify both sides:

- UI labels and helper text
- the actual navigation or middleware behavior
- any hidden route access that contradicts the messaging

These issues matter because they erode trust even when the underlying code "works."

## Hidden Side Effects

Call out backend mutations that happen before the UI makes that consequence obvious.

Examples:

- a draft record created behind a seemingly harmless first step
- a session created during bootstrap before the user confirms intent
- a permission change triggered by a toggle with ambiguous copy

Describe:

- what the user thought they were doing
- what the system actually mutated
- why that mismatch is risky

## Code Correlation

Use `scripts/locate_issue_context.py` after you have browser evidence. It helps with:

- likely route file matches from a URL
- exact text matches for visible error strings
- keyword matches for helper names, loaders, or modules

Open the best candidates and confirm whether the code supports the observed failure before you write the final root-cause hypothesis.
