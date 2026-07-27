# Report Template

Use this structure for the final audit. Keep each finding self-contained.

## Audit Header

Include:

- declared scope tier (`TARGETED`, `FLOW`, or `BROAD-LAUNCH`) and one-line scope rationale
- base URL
- audit slug and report path
- environment, commit/build identifier when available, and audit timestamp
- routes covered
- routes skipped or inaccessible, with reasons
- viewports covered
- browsers/projects actually run; distinguish configured from verified
- screenshot/artifact directory when screenshots were captured
- environment notes that matter to interpretation
- auth/session assumptions
- actor/role coverage and test-data or mutation boundary
- whether source/code correlation was performed

State the audit result precisely: `complete for the declared scope`, `partial`, or `blocked`. Never say "complete" when a critical route, flow, role, viewport, browser, or state within the declared scope is untested.

Example:

```markdown
Audited `http://localhost:3000` across `/admin`, `/matt`, and `/interview/josh` on desktop and 390px mobile.
```

## Targeted Review Evidence

Use this compact packet for `TARGETED` instead of broad ledgers:

```markdown
Tier: TARGETED — named route/claim only
Route and claim: `/settings` — save confirmation overlaps the primary action at 390px
Actor/precondition: signed-in member; existing profile
Viewport/browser: 390x844, Chromium
Reproduction: ...
Expected: ...
Actual: ...
Screenshot: ...
Console/network/page errors: ...
Source clue: ...
Status: complete for declared targeted scope | partial | blocked
Unvisited surfaces: not assessed; no broader pass claimed
```

## Route Coverage Ledger

Use this for `FLOW` route sequences and `BROAD-LAUNCH` audits. It is not required for one `TARGETED` route.

```markdown
| Route | Source | Desktop | Mobile | Primary task | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | nav | screenshot | screenshot | Understand product + CTA | Pass/P2 | Hero unclear |
| `/settings` | route file | screenshot | skipped | Change profile setting | Blocked | Requires auth |
```

Status options:

- `Pass`: no serious issue found
- `P0` to `P3`: highest finding affecting the route
- `Blocked`: could not inspect; explain why
- `Skipped`: intentionally out of scope; explain why

## Flow And State Coverage Ledger

Use this in `FLOW` and `BROAD-LAUNCH`, or in `TARGETED` only when the named claim is a consequential flow. The declared flow is not complete until it has a primary-task result, a recovery-state result or explicit reason it could not be tested, and a verified postcondition.

```markdown
| Flow ID | Actor / role | Start state | Route sequence | Scenario | Desktop | Mobile | Verified postcondition | Status | Evidence / blocker |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `F-01` | Visitor | Logged out | `/` -> `/signup` | Happy path | Pass | Pass | Account confirmation or safe handoff visible after refresh | Pass | screenshots, network log |
| `F-02` | Admin | Seeded draft | `/admin/pages` -> edit -> publish | Validation + recovery | Pass | Blocked | Original draft retained after invalid submit and reload | P1 | error screenshot, request failure |
```

Scenario values should include `happy path`, `validation/rejection`, `permission`, `slow/retry`, `cancel/undo`, `empty`, `error`, `concurrency/stale`, or `not applicable` with a reason. Do not invent unsafe test scenarios; list their evidence blocker instead.

## Coverage Gaps And Confidence

For `BROAD-LAUNCH`, list every coverage debt separately from product findings. For `FLOW`, list coverage debt within the named workflow. `TARGETED` uses the compact packet above and records only blockers or unknowns that affect the named claim.

```markdown
| Gap ID | Untested route / flow / role / browser / state | Why it was not covered | Product risk | Evidence needed to close it |
| --- | --- | --- | --- | --- |
| `UX-E2E-014` | Admin publish as non-owner | No safe non-owner account | Permission boundary unverified | Seed role-limited test user |
```

Coverage gaps are not passes. For durable `FLOW` and `BROAD-LAUNCH` reports, give the overall audit a `High`, `Medium`, or `Low` coverage-confidence assessment and explain the limiting evidence.

## Lens Coverage Summary

Use this for `BROAD-LAUNCH` UI/UX reviews so readers can see what was actually inspected.

```markdown
| Lens | Checked | Highest issue | Evidence |
| --- | --- | --- | --- |
| Route purpose and IA | yes | P2 | `/admin/pages`, desktop screenshot |
| Content and terminology | yes | P3 | `/pricing`, mobile screenshot |
| Visual hierarchy | yes | P1 | `/`, desktop/mobile screenshots |
| Interaction and feedback | yes | P1 | publish flow recording/screenshot |
| Forms and validation | partial | Blocked | auth required |
| Search, filters, and lists | yes | P2 | `/admin/pages`, desktop/mobile screenshots |
| Notifications and overlays | yes | P2 | modal/toast screenshots |
| Accessibility and inclusion | yes | P2 | keyboard/focus notes, screenshot |
| Mobile/touch | yes | P2 | 390px screenshots |
| Trust/conversion | yes | P2 | hero/pricing screenshots |
| Sensitive actions and permissions | yes | P1 | delete/invite/publish flow evidence |
| AI/automation surfaces | not applicable | none | no AI route in scope |
| Localization resilience | partial | P3 | long-label check |
| Performance/state | yes | P3 | console/network notes |
```

## Finding Template

```markdown
### UX-E2E-001 — [P1] Short finding title

Route: `/example`
Flow: `F-02` (or `N/A` with reason)
Viewport: [tested viewport or viewports]
Browser/project: Chromium (state any other verified projects)
Actor / precondition: Admin; seeded draft exists
Category: ship blocker / trust breaker / conversion leak / cognitive-load leak / accessibility barrier / workflow friction / polish issue

Why it matters
Explain the user harm in one or two sentences.

Reproduction
1. Start from ...
2. Navigate to ...
3. Click ...
4. Observe ...

Expected
State the product behavior a reasonable user would expect.

Actual
State the observed behavior using exact copy where possible.

Evidence
- Visible UI: ...
- Network: `POST /api/...` returned `500`
- Console/page errors: ...
- Server logs: ...
- Screenshot/artifact: ...
- Postcondition check: reload/reopen/read-boundary result ...

Design diagnosis
- User need / IA: ...
- Content clarity: ...
- Hierarchy: ...
- Cognitive load: ...
- Interaction and state: ...
- Search/forms/overlays when relevant: ...
- Conversion/task confidence: ...
- Sensitive action/trust boundary: ...
- Accessibility/inclusion: ...
- Responsiveness: ...
- Performance/localization/edge context: ...

Code clues
- Candidate route file: `...`
- Matching string or helper: `...`
- Likely source location: `...`

Likely root cause
Separate facts from inference. If unsure, say "Likely" and explain why.

Suggested first fix
Point the developer at the first place to inspect or change.

Do / Do not
- Do: ...
- Do not: ...

Verify after fix
- The named route, claim, or affected task behaves as expected
- The tested viewport or viewports remain usable; include mobile only when it is in scope
- For a mutation, the expected postcondition survives a fresh reload or revisit

E2E regression contract
- Start state / actor: ...
- Action sequence: ...
- Expected observable outcome: ...
- Failure/recovery assertion: ...
- Persistence or no-unintended-mutation assertion: ...
- Best automation surface: existing Playwright test / new Playwright test / browser proof only, with reason
```

## Issue-Fix / Feature-Orchestrator Intake

Finish every broad, full-report, or orchestrator-targeted audit with this section. It is the contract that turns audit evidence into delivery work without losing traceability.

```markdown
## Issue-Fix / Feature-Orchestrator Intake

Audit result: complete for declared scope / partial / blocked
Coverage confidence: High / Medium / Low — reason

| UX-E2E ID | Priority | Flow / actor | Problem or coverage gap | Evidence | Preserve / regression contract | Candidate delivery risk |
| --- | --- | --- | --- | --- | --- | --- |
| `UX-E2E-001` | P1 | `F-02` / Admin | Publish action strands user after server rejection | screenshot, request, console | Draft and entered values remain after retry and reload | T2, shared state |

Triage instruction: `issue-fix-strategy` must assign an `I#` to every accepted `UX-E2E-*` item, preserve the evidence and regression contract, and list any rejected or deferred IDs with a reason. `feature-orchestrator` must then map every accepted `I#` to at least one graph node.
```

## Landing Page Critique Packet

Use this when the core issue is conversion clarity rather than a broken flow.

```markdown
[P2] Hero does not explain what the product does before asking for action

Route: `/`
Viewport: [tested viewport or viewports]
Category: conversion leak

Observed above the fold
State what a cold visitor sees: headline, subhead, imagery, CTAs, proof, and dominant visual elements.

Cold visitor answers
- Audience: clear/unclear because ...
- Product: clear/unclear because ...
- Outcome: clear/unclear because ...
- Next action: clear/unclear because ...

Design diagnosis
- Hierarchy: ...
- Cognitive load: ...
- Imagery: ...
- CTA continuity: ...

Suggested rewrite or layout direction
Give a concrete direction, not generic advice.

Do / Do not
- Do: ...
- Do not: ...

Verify after fix
- A cold visitor can state what is sold from the hero alone
- The primary CTA continues the hero promise
- Imagery demonstrates product value rather than decoration
```

## Single-Issue Handoff Packet

Use this tighter structure when the user asks for one deep bug brief instead of a multi-finding audit.

```markdown
Title
One-sentence statement of the broken behavior.

Severity
`P0` to `P3`

Scope
Who is affected, and on which route or surface.

Exact repro
Numbered steps from a clean start.

Observed failure
Exact UI copy, status code, and any browser or server errors.

Most likely code path
List the route file, helper, loader, action, or middleware involved.

Probable root cause
State the strongest hypothesis supported by evidence.

Fix starting point
Tell the developer what to inspect first.

Definition of done
State how to verify the issue is really fixed.
```

## Writing Rules

- Lead with the problem, not the implementation detail.
- Keep repro steps deterministic.
- Quote exact error text when it matters.
- Include screenshot paths for all visual/layout claims.
- Give every serious finding and material coverage gap a stable `UX-E2E-###` ID.
- Include a route coverage ledger for `FLOW` route sequences and every `BROAD-LAUNCH` audit.
- Include a flow-and-state coverage ledger for `FLOW` and `BROAD-LAUNCH` reports, or for `TARGETED` only when the named claim is a consequential flow.
- Keep design recommendations concrete enough to implement.
- Prefer one strong probable root cause over several vague guesses.
- If the evidence is incomplete, say exactly what is known and what remains unknown.
