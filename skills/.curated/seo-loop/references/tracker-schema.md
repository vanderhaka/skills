# Tracker schema — docs/seo-loop/tracker.json

Created/migrated by `scripts/bootstrap-v2.mjs` (idempotent). The v1 tracker
(`docs/seo-growth-loop-tracker.json`), if present, is migrated once: its completedRuns
are preserved under `legacy.completedRuns` (read-only history; MEASURE may attribute
against it) and it is left in place untouched.

```jsonc
{
  "version": 2,
  "siteUrl": "https://www.example.com",
  "searchConsoleProperty": "sc-domain:example.com",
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
      "avgPosition": 0, "cohortVersion": 1,
      "measurementSource": {
        "version": 1, "provider": "gsc", "property": "sc-domain:example.com",
        "measuredAt": "",
        "proof": { "verifiedProperty": "sc-domain:example.com", "verifiedAt": "",
                   "result": "success", "rowCount": 0 }
      },
      "cohorts": {
        "recent14":  { "startDate": "", "endDate": "", "clicks": 0, "impressions": 0,
                       "ctr": 0, "avgPosition": 0 },
        "previous14": { "startDate": "", "endDate": "", "clicks": 0, "impressions": 0,
                        "ctr": 0, "avgPosition": 0 },
        "recent28":  { "startDate": "", "endDate": "", "clicks": 0, "impressions": 0,
                       "ctr": 0, "avgPosition": 0 },
        "previous28": { "startDate": "", "endDate": "", "clicks": 0, "impressions": 0,
                        "ctr": 0, "avgPosition": 0 }
      }, "paceToGoal": "" }
  ],

  "opportunityBoard": [
    { "id": "", "url": "", "query": "", "diagnosis": "ctr|position|index|intent|cannibalization|authority",
      "evidence": { "impressions28d": 0, "clicks28d": 0, "avgPos": 0, "volume": null,
                    "volumeSource": "" },
      "allowedFixTypes": [], "indexEvidenceRunId": null,
      "queryOwnership": null, "score": 0, "addedBy": "measure-YYYY-MM-DD", "notes": "" }
  ],

  "outcomes": [
    { "runId": "", "url": "", "query": "", "changeType": "title-meta",
      "changeDate": "", "before": { "pos": 0, "ctr": 0, "clicks": 0, "impressions": 0 },
      "after":  { "pos": 0, "ctr": 0, "clicks": 0, "impressions": 0 },
      "windowVersion": 1, "window": {
        "dataDate": "", "before14": { "startDate": "", "endDate": "" },
        "after14": { "startDate": "", "endDate": "" }
      }, "verdict": "improved|flat|declined" }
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
    "gsc":        { "consecutiveFailures": 0, "status": "unknown" },
    "dataforseo": { "consecutiveFailures": 0, "status": "unknown" },
    "serpapi":    { "consecutiveFailures": 0, "status": "unknown" },
    "pagespeed":  { "consecutiveFailures": 0, "status": "unknown" },
    "analytics":  { "consecutiveFailures": 0, "status": "unknown" },
    "indexnow":   { "consecutiveFailures": 0, "status": "unknown" }
  },

  "providerEvidence": {
    "gsc": {
      "expectedProperty": "sc-domain:example.com",
      "verifiedProperty": null,
      "verifiedAt": null,
      "result": "unknown|success|failure",
      "rowCount": null
    }
  },

  "localPack": [ { "query": "", "date": "", "packPresent": false, "weIn": false } ],

  "offpageQueue": [
    { "id": "", "type": "citation|outreach|asset|mention|gbp", "target": "",
      "destination": "https://www.example.com/service", "mechanism": "eligible-directory",
      "dedupeKey": "example.com|eligible-directory|/service",
      "ownerPrerequisite": "Approve public business details and submission",
      "nextAction": "Review the prepared submission",
      "linkAttributeEvidence": "unknown|verified",
      "status": "queued|drafted|awaiting-owner|approved|submitted|live|rejected",
      "observedUrl": null,
      "artifact": "docs/seo-loop/offpage/....md", "notes": "" }
  ],

  "activeClaims": [],
  "completedRuns": [],
  "blockedRuns": [],
  "abandonedRuns": [],
  "cleanupRequired": [],
  "forwardMotionContracts": [], // one validated contract per ACT run
  "evidenceContracts": [],      // validated indexing/authority snapshots when those branches run
  "remediationContracts": [],   // explicit existing-content batches, max 30 routes

  "legacy": { "migratedFrom": "docs/seo-growth-loop-tracker.json", "migratedAt": "",
              "completedRuns": [] }
}
```

Rules:
- `forwardMotionContracts` follows `references/forward-motion-contract.md`; validate it before
  every ACT closeout with `scripts/validate-forward-motion.mjs`.
- `evidenceContracts` follows `references/indexing-authority-evidence.md`. When a run records
  URL Inspection or backlink/referring-domain evidence, validate it with
  `scripts/validate-evidence-contract.mjs` before closeout. An empty array is valid when neither
  branch ran.
- Cannibalization and index board items pass `scripts/validate-opportunity-contract.mjs`.
- `remediationContracts` passes `scripts/validate-remediation-contract.mjs`. REMEDIATE writes
  only explicitly authorized existing-page batches and their route cooldowns.
- `searchConsoleProperty` is the expected property derived from `siteUrl`. It does not prove API
  access. `gscVerified` becomes usable only when `providerEvidence.gsc` records the same expected
  and verified property, a valid timestamp, `result: "success"`, and a non-negative row count.
  Zero rows is valid property proof. Proof freshness and fixed cohort boundaries follow
  `references/measurement-evidence.md`; waivers never count as GSC or volume demand evidence.
- Every new MEASURE trajectory entry must carry the versioned measurement source from
  `references/measurement-evidence.md` and pass `scripts/validate-measure-contract.mjs`.
  Legacy entries remain readable; do not retrofit invented cohort or source values into them.
- `completedRuns` entries must include `changeType` (a `tacticStats` key), `gscDataDate`,
  `url`, `query`, and deployment/live-proof fields. During an ACT implementation commit,
  values that cannot be known until after push (commit SHA, deployment id, live-proof
  summary, IndexNow result) may be the explicit string `pending-final-response`. The final
  ACT response and next MEASURE/outcome ledger carry the actual values; do not create a
  post-deploy commit solely to replace placeholders.
- Only MEASURE writes `trajectory`, `outcomes`, `tacticStats` rollups, `opportunityBoard`,
  `providerHealth`, `localPack`. ACT writes one claim/run/cooldown; REMEDIATE writes one
  remediation contract plus its route cooldowns. Only STRATEGY (or
  the owner) writes `pauseActEdits` and prune proposals. OFFPAGE writes `offpageQueue`.
- Keep the ledger (`docs/seo-loop/ledger.html`) newest-first, one entry per recorded run,
  linking the tracker runId. Do not add duplicate entries for an unchanged lane-specific
  owner hold; record the meaningful action completed in an unaffected lane instead. A rare
  full no-op records the forward-motion lanes checked and why each was exhausted.
