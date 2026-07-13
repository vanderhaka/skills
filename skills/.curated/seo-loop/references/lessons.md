# Why v2 looks like this — lessons from ~250 v1 runs

These rules were paid for by two real v1 loops (a consumer SaaS site and a local services
agency site) that ran hourly for weeks. Project specifics live in each automation prompt,
never in this skill; the failure patterns below are universal.

1. **One loop ran 116 times with Search Console never connected** (credentials resolved to a
   different property; honestly reported every run, never treated as a blocker). Result:
   ~110 templated pages, ~73% of the site unindexed, zero measured clicks. → Boot contract:
   a credential check never proves the exact property; without exact-property GSC or independent
   demand plus a live/indexability baseline, content changes remain blocked.
2. **The other loop ran ~130 times with GSC connected and clicks stayed flat** because no
   run ever measured the effect of a previous run. Ship-proof (deploy Ready, HTTP 200) was
   mistaken for outcome-proof. → Attribution is a first-class weekly step; tacticStats
   freeze tactics that never work.
3. **Hourly cadence + 2–3-day GSC lag = churn.** Every run in a day drew the same data
   snapshot, so runs converged on the same few pages (one page edited twice in a single
   day), destroying each experiment before Google could test it. → Daily ACT max, freshness
   gate, 21-day route cooldown.
4. **"Ship exactly one improvement when a safe candidate exists" read as "always ship".**
   Both loops shipped on 100% of runs; zero no-ship runs ever; candidate quality degraded to
   null-volume queries rather than declining to ship. → No-ship is PASS; gated shipping is
   FAIL.
5. **Demand as a scored dimension got laundered** (85–89/100 scores on keywords with null
   measured volume; SERP result counts used as a demand proxy; self-echo GSC queries chased
   — queries that only existed because the page contained that exact phrase). → Demand is
   pass/fail with a self-echo exclusion; result counts banned from the gate.
6. **Fixes didn't match diagnoses** (H1 edits shipped to fix CTR gaps at position ~6 — the
   H1 isn't in the SERP snippet). → Mechanism-match gate.
7. **Comparison pages shipped with zero facts about the compared products** ("check
   whether…" placeholder rows) — an unhelpful-content/doorway profile that plausibly caused
   the indexation collapse. → Content standard in Gate 9.
8. **The real bottlenecks sat outside the loop's scope**: no business profile while a local
   pack sat on the money query; zero backlink/citation/directory work ever shipped. →
   OFFPAGE mode exists; local-presence resolution is a boot item for local businesses.
9. **Ceremony ate the loop**: 3 commits + 2–3 deploys per run, bookkeeping commits recording
   the previous commit's SHA, 26min–3h40m runtimes, provider failures recorded on every run
   for weeks and never fixed. → Ceremony budget; provider 3-strikes rule.
10. **Policy embedded in a 1,500-word automation prompt still leaked and couldn't be fixed
    centrally.** → All policy in this skill; automation prompts carry parameters only
    (site, repo, branch, goal, market, protected paths).
