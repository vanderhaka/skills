import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./bootstrap-v2.mjs', import.meta.url));

function runBootstrap(
  contract,
  {
    local = false,
    trackerOverrides = {},
    asOf = '2026-07-20T00:00:00.000Z',
  } = {},
) {
  const root = mkdtempSync(join(tmpdir(), 'seo-bootstrap-test-'));
  const trackerDir = join(root, 'docs', 'seo-loop');
  mkdirSync(trackerDir, { recursive: true });
  writeFileSync(join(trackerDir, 'tracker.json'), JSON.stringify({
    version: 2,
    siteUrl: 'https://client.example',
    goal: '100 clicks',
    isLocalBusiness: local,
    pauseActEdits: false,
    bootstrapContract: contract,
    ...trackerOverrides,
  }));
  const result = spawnSync(process.execPath, [script, '--as-of', asOf], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return {
    output: JSON.parse(result.stdout),
    tracker: JSON.parse(readFileSync(join(trackerDir, 'tracker.json'), 'utf8')),
  };
}

function gscProof(overrides = {}) {
  return {
    expectedProperty: 'sc-domain:client.example',
    verifiedProperty: 'sc-domain:client.example',
    verifiedAt: '2026-07-13T00:00:00.000Z',
    result: 'success',
    rowCount: 0,
    ...overrides,
  };
}

const ready = {
  gscVerified: true,
  sitemapSubmitted: true,
  volumeProviderConfigured: true,
  analyticsPresent: true,
  baselineRecorded: true,
  gbpResolved: true,
};

test('local GBP and analytics holds do not globally block client ACT work', () => {
  const { output } = runBootstrap({ ...ready, analyticsPresent: false, gbpResolved: false }, { local: true });
  assert.equal(output.actContentEditsAllowed, true);
  assert.equal(output.laneHolds.gbpProviderAccess, 'gbpResolved');
  assert.equal(output.laneHolds.analytics, 'diagnostic-only');
});

test('unresolved GBP explicitly preserves local website SEO eligibility', () => {
  const { output } = runBootstrap({ ...ready, gbpResolved: false }, { local: true });
  assert.equal(output.actContentEditsAllowed, true);
  assert.equal(output.laneHolds.gbpProviderAccess, 'gbpResolved');
  assert.deepEqual(output.globalActBlockers, []);
});

test('bootstrap adds remediation contracts without clobbering tracker state', () => {
  const first = runBootstrap(ready, { trackerOverrides: { completedRuns: [{ runId: 'existing' }] } });
  assert.deepEqual(first.tracker.remediationContracts, []);
  assert.deepEqual(first.tracker.completedRuns, [{ runId: 'existing' }]);
});

test('volume evidence keeps conservative ACT available during temporary GSC failure', () => {
  const { output } = runBootstrap({ ...ready, gscVerified: false });
  assert.equal(output.actContentEditsAllowed, true);
  assert.equal(output.laneHolds.gscMeasurement, 'not-verified');
  assert.deepEqual(output.globalActBlockers, []);
});

test('valid exact-property GSC evidence accepts a successful zero-row result', () => {
  const { output } = runBootstrap(
    { ...ready, volumeProviderConfigured: false },
    { trackerOverrides: { providerEvidence: { gsc: gscProof() } } },
  );

  assert.equal(output.gscPropertyVerification.status, 'verified');
  assert.equal(output.gscPropertyVerification.rowCount, 0);
  assert.equal(output.gscPropertyVerification.valid, true);
  assert.equal(output.actContentEditsAllowed, true);
});

test('expired GSC proof blocks only its lane and preserves the volume fallback', () => {
  const trackerOverrides = {
    providerEvidence: {
      gsc: gscProof({ verifiedAt: '2026-07-11T23:59:59.999Z' }),
    },
  };
  const withoutVolume = runBootstrap(
    { ...ready, volumeProviderConfigured: false },
    { trackerOverrides },
  );
  const withVolume = runBootstrap(ready, { trackerOverrides });

  assert.equal(withoutVolume.output.gscPropertyVerification.status, 'proof-expired');
  assert.equal(withoutVolume.output.actContentEditsAllowed, false);
  assert.deepEqual(withoutVolume.output.globalActBlockers, ['usableDemandSource']);
  assert.equal(withVolume.output.actContentEditsAllowed, true);
  assert.equal(withVolume.output.laneHolds.gscMeasurement, 'proof-expired');
});

test('a mismatched GSC property is unusable while volume remains an alternative', () => {
  const trackerOverrides = {
    providerEvidence: {
      gsc: gscProof({ verifiedProperty: 'sc-domain:other.example', rowCount: 8 }),
    },
  };
  const withoutVolume = runBootstrap(
    { ...ready, volumeProviderConfigured: false },
    { trackerOverrides },
  );
  const withVolume = runBootstrap(ready, { trackerOverrides });

  assert.equal(withoutVolume.output.gscPropertyVerification.status, 'property-mismatch');
  assert.equal(withoutVolume.output.actContentEditsAllowed, false);
  assert.deepEqual(withoutVolume.output.globalActBlockers, ['usableDemandSource']);
  assert.equal(withVolume.output.actContentEditsAllowed, true);
  assert.equal(withVolume.output.laneHolds.gscMeasurement, 'property-mismatch');
});

test('GSC and volume waivers never count as demand evidence', () => {
  const { output } = runBootstrap({
    ...ready,
    gscVerified: 'waived 2026-07-13: credentials pending',
    volumeProviderConfigured: 'waived 2026-07-13: provider unavailable',
  });

  assert.equal(output.actContentEditsAllowed, false);
  assert.equal(output.laneHolds.gscMeasurement, 'waiver-not-evidence');
  assert.equal(output.laneHolds.volumeDemand, 'waiver-not-evidence');
  assert.deepEqual(output.globalActBlockers, ['usableDemandSource']);
});

test('no demand source or baseline remains a real global blocker', () => {
  const { output } = runBootstrap({
    ...ready, gscVerified: false, volumeProviderConfigured: false, baselineRecorded: false,
  });
  assert.equal(output.actContentEditsAllowed, false);
  assert.deepEqual(output.globalActBlockers, ['baselineRecorded', 'usableDemandSource']);
});

test('bootstrap adds the forward-motion collection without clobbering tracker state', () => {
  const { tracker } = runBootstrap(ready);
  assert.deepEqual(tracker.forwardMotionContracts, []);
  assert.deepEqual(tracker.evidenceContracts, []);
  assert.equal(tracker.siteUrl, 'https://client.example');
  assert.equal(tracker.searchConsoleProperty, 'sc-domain:client.example');
  assert.equal(tracker.providerEvidence.gsc.expectedProperty, 'sc-domain:client.example');
});

test('provider health defaults to unknown while preserving recorded provider state', () => {
  const fresh = runBootstrap(ready);
  const existing = runBootstrap(ready, {
    trackerOverrides: {
      providerHealth: { gsc: { consecutiveFailures: 0, status: 'ok' } },
    },
  });

  assert.equal(fresh.tracker.providerHealth.gsc.status, 'unknown');
  assert.equal(fresh.tracker.providerHealth.dataforseo.status, 'unknown');
  assert.equal(existing.tracker.providerHealth.gsc.status, 'ok');
  assert.equal(existing.tracker.providerHealth.dataforseo.status, 'unknown');
});

test('bootstrap repairs a stale expected GSC property without accepting stale proof', () => {
  const { output, tracker } = runBootstrap(
    { ...ready, volumeProviderConfigured: false },
    {
      trackerOverrides: {
        searchConsoleProperty: 'sc-domain:wrong.example',
        providerEvidence: {
          gsc: gscProof({
            expectedProperty: 'sc-domain:wrong.example',
            verifiedProperty: 'sc-domain:wrong.example',
          }),
        },
      },
    },
  );

  assert.equal(tracker.searchConsoleProperty, 'sc-domain:client.example');
  assert.equal(tracker.providerEvidence.gsc.expectedProperty, 'sc-domain:client.example');
  assert.equal(output.gscPropertyVerification.status, 'property-mismatch');
  assert.equal(output.actContentEditsAllowed, false);
});

test('missing nested readiness fields migrate to false rather than passing silently', () => {
  const { output, tracker } = runBootstrap({ gscVerified: true });
  assert.equal(tracker.bootstrapContract.baselineRecorded, false);
  assert.equal(output.actContentEditsAllowed, false);
  assert.deepEqual(output.globalActBlockers, [
    'sitemapSubmitted',
    'baselineRecorded',
    'usableDemandSource',
  ]);
});
