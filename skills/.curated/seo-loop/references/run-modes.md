# Run mode specs

All modes: boot sequence from SKILL.md first. All tracker writes go to
`docs/seo-loop/tracker.json` + a newest-first entry in `docs/seo-loop/ledger.html`.
Commit tracker/ledger updates with `docs(seo): …` and **push them to the target branch
before finishing** — the run environment is ephemeral and unpushed work is lost. These
commits must not trigger re-verification cycles or extra bookkeeping commits.

Exception: an unchanged owner-action hold does not need another tracker/ledger entry. The
hold applies only to its lane; continue work from unaffected lanes.

---

## MEASURE (weekly) — the loop's eyes. No source edits, no deploys.

0. **Contract verification.** For each `bootstrapContract` item that is `false`, attempt
   verification and set it `true` with a dated evidence note in the tracker:
   - `gscVerified`: an API query for the exact property succeeds AND the verified property
     matches `tracker.searchConsoleProperty`, derived from `siteUrl` (a valid zero-row response
     still proves access; a different property on the same credentials does NOT count;
     credential presence alone is not verification). Record expected property, verified
     property, verification time, and provider result.
   - `sitemapSubmitted`: the sitemap is listed in GSC's sitemaps. If it is missing, record
     the exact owner/provider action; do not submit or mutate provider state in MEASURE.
   - `volumeProviderConfigured`: one successful volume-provider call using the market
     parameters from the automation prompt.
   - `analyticsPresent`: the analytics script is present in the live page source.
   - `baselineRecorded`: write `tracker.baseline` from the current GSC 28d snapshot plus an
     approximate indexed-URL estimate.
   - `gbpResolved`: never flipped by MEASURE — owner action or owner waiver only; report
     its status.
   Also seed (once) a maintenance board item to configure the deploy platform to skip
   builds for commits confined to `docs/seo-loop/**` (e.g. a Vercel `ignoreCommand`), to be
   shipped by a normal gated ACT run.
1. **Trajectory.** Pull GSC for the exact property: 28-day and latest-7-day clicks,
   impressions, CTR, average position; top 20 queries and pages. Append to
   `tracker.trajectory` with `paceToGoal` (e.g. "14/100 clicks28d, +2 vs last week, on pace:
   no"). Label GSC freshness (data date). If GSC is unavailable, record that as the
   trajectory entry — never substitute another metric silently.
2. **Attribution.** For every `completedRuns` entry ≥ 17 days old with no `outcomes` entry:
   pull the target page/query's GSC position, CTR, impressions, clicks for the 14 days
   before the change date vs the 14 days after it — the after window must be fully covered
   by available data (requires `gscDataDate ≥ changeDate + 14`; if not yet satisfied, defer
   the entry to next week rather than scoring a short window). Write an `outcomes` entry
   with `verdict: improved | flat | declined` (improved = position better by ≥ 2 OR CTR up
   ≥ 25% relative OR clicks up with stable impressions; declined = the reverse; else flat).
   Update only the verdict counters in `tacticStats[changeType]` (improved/flat/declined) —
   never `shipped`, which ACT owns.
   **Backfill:** for any `completedRuns` entry still holding `pending-final-response`
   placeholders, resolve the real values from `git log` on the target branch and that run's
   ledger entry, then replace the placeholders; mark an entry older than 14 days that cannot
   be resolved as `proof-unrecoverable`.
3. **Opportunity board.** Rebuild `tracker.opportunityBoard` from evidence:
   - CTR gaps: queries at position ≤ 10 with CTR below the expected curve for that
     position. Reference curve (approximate organic CTR): pos 1 ≈ 27%, pos 2 ≈ 15%,
     pos 3 ≈ 10%, pos 4 ≈ 7%, pos 5 ≈ 5%, pos 6–10 ≈ 2–4%. Flag as a `ctr` opportunity
     when observed CTR < 50% of expected with ≥ 50 impressions/28d.
   - Movers: pages/queries at position 11–30 with impressions.
   - Index coverage: GSC-excluded URLs worth ranking; sitemap-vs-index gaps. Keep Google's
     indexed-version state separate from live indexability. A provider error is missing
     evidence and never a page diagnosis.
     (`site:` estimate only as a rough cross-check, labeled approximate).
   - Cannibalization: two URLs alternating on one query.
   - Decay: pages whose clicks/position dropped vs the prior period.
   Diagnose each item (`ctr|position|index|intent|authority`) and set `allowedFixTypes`
   per gates.md Gate 8. Set `score` for ranking (demand-passed items only). Authority items
   route to the OFFPAGE queue, not the ACT board.
4. **Provider health.** Ping each configured provider once. Increment
   `providerHealth[x].consecutiveFailures` on failure; at 3, set `status: "dead"`, add a
   maintenance item to the board, and stop calling it in ACT/OFFPAGE until repaired.
5. **Local presence** (if `isLocalBusiness`): for each money query, record whether a local
   pack appears and whether we are in it (`tracker.localPack`).
6. **Report:** trajectory line, this week's outcome verdicts with tactic rollup, board top 5
   with diagnoses, provider health, local-pack status, and the single most important thing
   the owner should know.

## ACT (daily) — the loop's hands. At most one change.

1. Apply gates 1–5 (gates.md). Select the highest-scoring board item that passes 6–10. If
   the top route is cooling or locally blocked, continue down the board. If the board is
   empty or entirely stale/cooling, refresh MEASURE steps 1 and 3 once before no-ship.
2. Record before-evidence in a new active claim: exact URL, query, diagnosis, GSC numbers,
   volume evidence, chosen change type, expected metric to move, claimed files.
3. Implement the smallest fix matching `allowedFixTypes`. Focused tests (RED/GREEN where a
   testable signal exists), touched-file lint/format, typecheck/build as risk requires.
4. Before committing, set `routeCooldowns[route] = today + 21d`, increment
   `tacticStats[changeType].shipped`, and move the claim to `completedRuns` with
   `changeType`, `gscDataDate`, URL/query, and explicit `pending-final-response`
   placeholders for commit SHA, deployment, live proof, and any owner-approved submission result.
   Append and validate the run's `forwardMotionContracts` entry using
   `references/forward-motion-contract.md`. Contract validation is a commit gate.
5. One implementation commit → push → production Ready → live custom-domain proof (title/
   meta/H1/canonical/robots/schema as relevant). IndexNow, Search Console request indexing,
   directory/profile submissions, outreach sends, and disavow remain `awaiting-owner` unless
   the owner gives explicit action-time approval. Report final commit/deployment/live-proof and
   any approved-submission result in the final response and next MEASURE/outcome ledger. Do not
   create a post-deploy closeout commit.
6. If no current board item passes, use the forward-motion ladder from SKILL.md. Refresh
   MEASURE steps 1 and 3, evaluate other routes and tactics, then attempt one evidenced
   technical/indexing/internal-link maintenance action, one non-GBP OFFPAGE-style draft, or
   measurement repair. Never invent a candidate or make cosmetic churn. A no-op is valid
   only after recording why every ladder lane lacked a safe meaningful action.
   `gbpResolved: false` never causes a global no-ship. Skip only actions requiring GBP/Bing
   Places provider access. Local website SEO remains fully eligible when evidenced.
   Missing analytics also never causes a no-ship. Temporary GSC failure uses the degraded
   evidence path in Gate 1 rather than automatically freezing the site.
7. Report: PASS/FAIL, trajectory line, chosen item + diagnosis + fix type (or, for a rare
   no-op, every forward-motion lane checked), evidence used (GSC numbers, volume rows, serpApiSearches count), changed files,
   commits, deploy/live proof, external-action approval/result, cooldown set, skipped checks, residual risk,
   behavior-preservation confidence 0–100. Report owner holds as lane-specific and name the
   unaffected SEO work that continued.

## OFFPAGE (2–3×/week) — authority and presence. Drafts only. No app-source edits, no deploys.

For local businesses, check `tracker.bootstrapContract.gbpResolved`. If it is `false`, block
only GBP/Bing Places provider actions and directories that explicitly require verified GBP.
Continue local website content, local schema and internal-link opportunities through ACT,
plus local citations not requiring profile verification, national/industry directories,
linkable assets, unlinked mentions, and outreach. If the same GBP owner action is already
recorded, do not create another duplicate hold entry.

Work the `tracker.offpageQueue` (seeded by MEASURE/STRATEGY; add items as discovered).
Allowed actions, one or two per run, each producing an artifact under `docs/seo-loop/offpage/`:
1. **Citations/directories:** prepare a complete submission draft (business details, category,
   description, URL) for one relevant directory (software directories, alternativeto-style
   listings, local citations, industry directories). Record target, draft path, status
   `awaiting-owner`.
2. **Linkable-asset outreach:** draft a pitch (target site, contact page URL, personalized
   angle, asset link) for an existing asset (calculator, template, checklist, guide).
3. **Asset build:** if STRATEGY approved a new linkable asset, build it as a normal gated
   change — but hand it to the next ACT run via the board rather than deploying from OFFPAGE.
4. **Unlinked mentions:** search for brand mentions without links; queue outreach drafts.
5. **GBP/local:** prepare GBP posts/updates as drafts; record local-pack gaps.
**Hard rule: never send, submit, post, or email anything externally. Every artifact ends
`awaiting-owner`. Sending is the owner's click.** Report: queue state, drafts produced with
paths, and what the owner needs to approve.

## STRATEGY (monthly) — the loop's judgment. Owner-facing. No source edits.

1. **Pace verdict.** Trajectory vs goal. **Escalation rule:** if clicks28d has not improved
   ≥ 20% over the rolling 6 weeks AND ≥ 12 changes shipped in that window, set
   `tracker.pauseActEdits = true` and write a strategy-change proposal (off-page investment,
   content rework, prune, GBP, intent repositioning) stating exactly what decision the owner
   must make. ACT stays paused until the owner responds.
2. **Content inventory.** Indexed-but-zero-impression pages, near-duplicates, thin pages →
   a prune/consolidate proposal with a 301 map. **Owner-gated: propose, never delete.**
3. **Off-page review.** Citations live, links earned, assets promoted, local-pack presence
   per money query. Refill `offpageQueue`.
4. **Tactic review.** From `tacticStats`: unfreeze/retire change types, adjust board scoring
   emphasis, note what's actually working.
5. **Report:** one plain-English owner report — trajectory, verdict, top 3 recommendations
   with expected impact, decisions needed. Queue approved items to the board/offpageQueue.
