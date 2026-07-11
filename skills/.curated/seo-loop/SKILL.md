---
name: seo-loop
description: "Project-agnostic SEO growth loop v2 with four run modes: MEASURE (weekly GSC trajectory, attribution of past changes, opportunity board), ACT (daily, at most one gated on-page change with commit/deploy/live proof), OFFPAGE (citations, directories, linkable-asset and outreach drafts — drafts only), and STRATEGY (monthly pace-to-goal verdict, prune/consolidate proposals, escalation). Use when an automation or user invokes $seo-loop in any mode, asks for the SEO loop v2, evidence-backed organic click growth, SEO attribution/outcomes, an SEO opportunity board, or migration from the v1 seo-growth-loop."
---

# SEO Loop v2

## Overview

One shared policy for growing qualified organic clicks on any project's public site. All
gates and run behavior live HERE — automation prompts only pass parameters (site, repo,
branch, goal, protected paths, mode). If an automation prompt conflicts with this skill,
this skill wins; report the conflict.

Design principles (from the v1 post-mortems in `references/lessons.md`):
1. A loop that can't see clicks may not create content.
2. Attribution is a first-class run type — every shipped change gets a before/after verdict.
3. Act daily at most; measure weekly; decide monthly. Never hourly.
4. **A gate-blocked no-ship is a successful PASS. Shipping a change that fails a gate is a
   FAIL even if it deploys cleanly.**
5. Match the fix to the diagnosis (CTR gap → snippet-facing; position gap → content/links;
   authority gap → off-page).
6. Demand is a pass/fail gate, not a scored dimension. Self-echo queries are not demand.
7. On-page saturates; off-page (GBP, citations, links, assets) is in scope, drafts-only.
   For local businesses, citation/outreach/off-page drafting waits until GBP is resolved or
   explicitly waived by the owner.
8. One implementation commit, one deploy per ACT run. Bookkeeping never redeploys.
9. Every report states pace-to-goal. Flat trajectory eventually forces owner escalation.
10. Owner-action blockers are holding states. If the only blocker is owner work already in
    progress (for example GBP verification) and no measurement repair remains, do not
    create repeated tracker-only churn. Report the hold, keep MEASURE/STRATEGY useful, and
    move on to other non-conflicting work outside this skill until the owner records
    resolution or a waiver.

## Modes

The invoking prompt names one mode. Read `references/run-modes.md` for the full spec of the
mode you are running, and `references/gates.md` before any ACT run.

| Mode | Cadence | Edits source? | Deploys? | Purpose |
|---|---|---|---|---|
| MEASURE | weekly | no | no | trajectory, attribution, opportunity board, provider health |
| ACT | daily | at most one change | one | ship one gated improvement from the board, or no-ship |
| OFFPAGE | 2–3×/week | no app source | no | citation/directory/outreach/asset DRAFTS for owner approval |
| STRATEGY | monthly | no | no | pace verdict, prune plan, tactic review, escalation |

## Boot sequence (every run, every mode)

1. Verify `pwd`, branch, `git status --short --branch`, recent commits, and fetch origin.
   Base work on the fetched origin branch named in the prompt. Never touch protected paths.
2. Read repo `AGENTS.md` if present, `~/.codex/standards/CODING-STANDARDS.md`,
   `~/.codex/lessons.md` when present, and the project memory files named in the prompt.
3. Run the shared search-env check (never print secrets):
   ```bash
   node "$HOME/.codex/skills/seo-loop/scripts/search-env.mjs" --check --mode "<MEASURE|ACT|OFFPAGE|STRATEGY>"
   ```
   The JSON reports `gsc`, `volume`, and `serp` independently and exits non-zero when the
   selected mode lacks a required provider. Treat missing providers as explicit gates;
   never infer readiness from a different provider being configured.
4. Bootstrap/migrate the v2 tracker (idempotent; migrates a v1 tracker if found):
   ```bash
   node "$HOME/.codex/skills/seo-loop/scripts/bootstrap-v2.mjs" --site-url "<SITE_URL>" --goal "<GOAL>"
   ```
5. Read `docs/seo-loop/tracker.json`. Check `bootstrapContract` (see below) and
   `pauseActEdits`. Check `activeClaims` — never touch files claimed by a non-stale claim.
6. Evidence order for demand/performance: GSC for the exact property → the built-in
   DataForSEO volume capability, always using the target market/locale parameters supplied by the
   automation prompt → SerpAPI for SERP shape ONLY (result counts are never volume) →
   source/live-route proof. Before using GSC, confirm the property matches the site URL; if
   credentials resolve to a different property, say so and treat GSC as unavailable.
   An alternate volume provider requires an explicit equivalent adapter and capability check;
   its credentials alone do not satisfy the built-in `volume` gate.

## Bootstrap contract

`tracker.bootstrapContract` lists required items: `gscVerified`, `sitemapSubmitted`,
`volumeProviderConfigured`, `analyticsPresent`, `baselineRecorded`, and `gbpResolved`
(required when `tracker.isLocalBusiness` is true; "resolved" = created+verified OR owner
waiver recorded). Each item is `true`, `false`, or a dated waiver string.

**While any required item is `false`: ACT runs may only do measurement-repair work** (fixing
GSC access, sitemap submission, analytics, provider auth). No content, metadata, page, or
copy changes. Report the failing item(s) plainly. Contract items are verified and flipped by
MEASURE step 0 (see run-modes.md), and an ACT measurement-repair run may flip an item it has
just repaired, using the same per-item evidence definitions. `gbpResolved` may only be
flipped by owner action or an owner waiver — the owner records a waiver by setting the item
to a dated string such as `"waived 2026-07-02: online-only business"` in the tracker. MEASURE/STRATEGY run normally with
whatever evidence exists. For local businesses with `gbpResolved: false`, OFFPAGE may only
record/report the owner GBP/Bing Places action and local-pack gap; it must not draft
citations, outreach, or listing submissions until GBP is created+verified or an owner waiver
is recorded.

If `gbpResolved` is the only failing item and the tracker, project memory, or owner says the
owner is already resolving it, treat the site as on **GBP hold**. Do not repeat a
same-state ACT/OFFPAGE tracker+ledger entry just to prove the blocker again. A run may exit
as `PASS owner-hold no-op` with no commit when it has verified that no state changed and no
measurement repair is available. The next useful work is MEASURE/STRATEGY, measurement
repair if a provider breaks, or unrelated non-SEO product work outside this skill.

## Universal rules

- Exact-stage only intended files; inspect the staged diff for unrelated changes and secrets.
- Conventional Commits. ACT: one implementation commit total. That commit includes the code,
  claim closeout, route cooldown, and ledger/tracker entry with explicit
  `pending-final-response` placeholders for values that cannot be known until after push
  (commit SHA, production deployment, live proof, and IndexNow result). Push, wait production
  Ready, run live custom-domain proof, run IndexNow for changed public URLs, and report the
  final values in the final response and next MEASURE/outcome ledger. Do not create a
  post-deploy closeout commit and do not redeploy bookkeeping.
- Every mode commits AND pushes its tracker/ledger/draft changes to the target branch before
  finishing — the run environment is ephemeral and unpushed work is lost. If GBP hold or
  another owner-action hold creates no tracker/ledger/draft change, finish with no commit
  and report `files changed: none`. For non-ACT modes,
  "no deploys" means: no app-source changes and never wait on or verify a deployment; until
  the deploy platform is configured to skip builds for commits confined to `docs/seo-loop/**`
  (a maintenance board item seeded by MEASURE step 0), docs pushes may trigger builds and
  that is acceptable — never add extra commits or hold back pushes to avoid it.
- Never fabricate provider data. Record numeric `serpApiSearches` per run; explain zero.
- Do not print secrets, raw env values, private provider payloads, or customer data.
- Do not touch billing, auth, payments, admin flows, customer records, live DB state, or
  external provider settings. OFFPAGE never sends anything externally — drafts only.
- Scaled-content bans: no fake reviews, copied content, fake schema, doorway pages, cloaking,
  link spam, impersonation, misleading competitor claims, or thin templated pages. Comparison
  pages must state real sourced facts about every compared product (see gates.md, Gate 9).
- Behavior preservation: list intended behaviors preserved, the intentional SEO change,
  evidence, skipped checks, residual risk, and a 0–100 confidence score in every ACT report.

## Final report (every mode)

Start with `PASS` or `FAIL`. Always include the trajectory line:
`clicks28d <X> / goal <Y> / pace <verdict>` (use the latest tracker trajectory entry; if
none exists yet, say so). Then the mode-specific sections from `references/run-modes.md`.
A no-ship ACT run reports PASS + the blocking gate. Never invent work to look active.
