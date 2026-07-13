# Forward-motion contract

Every ACT run appends one object to `tracker.forwardMotionContracts`. This file is the
single source of truth for its shape and completion rules.

```jsonc
{
  "version": 1,
  "runId": "act-YYYYMMDD-slug",
  "date": "YYYY-MM-DD",
  "blockedLanes": [
    { "lane": "gbpProviderAccess", "reason": "GBP verification pending",
      "evidence": [
        { "kind": "provider-state", "source": "owner-confirmed tracker state",
          "observedAt": "YYYY-MM-DD", "result": "verification pending" }
      ],
      "parkedUntil": "state changes" }
  ],
  "lanes": {
    "onPage": { "status": "completed|exhausted", "evidence": [
      { "kind": "cooldown-check", "source": "tracker.routeCooldowns",
        "observedAt": "YYYY-MM-DD", "result": "all eligible routes cooling" }
    ] },
    "technical": { "status": "completed|exhausted", "evidence": [
      { "kind": "test", "source": "sitemap uniqueness validator",
        "observedAt": "YYYY-MM-DDTHH:mm:ss.sssZ", "result": "passed",
        "artifact": "docs/seo-loop/indexing/example.json" }
    ] },
    "internalLinks": { "status": "completed|exhausted", "evidence": [
      { "kind": "source-review", "source": "public hub route",
        "observedAt": "YYYY-MM-DD", "result": "published child link verified" }
    ] },
    "contentRefresh": { "status": "completed|exhausted", "evidence": [
      { "kind": "crawl-date", "source": "Search Console exact property",
        "observedAt": "YYYY-MM-DDTHH:mm:ss.sssZ", "result": "fresh crawl not yet available" }
    ] },
    "authority": { "status": "completed|exhausted", "evidence": [
      { "kind": "provider-audit", "source": "backlink provider",
        "observedAt": "YYYY-MM-DDTHH:mm:ss.sssZ", "result": "prospects recorded" }
    ] },
    "measurementRepair": { "status": "completed|exhausted", "evidence": [
      { "kind": "exact-property-audit", "source": "Search Console exact property",
        "observedAt": "YYYY-MM-DDTHH:mm:ss.sssZ", "result": "snapshot completed" }
    ] }
  },
  "meaningfulAction": {
    "lane": "internalLinks",
    "type": "internal-links",
    "target": "https://www.example.com/page",
    "expectedEffect": "Improve relevance and discovery for the evidenced query",
    "evidence": [
      { "kind": "search-performance", "source": "Search Console exact property",
        "observedAt": "YYYY-MM-DDTHH:mm:ss.sssZ", "result": "eligible opportunity" },
      { "kind": "live-page", "source": "production custom domain",
        "observedAt": "YYYY-MM-DDTHH:mm:ss.sssZ", "result": "indexable" }
    ],
    "proof": ["commit SHA", "production URL", "live verification"]
  },
  "outcome": "shipped|drafted|repaired|no-op"
}
```

Rules:

- The six lane keys are exhaustive and must always be present.
- Every blocked lane, lane check, and meaningful action uses a non-empty evidence array.
  Each evidence object requires `kind`, `source`, ISO `observedAt`, and `result`; `artifact`
  is optional. A prose string is not executable evidence.
- Every lane is `completed` or `exhausted` and has valid evidence. A blocked candidate
  is evidence within its lane, not permission to omit other lanes.
- `shipped`, `drafted`, and `repaired` require `meaningfulAction`. Its lane must be marked
  `completed`; target, expected effect, evidence, and proof must be non-empty.
- `no-op` forbids `meaningfulAction` and requires all six lanes to be `exhausted` with
  evidence. An owner or provider block in one lane cannot justify a full no-op.
- Tracker-only edits, repeated blocker notes, and cosmetic changes are not meaningful actions.
- `local` and `localSEO` are invalid broad blocker names; use `gbpProviderAccess` for the
  provider-specific hold and continue evidenced local website work.
- Search Console request indexing, sitemap submission, IndexNow, directory/profile
  submission, outreach sends, and disavow upload require an action-time approval evidence
  object dated on the contract date: `kind: "owner-action-approval"`, an owner/user source,
  a full ISO timestamp, and `result: "approved"`. Drafts do not require approval.
- Validate before closeout:
  `node "$HOME/.codex/skills/seo-loop/scripts/validate-forward-motion.mjs" docs/seo-loop/tracker.json`
