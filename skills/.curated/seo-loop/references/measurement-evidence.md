# Measurement evidence contract

This file is the single source of truth for stored Search Console proof freshness and
MEASURE cohort boundaries.

## Exact-property proof freshness

Stored `providerEvidence.gsc` is usable only when the expected and verified properties
match `tracker.searchConsoleProperty`, `result` is `success`, `rowCount` is a non-negative
integer, and `verifiedAt` is a valid non-future ISO timestamp with a timezone. Zero rows is
valid proof.

Proof remains fresh through `verifiedAt + 8 × 24 hours`, giving a weekly MEASURE run one
day of scheduling grace. The exact expiry instant is valid; any later instant returns
`status: "proof-expired"`. `search-env.mjs` and `bootstrap-v2.mjs` share the same verifier
and expose only safe metadata: `maxAgeDays`, `asOf`, `expiresAt`, and a bounded reason.
`bootstrapContract.gscVerified: true` never overrides invalid, mismatched, future-dated,
or expired proof.

MEASURE attempts a fresh exact-property query every run and replaces the proof record,
including valid zero-row results. Expiry parks only GSC measurement and attribution. ACT
may still use its verified volume fallback under Gate 1; other safe lanes continue.

## Fixed trajectory cohorts

Anchor every window to the latest available GSC `dataDate`, never the automation run date.
Generate the inclusive ranges before querying:

```bash
node "$HOME/.codex/skills/seo-loop/scripts/measure-windows.mjs" \
  --data-date "<GSC_DATA_DATE>"
```

Query and record all four ranges separately:

- `recent14`: data date minus 13 days through the data date.
- `previous14`: the immediately preceding 14 days.
- `recent28`: data date minus 27 days through the data date.
- `previous28`: the immediately preceding 28 days.

Each cohort records `startDate`, `endDate`, `clicks`, `impressions`, `ctr`, and
`avgPosition`. New entries retain the top-level `clicks28d`, `impressions28d`, `ctr`, and
`avgPosition` fields as compatibility mirrors of `recent28`. Do not compare a latest
7-day window with a different rolling snapshot, use the run date as an anchor, or describe
a change as improved from an unspecified "last week".

Every new fixed-cohort entry also stores `measurementSource.version: 1`, provider `gsc`,
the exact property, the ISO `measuredAt` instant, and the safe proof snapshot used for that
run: verified property, verification time, result, and row count. The property must equal
both `tracker.searchConsoleProperty` and the domain property derived from `siteUrl`. The
proof must be fresh at `measuredAt` under the eight-day rule. Later proof expiry does not
invalidate a historical entry that was valid when measured. Earlier trajectory rows remain
untouched and readable; never invent source snapshots for them.

## Fixed attribution cohorts

For a completed change, generate attribution ranges with:

```bash
node "$HOME/.codex/skills/seo-loop/scripts/measure-windows.mjs" \
  --data-date "<GSC_DATA_DATE>" \
  --change-date "<DEPLOYMENT_DATE>"
```

`before14` is the 14 complete days before deployment. `after14` is the 14 complete days
after deployment; the deployment date is excluded from both cohorts. Score an outcome only
when `fullyCovered` is true. Store the emitted dates with the outcome so a later run never
reconstructs different boundaries.

## Completion criterion

A MEASURE trajectory is complete only when all four exact cohorts were queried from the
same property and GSC data date, the immutable source snapshot is valid at measurement
time, each cohort's CTR matches clicks divided by impressions, the compatibility mirrors
match `recent28`, and this gate passes:

```bash
node "$HOME/.codex/skills/seo-loop/scripts/validate-measure-contract.mjs" \
  docs/seo-loop/tracker.json
```

The report states both fixed comparisons: recent 14 days versus previous 14 days, and
recent 28 days versus previous 28 days. Provider failure is missing evidence, never zero.
