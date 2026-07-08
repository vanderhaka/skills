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

function freshTracker() {
  return {
    version: 2,
    siteUrl: argVal('--site-url') || '',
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
      PROVIDERS.map((p) => [p, { consecutiveFailures: 0, status: 'ok' }])
    ),
    localPack: [],
    offpageQueue: [],
    activeClaims: [],
    completedRuns: [],
    blockedRuns: [],
    abandonedRuns: [],
    cleanupRequired: [],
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
for (const t of TACTICS) {
  if (!tracker.tacticStats[t])
    tracker.tacticStats[t] = { shipped: 0, improved: 0, flat: 0, declined: 0, frozen: false };
}
for (const p of PROVIDERS) {
  if (!tracker.providerHealth[p]) tracker.providerHealth[p] = { consecutiveFailures: 0, status: 'ok' };
}
if (argVal('--site-url') && !tracker.siteUrl) tracker.siteUrl = argVal('--site-url');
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
const required = Object.entries(contract).filter(
  ([k]) => k !== 'gbpResolved' || tracker.isLocalBusiness
);
const failing = required.filter(([, v]) => v === false).map(([k]) => k);

console.log(
  JSON.stringify(
    {
      tracker: 'docs/seo-loop/tracker.json',
      created,
      migratedLegacyRuns: migrated,
      pauseActEdits: tracker.pauseActEdits,
      bootstrapContractFailing: failing,
      actContentEditsAllowed: failing.length === 0 && !tracker.pauseActEdits,
    },
    null,
    2
  )
);
