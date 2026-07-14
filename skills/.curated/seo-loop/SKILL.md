---
name: seo-loop
description: "Evidence-gated SEO growth loop with MEASURE, ACT, REMEDIATE, OFFPAGE, and STRATEGY branches. Use for comparable GSC measurement, one-change daily SEO, explicitly authorized batches of existing-page repairs, backlink/indexing evidence, draft-only authority work, monthly strategy, or migration from seo-growth-loop v1."
---

# SEO Loop v2

## Overview

One shared policy for growing qualified organic clicks on any project's public site. This
file routes each branch to its named authoritative reference; automation prompts only pass
parameters (site, repo, branch, goal, protected paths, mode). If an automation prompt
conflicts with this skill package, this package wins; report the conflict.

Design principles (from the v1 post-mortems in `references/lessons.md`):
1. Prefer exact-property click data, but a temporary measurement gap must not freeze all
   SEO work. A tightly scoped change may proceed when demand, indexability, live-page
   baseline, and an explicit expected outcome are independently evidenced; attribution is
   marked pending until measurement returns.
2. Attribution is a first-class run type — every shipped change gets a before/after verdict.
3. Act daily at most; measure weekly; decide monthly. Never hourly.
4. **Forward motion is mandatory, but unsafe or unsupported work is forbidden.** A blocked
   candidate is parked; it does not end the run. Continue through the forward-motion ladder
   until one meaningful eligible action ships or every safe lane is demonstrably exhausted.
5. Match the fix to the diagnosis (CTR gap → snippet-facing; position gap → content/links;
   authority gap → off-page).
6. Demand is a pass/fail gate, not a scored dimension. Self-echo queries are not demand.
7. On-page saturates; off-page (GBP, citations, links, assets) is in scope, drafts-only.
   Unresolved GBP blocks only actions that require GBP/Bing Places provider access. It never
   blocks evidence-backed local or national website work, including local service/location
   pages, local copy and keywords, local schema, local internal links, or local citations
   that do not require a verified provider profile.
8. One implementation commit, one deploy per ACT or REMEDIATE run. Bookkeeping never redeploys.
9. Every report states pace-to-goal. Flat trajectory eventually forces owner escalation.
10. Owner-action blockers are lane-specific holding states. Keep the affected lane on hold,
    avoid repeated tracker-only churn, and continue eligible SEO work in every unaffected lane.
11. This skill is client-portable. Never assume a single business model, provider, local
    presence state, or perfect measurement setup. Separate blockers by lane and preserve
    progress across local and national on-page, technical/indexing, internal linking,
    content refresh, non-GBP authority, and measurement-repair lanes.

## Forward-motion invariant

Read `references/forward-motion-contract.md` before every ACT run. It is the single source
of truth for the required evidence record and completion criterion.

Every ACT run uses this ordered ladder:
1. Ship the highest-value eligible on-page or technical opportunity.
2. If its route or tactic is blocked, park it and evaluate the next eligible route/tactic.
3. If the board is empty or stale, refresh MEASURE trajectory and opportunities in-run.
4. If no on-page candidate passes, complete one evidenced technical/indexing/internal-link
   maintenance item that can affect discovery, crawlability, relevance, or conversion from search.
5. If source changes are not justified, produce one useful non-GBP authority/outreach asset
   for owner review, or repair the measurement needed to unlock the next run.
6. A no-op is allowed only when all six lanes were checked and none has a safe meaningful
   action. Record those checks. Tracker-only churn, cosmetic copy edits, and invented content
   do not count as forward motion.

## Modes

The invoking prompt names one mode. Read `references/run-modes.md` for the full spec of the
mode you are running, and `references/gates.md` before any ACT run.

| Mode | Cadence | Edits source? | Deploys? | Purpose |
|---|---|---|---|---|
| MEASURE | weekly | no | no | trajectory, attribution, opportunity board, provider health |
| ACT | daily | at most one change | one | ship one meaningful eligible action using the forward-motion ladder |
| REMEDIATE | explicit owner request | existing pages only, max 30 | one | repair an evidence-ranked batch of current content without creating pages |
| OFFPAGE | 2–3×/week | no app source | no | citation/directory/outreach/asset DRAFTS for owner approval |
| STRATEGY | monthly | no | no | pace verdict, prune plan, tactic review, escalation |

## Boot sequence (every run, every mode)

1. Verify `pwd`, branch, `git status --short --branch`, recent commits, and fetch origin.
   Base work on the fetched origin branch named in the prompt. Never touch protected paths.
2. Read repo `AGENTS.md` if present, `~/.codex/standards/CODING-STANDARDS.md`,
   `~/.codex/lessons.md` when present, and the project memory files named in the prompt.
3. Run the shared search-env check (never print secrets):
   ```bash
   node "$HOME/.codex/skills/seo-loop/scripts/search-env.mjs" --check --mode "<MEASURE|ACT|REMEDIATE|OFFPAGE|STRATEGY>"
   ```
   The JSON reports `gsc`, `volume`, and `serp` independently. ACT is ready when exact-property
   GSC proof or verified volume capability exists; ACT and REMEDIATE share this demand gate;
   MEASURE, OFFPAGE, and STRATEGY remain
   runnable with lane-local holds. SERP shape is optional. Treat missing capabilities as holds
   only for work that needs them; never infer one capability from a different provider.
4. Bootstrap/migrate the v2 tracker (idempotent; migrates a v1 tracker if found):
   ```bash
   node "$HOME/.codex/skills/seo-loop/scripts/bootstrap-v2.mjs" --site-url "<SITE_URL>" --goal "<GOAL>"
   ```
5. Read `docs/seo-loop/tracker.json`. Check `bootstrapContract` (see below) and
   `pauseActEdits`. Check `activeClaims` — never touch files claimed by a non-stale claim.
6. Evidence order for demand/performance: GSC for the exact property → the built-in
   DataForSEO volume capability, always using the target market/locale parameters supplied by the
   automation prompt → SerpAPI for SERP shape ONLY (result counts are never volume) →
   source/live-route proof. Before using GSC, derive the expected property from `siteUrl`, store
   it in `tracker.searchConsoleProperty`, and confirm the API property matches it exactly. A
   credential-presence check is not property proof. `GOOGLE_GSC_SITE_URL` is a shared query
   default, not evidence that credentials are limited to that property. A successful current
   proof whose expected and verified properties both match the tracker property takes precedence
   over a different shared default; missing, failed, mismatched, future-dated, or expired proof
   keeps GSC unavailable. Before accepting stored GSC proof or running MEASURE, read
   `references/measurement-evidence.md`; it is the single source of truth for the eight-day
   freshness rule and fixed 14/28-day cohorts.
   An alternate volume provider requires an explicit equivalent adapter and capability check;
   its credentials alone do not satisfy the built-in `volume` gate.
7. If the run inspects URL index coverage, backlink/referring-domain evidence, or authority
   prospects, read `references/indexing-authority-evidence.md`. It is the single source of
   truth for state taxonomy, snapshot reliability, provider-envelope validation, mutation
   boundaries, and the completion criteria for those branches. Validate any recorded evidence
   contracts before closeout.
8. Before any build or provider-linked verification command, pass
   `scripts/validate-safe-execution.mjs`. Never inspect real env files with `cat`, `sed`,
   `rg`, or `grep`; never run verification with provider-mutation credentials loaded; and
   verify the exact linked hosting project when one exists.

## Bootstrap contract

`tracker.bootstrapContract` tracks readiness items: `gscVerified`, `sitemapSubmitted`,
`volumeProviderConfigured`, `analyticsPresent`, `baselineRecorded`, and `gbpResolved`.
Each item is `true`, `false`, or a dated waiver string. These are not all global ACT gates:
`analyticsPresent` is diagnostic only, and `gbpResolved` gates only actions requiring
GBP/Bing Places provider access—not local SEO performed on the website.

**Global ACT readiness requires a usable demand source, a submitted/discoverable sitemap,
and a recorded baseline.** Prefer exact GSC. If GSC is temporarily unavailable, ACT may
still ship one conservative change only when volume evidence passes Gate 7(b), the live URL
and indexability baseline are recorded, and the expected metric is explicit. Analytics
absence never blocks SEO changes. Stored GSC property proof must also be unexpired under
`references/measurement-evidence.md`. Report degraded measurement plainly. Contract items are verified and flipped by
MEASURE step 0 (see run-modes.md), and an ACT measurement-repair run may flip an item it has
just repaired, using the same per-item evidence definitions. `gbpResolved` may only be
flipped by owner action or an owner waiver — the owner records a waiver by setting the item
to a dated string such as `"waived 2026-07-02: online-only business"` in the tracker. MEASURE/STRATEGY run normally with
whatever evidence exists. For local businesses with `gbpResolved: false`, only GBP/Bing
Places work and submissions that require verified GBP are blocked. National directories,
industry citations, linkable assets, unlinked mentions, and outreach remain eligible.

If `gbpResolved` is false and the owner is already resolving it, treat only GBP/Bing Places
provider actions as on **GBP hold**. Do not repeat a same-state tracker entry. Continue with
the highest-value eligible local or national on-page candidate, technical work, or non-GBP
off-page candidate.

## Universal rules

- Exact-stage only intended files; inspect the staged diff for unrelated changes and secrets.
- Conventional Commits. ACT and REMEDIATE: one implementation commit total. That commit includes the code,
  claim closeout, route cooldown, and ledger/tracker entry with explicit
  `pending-final-response` placeholders for values that cannot be known until after push
  (commit SHA, production deployment, live proof, and any approved submission result). Push,
  wait production Ready, and run live custom-domain proof. IndexNow, Search Console request
  indexing, directory/profile submissions, outreach sends, and disavow require explicit
  action-time owner approval; otherwise record `awaiting-owner`. Report final values in the
  final response and next MEASURE/outcome ledger. Do not create a
  post-deploy closeout commit and do not redeploy bookkeeping. Validate the read-only closeout
  receipt with `scripts/validate-act-closeout.mjs` after live proof.
- Every mode commits AND pushes its tracker/ledger/draft changes to the target branch before
  finishing — the run environment is ephemeral and unpushed work is lost. If GBP hold or
  another owner-action hold creates no tracker/ledger/draft change, finish with no commit
  and report `files changed: none`. For non-ACT modes,
  "no deploys" means: no app-source changes and never wait on or verify a deployment; until
  the deploy platform is configured to skip builds for commits confined to `docs/seo-loop/**`
  (a maintenance board item seeded by MEASURE step 0), docs pushes may trigger builds and
  that is acceptable — never add extra commits or hold back pushes to avoid it.
- Never fabricate provider data. Record numeric `serpApiSearches` per run; explain zero.
- Do not print secrets, raw env values, private provider payloads, or customer data. Use only
  the redacted `search-env.mjs --check` interface; it never runs arbitrary child commands.
- Do not touch billing, auth, payments, admin flows, customer records, live DB state, or
  external provider settings. OFFPAGE never sends anything externally — drafts only. Approved
  external submissions and outreach run only through the explicit `$seo-offpage-execute` skill.
- Scaled-content bans: no fake reviews, copied content, fake schema, doorway pages, cloaking,
  link spam, impersonation, misleading competitor claims, or thin templated pages. Comparison
  pages must state real sourced facts about every compared product (see gates.md, Gate 9).
- Behavior preservation: list intended behaviors preserved, the intentional SEO change,
  evidence, skipped checks, residual risk, and a 0–100 confidence score in every ACT report.

## Final report (every mode)

Start with `PASS` or `FAIL`. Always include the trajectory line:
`clicks28d <X> / goal <Y> / pace <verdict>` (use the latest tracker trajectory entry; if
none exists yet, say so). Then the mode-specific sections from `references/run-modes.md`.
A rare no-op ACT report lists every forward-motion lane checked and why each lacked a safe,
meaningful action. Never invent work to look active and never let one blocked lane end the run.
