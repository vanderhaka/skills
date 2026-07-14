# Indexing and authority evidence contract

Read this reference whenever a run inspects URL index coverage, backlinks/referring domains,
or authority prospects. It is the single source of truth for these branches. Store detailed
rows in a dated artifact under `docs/seo-loop/`; append the compact contract below to
`tracker.evidenceContracts`.

## Shared boundary

- Provider work is read-only. Search Console request indexing, directory/profile submission,
  outreach sends, account creation, payment, redirects/noindex/consolidation, and disavow are
  owner-gated actions. Google's Indexing API is never used for ordinary marketing pages.
- A provider or owner block is parked in its lane. Continue with the next meaningful eligible
  website, internal-link, technical, measurement-repair, or non-GBP authority lane.
- `gbpResolved: false` blocks only work requiring GBP/Bing Places access. Evidence-backed local
  pages, local copy and keywords, local schema, local internal links, national work, and
  non-GBP citations remain eligible.
- Artifacts contain no credentials, raw private provider payloads, customer data, or invented
  success claims. A provider error is evidence failure, never a zero result.

New contracts use `version: 2`, a unique `runId`, an ISO `capturedAt`, a relative `artifact`
path under `docs/seo-loop/`, and `mutation: "read-only"`. Version 1 remains valid as immutable
history, but the latest contract of each kind must be version 2.

## Indexing contract

```jsonc
{
  "version": 2,
  "runId": "measure-YYYYMMDD-indexing",
  "kind": "indexing",
  "capturedAt": "YYYY-MM-DDTHH:mm:ss.sssZ",
  "mutation": "read-only",
  "artifact": "docs/seo-loop/indexing/<timestamp>.json",
  "siteUrl": "https://www.example.com",
  "exactProperty": "sc-domain:example.com",
  "sitemapUrl": "https://www.example.com/sitemap.xml",
  "scope": "priority|full",
  "candidateCount": 240,
  "completedCount": 240,
  "googleStates": {
    "indexed": 0,
    "unknown": 0,
    "discovered_not_indexed": 0,
    "crawled_not_indexed": 0,
    "canonicalized_elsewhere": 0,
    "soft_404": 0,
    "excluded": 0,
    "provider_error": 0
  },
  "liveIndexability": {
    "scope": "all|non-indexed-only|priority",
    "candidateCount": 240,
    "completedCount": 240,
    "states": {
      "indexable": 0,
      "blocked_robots": 0,
      "blocked_noindex": 0,
      "redirected": 0,
      "fetch_error": 0,
      "unknown": 0
    }
  },
  "priorityDecisionCount": 1,
  "priorityDecisions": [
    {
      "url": "https://www.example.com/commercial-page",
      "googleState": "crawled_not_indexed",
      "liveState": "indexable",
      "commercialPriority": "high",
      "demand": {
        "status": "evidenced",
        "query": "example service",
        "source": "gsc",
        "impressions28d": 120
      },
      "parentHub": {
        "status": "present",
        "url": "https://www.example.com/services"
      },
      "internalLinkStatus": "missing",
      "mechanism": "internal-link"
    }
  ],
  "reliability": {
    "concurrency": 4,
    "timeoutMs": 30000,
    "resumable": true,
    "atomic": true,
    "deterministic": true
  }
}
```

`indexable` is a live/source fact; `indexed` is a Search Console state. Never substitute one
for the other. The Google axis keeps unknown, discovered/crawled-not-indexed, canonicalized,
soft-404, excluded, and provider-error states distinct. The live axis separately records
indexable, robots/noindex, redirect, fetch-error, and unknown states. Store user-declared and
Google-selected canonicals separately in the detailed artifact. A Search Console full audit is
complete only when every current deduplicated canonical sitemap URL has exactly one Google state
and the Google-state sum equals `completedCount`. Live checks may cover all sitemap URLs, only
the non-indexed set, or a named priority set; their scope and counts must be explicit.

Recovery order is deterministic: provider/evidence retries, technical defects, commercial
pages, then supporting pages. Request indexing is an owner action after live indexability and
canonical proof; it is not an automated recovery step.

Every priority decision names the next mechanism: `internal-link`, `canonical`, `robots`,
`sitemap`, `redirect`, `thin-render`, `cooldown`, `owner-request-indexing`, or `none`. A live,
indexable, non-indexed priority URL cannot use `none`; the run must choose a repair, an
owner-gated request, or a dated cooldown. Demand evidence may be `null` only when the decision
records that no defensible demand signal was available.

## Authority contract

```jsonc
{
  "version": 2,
  "runId": "measure-YYYYMMDD-authority",
  "kind": "authority",
  "capturedAt": "YYYY-MM-DDTHH:mm:ss.sssZ",
  "mutation": "read-only",
  "artifact": "docs/seo-loop/backlinks/YYYY-MM.md",
  "target": "example.com",
  "provider": "dataforseo",
  "summary": {
    "rank": 0,
    "backlinks": 0,
    "referringDomains": 0,
    "referringMainDomains": 0,
    "brokenBacklinks": 0,
    "brokenPages": 0
  },
  "responseValidation": {
    "strictEnvelope": true,
    "explicitZeroShape": true
  },
  "prospectCount": 1,
  "prospects": [
    {
      "domain": "industry.example",
      "mechanism": "eligible-directory",
      "destination": "https://www.example.com/commercial-page",
      "relevanceEvidence": ["The directory lists this exact service category in the target market."],
      "dedupeKey": "industry.example|supplier-directory|/commercial-page",
      "ownerPrerequisite": "Approve the public business details and submission.",
      "nextAction": "Owner reviews the prepared directory submission.",
      "linkAttributeEvidence": "unknown",
      "status": "awaiting-owner"
    }
  ]
}
```

Validate HTTP, top-level, and task status before mapping results. A collection is a legitimate
zero only when the provider explicitly reports a zero count with `items: []` or its documented
zero-result equivalent; missing items, contradictory counts, mixed intersection targets, and
partial envelopes are malformed. Report backlinks, referring domains, and referring main
domains separately with the capture date. Small count movement is not an improvement claim
without comparable scope and enough time.

DataForSEO adapters should reuse or match the behavior of
`scripts/dataforseo-envelope.mjs`: outer and task status `20000`, task/result count agreement,
one expected result, and explicit collection zero handling. Its focused tests are the portable
provider-envelope fixtures; an adapter that bypasses equivalent checks cannot set
`strictEnvelope: true`.

Prospect artifacts require target domain, mechanism, destination page/asset, relevance
evidence, dedupe key, owner prerequisite, next action, link-attribute evidence, and lifecycle
status. Use `awaiting-owner`, `approved`, `submitted`, `live`, or `rejected` without collapsing
the states: approval is not submission, and submission is not a backlink. Only a prospect with
status `live`, `linkAttributeEvidence: "verified"`, and an observed URL counts as an acquired
link. Provider rank is secondary evidence, never the reason a prospect is relevant. Reject
paid-link offers, PBNs, bulk guest-post networks, irrelevant intersections, and destinations
under retain/consolidate review. Disavow is never automatic and is never proposed from provider
spam score alone.

## Completion criterion

The branch is complete only when its artifact exists, its matching contract passes
`scripts/validate-evidence-contract.mjs`, every provider error remains explicit, all external
actions remain owner-gated, and the next eligible forward-motion lane or dated recheck is named.

Validate before closeout:

```bash
node "$HOME/.codex/skills/seo-loop/scripts/validate-evidence-contract.mjs" docs/seo-loop/tracker.json
node "$HOME/.codex/skills/seo-loop/scripts/validate-opportunity-contract.mjs" docs/seo-loop/tracker.json
```
