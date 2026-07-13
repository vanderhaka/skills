#!/usr/bin/env node
// Idempotent v2 tracker bootstrap + one-time v1 migration.
// Usage: node bootstrap-v2.mjs [--site-url URL] [--goal TEXT] [--local-business]
// Run from the target repo root. Creates docs/seo-loop/tracker.json, ledger.html,
// and offpage/. Migrates docs/seo-growth-loop-tracker.json completedRuns into
// legacy.completedRuns once; never modifies or deletes the v1 files.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
function argVal(flag) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

const repoRoot = process.cwd();
const dir = join(repoRoot, 'docs', 'seo-loop');
const trackerPath = join(dir, 'tracker.json');
const ledgerPath = join(dir, 'ledger.html');
const offpageDir = join(dir, 'offpage');
const v1Path = join(repoRoot, 'docs', 'seo-growth-loop-tracker.json');

const TACTICS = ['title-meta', 'content-depth', 'internal-links', 'indexability', 'new-page', 'schema'];
const PROVIDERS = ['gsc', 'dataforseo', 'serpapi', 'pagespeed', 'analytics', 'indexnow'];

function expectedSearchConsoleProperty(siteUrl) {
  try {
    return `sc-domain:${new URL(siteUrl).hostname.replace(/^www\./, '')}`;
  } catch {
    return '';
  }
}

function defaultGscEvidence(expectedProperty = '') {
  return {
    expectedProperty,
    verifiedProperty: null,
    verifiedAt: null,
    result: 'unknown',
    rowCount: null,
  };
}

function verifyGscPropertyEvidence(tracker) {
  const expectedProperty = tracker.searchConsoleProperty || null;
  const proof = tracker.providerEvidence?.gsc;
  const safe = {
    expectedProperty,
    verifiedProperty: typeof proof?.verifiedProperty === 'string' ? proof.verifiedProperty : null,
    verifiedAt: typeof proof?.verifiedAt === 'string' ? proof.verifiedAt : null,
    result: typeof proof?.result === 'string' ? proof.result : 'unknown',
    rowCount: Number.isInteger(proof?.rowCount) ? proof.rowCount : null,
    status: 'proof-missing',
    valid: false,
  };

  if (!expectedProperty) return { ...safe, status: 'expected-property-missing' };
  if (!proof || typeof proof !== 'object') return safe;
  if (
    proof.expectedProperty !== expectedProperty
    || proof.verifiedProperty !== expectedProperty
  ) {
    return { ...safe, status: 'property-mismatch' };
  }
  if (proof.result !== 'success') return { ...safe, status: 'query-failed' };
  if (!proof.verifiedAt || Number.isNaN(Date.parse(proof.verifiedAt))) {
    return { ...safe, status: 'timestamp-invalid' };
  }
  if (!Number.isInteger(proof.rowCount) || proof.rowCount < 0) {
    return { ...safe, status: 'result-invalid' };
  }

  return { ...safe, status: 'verified', valid: true };
}

function freshTracker() {
  const siteUrl = argVal('--site-url') || '';
  return {
    version: 2,
    siteUrl,
    searchConsoleProperty: expectedSearchConsoleProperty(siteUrl),
    goal: argVal('--goal') || '',
    isLocalBusiness: args.includes('--local-business'),
    pauseActEdits: false,
    bootstrapContract: {
      gscVerified: false,
      sitemapSubmitted: false,
      volumeProviderConfigured: false,
      analyticsPresent: false,
      baselineRecorded: false,
      gbpResolved: false,
    },
    baseline: { date: null, clicks28d: null, impressions28d: null, indexedApprox: null },
    trajectory: [],
    opportunityBoard: [],
    outcomes: [],
    tacticStats: Object.fromEntries(
      TACTICS.map((t) => [t, { shipped: 0, improved: 0, flat: 0, declined: 0, frozen: false }])
    ),
    routeCooldowns: {},
    providerHealth: Object.fromEntries(
      PROVIDERS.map((p) => [p, { consecutiveFailures: 0, status: 'unknown' }])
    ),
    providerEvidence: {
      gsc: defaultGscEvidence(expectedSearchConsoleProperty(siteUrl)),
    },
    localPack: [],
    offpageQueue: [],
    activeClaims: [],
    completedRuns: [],
    blockedRuns: [],
    abandonedRuns: [],
    cleanupRequired: [],
    forwardMotionContracts: [],
    evidenceContracts: [],
    legacy: { migratedFrom: null, migratedAt: null, completedRuns: [] },
  };
}

mkdirSync(offpageDir, { recursive: true });

let tracker;
let created = false;
if (existsSync(trackerPath)) {
  tracker = JSON.parse(readFileSync(trackerPath, 'utf8'));
} else {
  tracker = freshTracker();
  created = true;
}

// Fill any missing v2 keys without clobbering existing data (idempotent upgrades).
const defaults = freshTracker();
for (const [k, v] of Object.entries(defaults)) {
  if (!(k in tracker)) tracker[k] = v;
}
for (const [k, v] of Object.entries(defaults.bootstrapContract)) {
  if (!(k in tracker.bootstrapContract)) tracker.bootstrapContract[k] = v;
}
for (const t of TACTICS) {
  if (!tracker.tacticStats[t])
    tracker.tacticStats[t] = { shipped: 0, improved: 0, flat: 0, declined: 0, frozen: false };
}
for (const p of PROVIDERS) {
  if (!tracker.providerHealth[p]) {
    tracker.providerHealth[p] = { consecutiveFailures: 0, status: 'unknown' };
  }
}
if (argVal('--site-url') && !tracker.siteUrl) tracker.siteUrl = argVal('--site-url');
const derivedSearchConsoleProperty = expectedSearchConsoleProperty(tracker.siteUrl);
if (derivedSearchConsoleProperty) {
  tracker.searchConsoleProperty = derivedSearchConsoleProperty;
}
if (!tracker.providerEvidence || typeof tracker.providerEvidence !== 'object') {
  tracker.providerEvidence = {};
}
if (!tracker.providerEvidence.gsc || typeof tracker.providerEvidence.gsc !== 'object') {
  tracker.providerEvidence.gsc = defaultGscEvidence(derivedSearchConsoleProperty);
}
for (const [key, value] of Object.entries(defaultGscEvidence(derivedSearchConsoleProperty))) {
  if (!(key in tracker.providerEvidence.gsc)) tracker.providerEvidence.gsc[key] = value;
}
if (derivedSearchConsoleProperty) {
  tracker.providerEvidence.gsc.expectedProperty = derivedSearchConsoleProperty;
}
if (argVal('--goal') && !tracker.goal) tracker.goal = argVal('--goal');
if (args.includes('--local-business')) tracker.isLocalBusiness = true;

// One-time v1 migration (read-only toward the v1 file).
let migrated = 0;
if (existsSync(v1Path) && !tracker.legacy.migratedFrom) {
  try {
    const v1 = JSON.parse(readFileSync(v1Path, 'utf8'));
    const runs = Array.isArray(v1.completedRuns) ? v1.completedRuns : [];
    tracker.legacy = {
      migratedFrom: 'docs/seo-growth-loop-tracker.json',
      migratedAt: new Date().toISOString(),
      completedRuns: runs,
    };
    if (!tracker.goal && typeof v1.goal === 'string') tracker.goal = v1.goal;
    migrated = runs.length;
  } catch (e) {
    console.error(`v1 tracker found but unreadable (${e.message}); skipping migration.`);
  }
}

writeFileSync(trackerPath, JSON.stringify(tracker, null, 2) + '\n');

if (!existsSync(ledgerPath)) {
  writeFileSync(
    ledgerPath,
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>SEO Loop v2 ledger</title>
<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;line-height:1.5}
article{border-bottom:1px solid #ddd;padding:1rem 0}h2{font-size:1rem;margin:0 0 .25rem}
.meta{color:#555;font-size:.85rem}</style></head>
<body><h1>SEO Loop v2 ledger</h1>
<p class="meta">Newest first. One entry per run. Tracker: <code>tracker.json</code>.</p>
<!-- newest-entry-marker: insert new <article> blocks directly below this line -->
</body></html>
`
  );
}

const contract = tracker.bootstrapContract;
const failing = Object.entries(contract).filter(([, v]) => v === false).map(([k]) => k);
const globalActBlockers = ['sitemapSubmitted', 'baselineRecorded'].filter((key) => contract[key] === false);
const gscPropertyVerification = verifyGscPropertyEvidence(tracker);
const exactGscEvidence = contract.gscVerified === true && gscPropertyVerification.valid;
const volumeEvidence = contract.volumeProviderConfigured === true;
const usableDemandSource = exactGscEvidence || volumeEvidence;
const gscHoldReason = exactGscEvidence
  ? null
  : contract.gscVerified !== true
    ? typeof contract.gscVerified === 'string'
      ? 'waiver-not-evidence'
      : 'not-verified'
    : gscPropertyVerification.status;

console.log(
  JSON.stringify(
    {
      tracker: 'docs/seo-loop/tracker.json',
      searchConsoleProperty: tracker.searchConsoleProperty,
      gscPropertyVerification,
      demandEvidence: {
        gscExactProperty: exactGscEvidence,
        volume: volumeEvidence,
      },
      created,
      migratedLegacyRuns: migrated,
      pauseActEdits: tracker.pauseActEdits,
      bootstrapContractFailing: failing,
      globalActBlockers: usableDemandSource ? globalActBlockers : [...globalActBlockers, 'usableDemandSource'],
      laneHolds: {
        gbpProviderAccess: tracker.isLocalBusiness && contract.gbpResolved === false ? 'gbpResolved' : null,
        analytics: contract.analyticsPresent === false ? 'diagnostic-only' : null,
        gscMeasurement: gscHoldReason,
        volumeDemand: volumeEvidence
          ? null
          : typeof contract.volumeProviderConfigured === 'string'
            ? 'waiver-not-evidence'
            : 'not-verified',
      },
      actContentEditsAllowed: usableDemandSource && globalActBlockers.length === 0 && !tracker.pauseActEdits,
    },
    null,
    2
  )
);
