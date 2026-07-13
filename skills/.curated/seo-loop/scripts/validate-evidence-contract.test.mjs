import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOOGLE_INDEX_STATES,
  LIVE_INDEXABILITY_STATES,
  validateEvidenceContract,
  validateEvidenceTracker,
} from './validate-evidence-contract.mjs';

const googleStates = Object.fromEntries(
  GOOGLE_INDEX_STATES.map((state) => [state, state === 'indexed' ? 2 : 0]),
);
const liveStates = Object.fromEntries(
  LIVE_INDEXABILITY_STATES.map((state) => [state, state === 'indexable' ? 2 : 0]),
);

const indexing = {
  version: 1,
  runId: 'measure-20260713-indexing',
  kind: 'indexing',
  capturedAt: '2026-07-13T12:00:00.000Z',
  mutation: 'read-only',
  artifact: 'docs/seo-loop/indexing/2026-07-13.json',
  siteUrl: 'https://www.example.com',
  exactProperty: 'sc-domain:example.com',
  sitemapUrl: 'https://www.example.com/sitemap.xml',
  scope: 'full',
  candidateCount: 2,
  completedCount: 2,
  googleStates,
  liveIndexability: {
    scope: 'all',
    candidateCount: 2,
    completedCount: 2,
    states: liveStates,
  },
  reliability: {
    concurrency: 4,
    timeoutMs: 30000,
    resumable: true,
    atomic: true,
    deterministic: true,
  },
};

const authority = {
  version: 1,
  runId: 'measure-20260713-authority',
  kind: 'authority',
  capturedAt: '2026-07-13T12:00:00.000Z',
  mutation: 'read-only',
  artifact: 'docs/seo-loop/backlinks/2026-07.md',
  target: 'example.com',
  provider: 'dataforseo',
  summary: {
    rank: 0,
    backlinks: 0,
    referringDomains: 0,
    referringMainDomains: 0,
    brokenBacklinks: 0,
    brokenPages: 0,
  },
  responseValidation: { strictEnvelope: true, explicitZeroShape: true },
};

test('accepts a complete exact-property full index audit', () => {
  assert.deepEqual(validateEvidenceContract(indexing), []);
});

test('rejects property drift and an incomplete full audit', () => {
  const invalid = {
    ...indexing,
    exactProperty: 'sc-domain:other.example',
    completedCount: 1,
  };
  const errors = validateEvidenceContract(invalid).join('\n');
  assert.match(errors, /exactProperty/);
  assert.match(errors, /full scope/);
  assert.match(errors, /googleStates counts/);
});

test('requires every index state and reliable resumable snapshots', () => {
  const { provider_error: _providerError, ...missingProviderError } = googleStates;
  const invalid = {
    ...indexing,
    googleStates: missingProviderError,
    reliability: { ...indexing.reliability, atomic: false },
  };
  const errors = validateEvidenceContract(invalid).join('\n');
  assert.match(errors, /googleStates provider_error/);
  assert.match(errors, /reliability atomic/);
});

test('keeps live indexability distinct from Google index state', () => {
  const invalid = {
    ...indexing,
    googleStates: { ...googleStates, fetch_error: 0 },
    liveIndexability: {
      ...indexing.liveIndexability,
      states: { ...liveStates, crawled_not_indexed: 0 },
    },
  };
  const errors = validateEvidenceContract(invalid).join('\n');
  assert.match(errors, /unknown googleStates states: fetch_error/);
  assert.match(errors, /unknown liveIndexabilityStates states: crawled_not_indexed/);
});

test('requires every live candidate to receive an explicit state', () => {
  const invalid = {
    ...indexing,
    liveIndexability: {
      ...indexing.liveIndexability,
      completedCount: 1,
    },
  };
  const errors = validateEvidenceContract(invalid).join('\n');
  assert.match(errors, /every scoped candidate/);
  assert.match(errors, /liveIndexabilityStates counts/);
});

test('accepts an explicit authority zero with strict provider validation', () => {
  assert.deepEqual(validateEvidenceContract(authority), []);
});

test('rejects authority evidence that can collapse malformed responses into zero', () => {
  const invalid = {
    ...authority,
    responseValidation: { strictEnvelope: false, explicitZeroShape: false },
  };
  const errors = validateEvidenceContract(invalid).join('\n');
  assert.match(errors, /strictEnvelope/);
  assert.match(errors, /explicitZeroShape/);
});

test('requires the tracker collection and rejects duplicate contracts', () => {
  assert.deepEqual(validateEvidenceTracker({}), ['tracker.evidenceContracts must be an array']);
  assert.match(
    validateEvidenceTracker({ evidenceContracts: [indexing, indexing] }).join('\n'),
    /duplicate runId and kind/,
  );
});
