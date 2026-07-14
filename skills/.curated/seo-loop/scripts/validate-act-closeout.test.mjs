import test from 'node:test';
import assert from 'node:assert/strict';
import { validateActCloseout } from './validate-act-closeout.mjs';

const runId = 'act-20260714-service';
const tracker = {
  siteUrl: 'https://www.example.com',
  routeCooldowns: { '/service': '2026-08-04' },
  completedRuns: [{ runId, url: 'https://www.example.com/service' }],
  forwardMotionContracts: [{ runId, version: 2 }],
};
const receipt = {
  version: 1,
  runId,
  baseSha: 'base',
  headSha: 'head',
  deploymentCount: 1,
  deployment: {
    id: 'deployment-1',
    status: 'ready',
    commitSha: 'head',
    productionUrl: 'https://deployment.example-host.invalid',
  },
  liveProof: {
    url: 'https://example.com/service',
    observedAt: '2026-07-14T12:00:00.000Z',
    result: 'success',
  },
};
const repository = {
  headSha: 'head',
  commitCount: 1,
  changedFiles: ['app/service/page.tsx', 'docs/seo-loop/tracker.json', 'docs/seo-loop/ledger.html'],
};

test('accepts one commit, one deployment, cooldown, and custom-domain proof', () => {
  assert.deepEqual(validateActCloseout({ tracker, receipt, repository }), []);
});

test('rejects a later bookkeeping commit or extra deployment', () => {
  const errors = validateActCloseout({
    tracker,
    receipt: { ...receipt, deploymentCount: 2 },
    repository: { ...repository, headSha: 'bookkeeping-head', commitCount: 2 },
  }).join('\n');
  assert.match(errors, /exactly one implementation commit/);
  assert.match(errors, /HEAD must equal receipt headSha/);
  assert.match(errors, /exactly one production deployment/);
});

test('rejects placeholders without deployment and live proof', () => {
  const invalid = { ...receipt, deployment: null, liveProof: null };
  const errors = validateActCloseout({ tracker, receipt: invalid, repository }).join('\n');
  assert.match(errors, /deployment proof is required/);
  assert.match(errors, /liveProof is required/);
});

test('requires tracker, ledger, version 2 contract, and route cooldown in the implementation commit', () => {
  const invalidTracker = { ...tracker, routeCooldowns: {}, forwardMotionContracts: [{ runId, version: 1 }] };
  const errors = validateActCloseout({
    tracker: invalidTracker,
    receipt,
    repository: { ...repository, changedFiles: ['app/service/page.tsx'] },
  }).join('\n');
  assert.match(errors, /tracker.json/);
  assert.match(errors, /ledger.html/);
  assert.match(errors, /version 2/);
  assert.match(errors, /cooldown/);
});

test('requires live proof on the configured custom domain', () => {
  const invalid = { ...receipt, liveProof: { ...receipt.liveProof, url: 'https://wrong.example.net/service' } };
  assert.match(
    validateActCloseout({ tracker, receipt: invalid, repository }).join('\n'),
    /must match tracker.siteUrl/,
  );
});

test('accepts a remediation batch when every route has a cooldown', () => {
  const remediationTracker = {
    siteUrl: tracker.siteUrl,
    routeCooldowns: { '/one': '2026-08-04', '/two': '2026-08-04' },
    completedRuns: [],
    forwardMotionContracts: [],
    remediationContracts: [{ runId, routes: [{ url: 'https://example.com/one' }, { url: 'https://example.com/two' }] }],
  };
  assert.deepEqual(validateActCloseout({ tracker: remediationTracker, receipt, repository }), []);
});
