# Tracker schema — docs/seo-loop/tracker.json

Created/migrated by `scripts/bootstrap-v2.mjs` (idempotent). The v1 tracker
(`docs/seo-growth-loop-tracker.json`), if present, is migrated once: its completedRuns
are preserved under `legacy.completedRuns` (read-only history; MEASURE may attribute
against it) and it is left in place untouched.

```jsonc
{
  "version": 2,
  "siteUrl": "https://www.example.com",
  "goal": "100 organic Google clicks per 28 days",
  "isLocalBusiness": false,
  "pauseActEdits": false,

  "bootstrapContract": {
    "gscVerified": false,            // true | false | "waived YYYY-MM-DD: reason"
    "sitemapSubmitted": false,
    "volumeProviderConfigured": false,
    "analyticsPresent": false,
    "baselineRecorded": false,
    "gbpResolved": false             // required only when isLocalBusiness
  },

  "baseline": { "date": null, "clicks28d": null, "impressions28d": null, "indexedApprox": null },

  "trajectory": [
    { "date": "", "gscDataDate": "", "clicks28d": 0, "impressions28d": 0, "ctr": 0,
      "avgPosition": 0, "clicks7d": 0, "paceToGoal": "" }
  ],

  "opportunityBoard": [
    { "id": "", "url": "", "query": "", "diagnosis": "ctr|position|index|intent|authority",
      "evidence": { "impressions28d": 0, "clicks28d": 0, "avgPos": 0, "volume": null,
                    "volumeSource": "" },
      "allowedFixTypes": [], "score": 0, "addedBy": "measure-YYYY-MM-DD", "notes": "" }
  ],

  "outcomes": [
    { "runId": "", "url": "", "query": "", "changeType": "title-meta",
      "changeDate": "", "before": { "pos": 0, "ctr": 0, "clicks": 0, "impressions": 0 },
      "after":  { "pos": 0, "ctr": 0, "clicks": 0, "impressions": 0 },
      "window": "14d/14d", "verdict": "improved|flat|declined" }
  ],

  "tacticStats": {
    "title-meta":     { "shipped": 0, "improved": 0, "flat": 0, "declined": 0, "frozen": false },
    "content-depth":  { "shipped": 0, "improved": 0, "flat": 0, "declined": 0, "frozen": false },
    "internal-links": { "shipped": 0, "improved": 0, "flat": 0, "declined": 0, "frozen": false },
    "indexability":   { "shipped": 0, "improved": 0, "flat": 0, "declined": 0, "frozen": false },
    "new-page":       { "shipped": 0, "improved": 0, "flat": 0, "declined": 0, "frozen": false },
    "schema":         { "shipped": 0, "improved": 0, "flat": 0, "declined": 0, "frozen": false }
  },

  "routeCooldowns": { "/example-route": "2026-07-23" },

  "providerHealth": {
    "gsc":        { "consecutiveFailures": 0, "status": "ok" },
    "dataforseo": { "consecutiveFailures": 0, "status": "ok" },
    "serpapi":    { "consecutiveFailures": 0, "status": "ok" },
    "pagespeed":  { "consecutiveFailures": 0, "status": "ok" },
    "analytics":  { "consecutiveFailures": 0, "status": "ok" },
    "indexnow":   { "consecutiveFailures": 0, "status": "ok" }
  },

  "localPack": [ { "query": "", "date": "", "packPresent": false, "weIn": false } ],

  "offpageQueue": [
    { "id": "", "type": "citation|outreach|asset|mention|gbp", "target": "",
      "status": "queued|drafted|awaiting-owner|approved|done|rejected",
      "artifact": "docs/seo-loop/offpage/....md", "notes": "" }
  ],

  "activeClaims": [],
  "completedRuns": [],
  "blockedRuns": [],
  "abandonedRuns": [],
  "cleanupRequired": [],

  "legacy": { "migratedFrom": "docs/seo-growth-loop-tracker.json", "migratedAt": "",
              "completedRuns": [] }
}
```

Rules:
- `completedRuns` entries must include `changeType` (a `tacticStats` key), `gscDataDate`,
  `url`, `query`, and deployment/live-proof fields. During an ACT implementation commit,
  values that cannot be known until after push (commit SHA, deployment id, live-proof
  summary, IndexNow result) may be the explicit string `pending-final-response`. The final
  ACT response and next MEASURE/outcome ledger carry the actual values; do not create a
  post-deploy commit solely to replace placeholders.
- Only MEASURE writes `trajectory`, `outcomes`, `tacticStats` rollups, `opportunityBoard`,
  `providerHealth`, `localPack`. Only ACT writes claims/runs/cooldowns. Only STRATEGY (or
  the owner) writes `pauseActEdits` and prune proposals. OFFPAGE writes `offpageQueue`.
- Keep the ledger (`docs/seo-loop/ledger.html`) newest-first, one entry per recorded run,
  linking the tracker runId. A `PASS owner-hold no-op` with no tracker change does not need
  a ledger entry.
