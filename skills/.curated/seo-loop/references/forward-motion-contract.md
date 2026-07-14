# Forward-motion contract

Every ACT run appends one object to `tracker.forwardMotionContracts`. This file is the
single source of truth for its shape and completion rules.

```jsonc
{
  "version": 2,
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
    "mutationClass": "repository-write",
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
- Every new action uses contract `version: 2` and declares exactly one `mutationClass`:
  - `repository-write` changes only the repository/site. It must not claim an external
    submission, send, publication, or third-party listing going live. Production deployment
    and live-site verification remain valid repository proof.
  - `draft` prepares an owner-review artifact without acting externally. Its evidence results
    and proof must not claim that the drafted action was sent, submitted, published, or live.
  - `external-write` mutates a third-party system. It always requires action-time approval
    evidence on the contract date: `kind: "owner-action-approval"`, an owner/user source, a
    full ISO timestamp, and `result: "approved"`.
- `type` remains a descriptive label and never determines approval. Classify the mutation
  boundary explicitly with `mutationClass`.
- Version 1 entries are immutable history and remain valid without `mutationClass`. The latest
  tracker entry must be version 2, so every new ACT record uses the explicit boundary.
- `no-op` forbids `meaningfulAction` and requires all six lanes to be `exhausted` with
  evidence. An owner or provider block in one lane cannot justify a full no-op.
- Tracker-only edits, repeated blocker notes, and cosmetic changes are not meaningful actions.
- `local` and `localSEO` are invalid broad blocker names; use `gbpProviderAccess` for the
  provider-specific hold and continue evidenced local website work.
- Validate before closeout:
  `node "$HOME/.codex/skills/seo-loop/scripts/validate-forward-motion.mjs" docs/seo-loop/tracker.json`
