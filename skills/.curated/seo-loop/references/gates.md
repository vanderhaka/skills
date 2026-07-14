# ACT gates — applied in order, all mandatory

A candidate must pass every gate. A failed candidate is parked and the next candidate or
forward-motion lane is evaluated. Do not weaken, reinterpret, or "balance" a gate against a
high score. Scores rank candidates that already passed; they never rescue one that failed.
A no-op is valid only after the full forward-motion ladder in SKILL.md is exhausted.

## Gate 1 — Evidence readiness
A usable demand source, submitted/discoverable sitemap, and recorded baseline are required.
`analyticsPresent` is diagnostic only. `gbpResolved` gates only actions requiring GBP/Bing
Places provider access. Local pages, content, keywords, schema, internal links, and citations
that do not require verified provider access remain eligible.
Prefer current, unexpired exact-property GSC under `measurement-evidence.md`; when it is
temporarily unavailable, a conservative ACT change
may proceed only with Gate 7(b) volume evidence plus a recorded live/indexability baseline
and explicit expected outcome. Mark attribution pending until GSC returns.

## Gate 2 — Pause
`tracker.pauseActEdits` is false. If true, only the owner or a STRATEGY run may clear it.

## Gate 3 — Freshness
The GSC data date used this run must be newer than the GSC data date recorded by the last
completed ACT run. If unchanged: page-edit candidates are ineligible; do maintenance or
report no-ship. (Rationale: acting twice on the same snapshot re-litigates the same
decision and churns the same pages.)

## Gate 4 — Claims
No overlap with a non-stale `activeClaims` entry, unless it sets `handoffNextRun: true` or
is documented stale/blocked with reasoning.

## Gate 5 — Board
ACT normally selects from `tracker.opportunityBoard` (written by MEASURE). If it is empty,
stale, or fully blocked/cooling, ACT must refresh MEASURE steps 1 and 3 in-run, then continue
through technical maintenance and non-GBP authority lanes before considering a no-op.

## Gate 6 — Cooldown
Target route absent from `tracker.routeCooldowns` or its date has passed. Shipping sets a
21-day cooldown on the route. No exceptions for that route. A cooling route is a routing
instruction, not a site-wide no-ship reason: evaluate the next eligible route. If every
route is cooling, refresh the opportunity board before concluding no-ship.

## Gate 7 — Demand (pass/fail)
At least one of:
- (a) GSC impressions ≥ 20/28d on a qualifying query for this page. **Self-echo exclusion:**
  a query whose exact phrase appears verbatim in the page's current title, H1, or body does
  not qualify under (a) — it needs (b) independently. (Google testing your own copy back at
  you is not demand.)
- (b) Volume provider shows ≥ 30/mo in the site's target market (market/locale parameters
  come from the automation prompt) for the exact or close-variant query.
- (c) Named cluster support: the claim records the head term, its volume under (b), and the
  mechanical link (internal anchor / same intent family / hub relationship).
SerpAPI result counts NEVER satisfy this gate.

## Gate 8 — Mechanism match
The change type must be listed in the board item's `allowedFixTypes`, derived from its
diagnosis:

| Diagnosis | Allowed change types | Explicitly ineligible |
|---|---|---|
| `ctr` (pos ≤ 10, CTR below expected) | title, meta description, rich-result eligibility | H1-only, body-only |
| `position` (pos 11–30) | content depth, intent restructuring, internal links w/ descriptive anchors | metadata rephrasing if a prior title-meta change on this page scored flat/declined |
| `index` (not indexed / excluded) | Only the mechanism proved by a version 2 indexing evidence run: internal link, canonical, robots, sitemap, redirect, thin-render, or cooldown | new content; rewriting a live-indexable page merely because Google has not indexed it; any edit justified only by a provider error |
| `intent` (ranking for the wrong thing) | page copy rework to match SERP intent | metadata-only |
| `cannibalization` (multiple URLs for one query) | declared owner differentiation, misleading-anchor cleanup, or evidence-backed duplicate-intent consolidation | new pages; broad anchor deletion; changes without one owner URL |
| `authority` (pos 31+ everywhere, healthy on-page) | none on-page — route to OFFPAGE | any on-page edit "just in case" |

## Gate 9 — New pages
A new page or redirect requires ALL of: Gate 7 passed via (b); no existing page can be
adapted to the intent; total new pages in the trailing 7 days < 2; and the content standard:
the page must answer its query with verifiable facts a searcher came for. Comparison pages
must contain real, sourced facts (pricing, features, delivery model, who it's for) about
EVERY compared product, with a visible last-reviewed date. Placeholder rows ("check
whether…", "confirm if…") are banned. If real facts can't be researched within the run, the
page does not ship. Third-party "X vs Y" pages where neither product is ours additionally
require Gate 7(b) explicitly for the exact query.

## Gate 10 — Tactic history
If `tacticStats[changeType]` shows ≥ 5 shipped with 0 improved, that change type is frozen
until a STRATEGY run reviews it. Use a different mechanism, route, or forward-motion lane.

## Gate 11 — Ceremony budget
One implementation commit + one deploy, exactly. The implementation commit must include the
claim closeout, route cooldown, and tracker/ledger entry, using explicit
`pending-final-response` placeholders for commit/deployment/live-proof/IndexNow values that
cannot be known until after push. If the plan needs another commit or deploy, the change is
too big for one ACT run — ship the smallest gated slice or use REMEDIATE when the owner has
explicitly authorized an existing-content batch. After production proof, the ephemeral receipt
must pass `scripts/validate-act-closeout.mjs`; repository placeholders never count as proof.
