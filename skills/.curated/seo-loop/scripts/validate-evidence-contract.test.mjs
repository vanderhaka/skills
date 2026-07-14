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

const indexingV2 = {
  ...indexing,
  version: 2,
  priorityDecisionCount: 1,
  priorityDecisions: [{
    url: 'https://www.example.com/service/adelaide',
    googleState: 'crawled_not_indexed',
    liveState: 'indexable',
    commercialPriority: 'high',
    demand: { status: 'evidenced', query: 'service adelaide', source: 'gsc', impressions28d: 40 },
    parentHub: { status: 'missing', url: 'https://www.example.com/services' },
    internalLinkStatus: 'missing',
    mechanism: 'internal-link',
  }],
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

const authorityV2 = {
  ...authority,
  version: 2,
  runId: 'measure-20260714-authority',
  prospectCount: 1,
  prospects: [{
    domain: 'directory.example',
    mechanism: 'eligible-directory',
    destination: 'https://example.com/service',
    relevanceEvidence: ['Industry-specific directory with an eligible free listing'],
    dedupeKey: 'directory-example-service',
    ownerPrerequisite: 'Approve the final business description',
    nextAction: 'Prepare the approved submission in seo-offpage-execute',
    linkAttributeEvidence: 'unknown',
    status: 'awaiting-owner',
  }],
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

test('accepts version 2 indexing decisions with a proved crawl-path mechanism', () => {
  assert.deepEqual(validateEvidenceContract(indexingV2), []);
});

test('rejects live-indexable non-indexed decisions without a recovery decision', () => {
  const invalid = {
    ...indexingV2,
    priorityDecisions: [{ ...indexingV2.priorityDecisions[0], mechanism: 'none' }],
  };
  assert.match(validateEvidenceContract(invalid).join('\n'), /crawl-path action or cooldown/);
});

test('accepts structured backlink prospects without claiming an earned link', () => {
  assert.deepEqual(validateEvidenceContract(authorityV2), []);
});

test('requires verified observation before a prospect counts as live', () => {
  const invalid = {
    ...authorityV2,
    prospects: [{ ...authorityV2.prospects[0], status: 'live' }],
  };
  const errors = validateEvidenceContract(invalid).join('\n');
  assert.match(errors, /verified linkAttributeEvidence/);
  assert.match(errors, /observedUrl/);
});

test('rejects incomplete or duplicate prospect rows', () => {
  const duplicate = { ...authorityV2.prospects[0] };
  const invalid = {
    ...authorityV2,
    prospectCount: 2,
    prospects: [authorityV2.prospects[0], duplicate],
  };
  assert.match(validateEvidenceContract(invalid).join('\n'), /dedupeKey must be unique/);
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

test('keeps version 1 evidence as history while requiring version 2 latest', () => {
  assert.deepEqual(validateEvidenceTracker({ evidenceContracts: [authority, authorityV2] }), []);
  assert.match(
    validateEvidenceTracker({ evidenceContracts: [authorityV2, authority] }).join('\n'),
    /latest contract version must be 2/,
  );
});
