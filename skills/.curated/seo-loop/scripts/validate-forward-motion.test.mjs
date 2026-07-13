import test from 'node:test';
import assert from 'node:assert/strict';
import { LANES, validateForwardMotionContract, validateTracker } from './validate-forward-motion.mjs';

const observedAt = '2026-07-12T10:15:00+09:30';
const evidence = (kind, result, overrides = {}) => ({
  kind,
  source: 'ACT run inspection',
  observedAt,
  result,
  ...overrides,
});
const lanes = (completed = 'onPage') => Object.fromEntries(
  LANES.map((lane) => [lane, {
    status: lane === completed ? 'completed' : 'exhausted',
    evidence: [evidence('lane-assessment', `${lane} checked against the current opportunity board`)],
  }])
);
const action = {
  version: 1,
  runId: 'act-20260712-test',
  date: '2026-07-12',
  blockedLanes: [{
    lane: 'gbpProviderAccess',
    reason: 'GBP pending',
    evidence: [evidence('provider-status', 'GBP verification remains pending')],
    parkedUntil: 'state changes',
  }],
  lanes: lanes(),
  meaningfulAction: {
    lane: 'onPage', type: 'content-depth', target: '/service', expectedEffect: 'Improve query relevance',
    evidence: [evidence('gsc-query', '20 qualifying impressions')], proof: ['commit abc', 'live URL checked'],
  },
  outcome: 'shipped',
};

test('accepts a shipped action while an unrelated local lane is parked', () => {
  assert.deepEqual(validateForwardMotionContract(action), []);
});

test('accepts Adelaide website content work while GBP provider access is parked', () => {
  const contract = {
    ...action,
    lanes: lanes('contentRefresh'),
    meaningfulAction: {
      ...action.meaningfulAction,
      lane: 'contentRefresh',
      type: 'local-content-refresh',
      target: '/services/software-development/adelaide',
      evidence: [evidence('live-page-review', 'Adelaide service content has an evidenced intent gap')],
    },
  };

  assert.deepEqual(validateForwardMotionContract(contract), []);
});

test('rejects a blocked-lane no-op before all forward lanes are exhausted', () => {
  const invalid = { ...action, outcome: 'no-op', meaningfulAction: undefined };
  assert.match(validateForwardMotionContract(invalid).join('\n'), /onPage to be exhausted/);
});

test('accepts no-op only when all six lanes have exhaustion evidence', () => {
  const contract = { ...action, lanes: lanes('none'), outcome: 'no-op', meaningfulAction: undefined };
  assert.deepEqual(validateForwardMotionContract(contract), []);
});

test('rejects cosmetic or unproved action records', () => {
  const invalid = { ...action, meaningfulAction: { ...action.meaningfulAction, expectedEffect: '', proof: [] } };
  const errors = validateForwardMotionContract(invalid).join('\n');
  assert.match(errors, /expectedEffect/);
  assert.match(errors, /proof/);
});

test('requires the tracker contract collection', () => {
  assert.deepEqual(validateTracker({}), ['tracker.forwardMotionContracts must be an array']);
});

test('requires evidence for every parked blocker', () => {
  const invalid = { ...action, blockedLanes: [{ lane: 'gbpProviderAccess', reason: 'GBP pending' }] };
  const errors = validateForwardMotionContract(invalid).join('\n');
  assert.match(errors, /blockedLanes\[0\] evidence is required/);
  assert.match(errors, /blockedLanes\[0\] parkedUntil is required/);
});

test('rejects broad local SEO blockers', () => {
  const invalid = {
    ...action,
    blockedLanes: [{ ...action.blockedLanes[0], lane: 'localSEO' }],
  };

  assert.match(
    validateForwardMotionContract(invalid).join('\n'),
    /blocked lane localSEO is too broad; use gbpProviderAccess/
  );
});

test('rejects prose-only evidence records', () => {
  const invalid = {
    ...action,
    lanes: {
      ...action.lanes,
      technical: { status: 'exhausted', evidence: ['technical lane checked'] },
    },
    meaningfulAction: { ...action.meaningfulAction, evidence: ['GSC impressions'] },
    blockedLanes: [{ ...action.blockedLanes[0], evidence: ['owner note'] }],
  };
  const errors = validateForwardMotionContract(invalid).join('\n');

  assert.match(errors, /blockedLanes\[0\] evidence\[0\] must be an object/);
  assert.match(errors, /lane technical evidence\[0\] must be an object/);
  assert.match(errors, /meaningfulAction evidence\[0\] must be an object/);
});

test('requires traceable fields on every structured evidence record', () => {
  const invalid = {
    ...action,
    lanes: {
      ...action.lanes,
      authority: {
        status: 'exhausted',
        evidence: [{ kind: '', source: '', observedAt: 'yesterday', result: '', artifact: '' }],
      },
    },
  };
  const errors = validateForwardMotionContract(invalid).join('\n');

  assert.match(errors, /lane authority evidence\[0\] kind is required/);
  assert.match(errors, /lane authority evidence\[0\] source is required/);
  assert.match(errors, /lane authority evidence\[0\] observedAt must be an ISO 8601 date or timestamp/);
  assert.match(errors, /lane authority evidence\[0\] result is required/);
  assert.match(errors, /lane authority evidence\[0\] artifact must be a non-empty string when present/);
});

test('rejects impossible evidence dates without crashing', () => {
  const invalid = {
    ...action,
    lanes: {
      ...action.lanes,
      technical: {
        status: 'exhausted',
        evidence: [evidence('lane-assessment', 'No eligible technical action', { observedAt: '2026-99-99' })],
      },
    },
  };

  assert.match(
    validateForwardMotionContract(invalid).join('\n'),
    /lane technical evidence\[0\] observedAt must be an ISO 8601 date or timestamp/
  );
});

for (const type of [
  'request-indexing',
  'sitemap-submission',
  'indexnow',
  'directory-submission',
  'profile-submission',
  'outreach-send',
  'disavow-upload',
]) {
  test(`rejects owner-gated ${type} without action-time approval evidence`, () => {
    const invalid = {
      ...action,
      meaningfulAction: { ...action.meaningfulAction, type },
    };

    assert.match(
      validateForwardMotionContract(invalid).join('\n'),
      /requires explicit action-time owner approval evidence/
    );
  });
}

test('accepts an owner-gated action with same-run explicit approval evidence', () => {
  const contract = {
    ...action,
    meaningfulAction: {
      ...action.meaningfulAction,
      type: 'request-indexing',
      evidence: [
        ...action.meaningfulAction.evidence,
        evidence('owner-action-approval', 'approved', { source: 'direct owner message' }),
      ],
    },
  };

  assert.deepEqual(validateForwardMotionContract(contract), []);
});

test('keeps external-action drafts eligible without owner approval', () => {
  const contract = {
    ...action,
    outcome: 'drafted',
    lanes: lanes('authority'),
    meaningfulAction: {
      ...action.meaningfulAction,
      lane: 'authority',
      type: 'directory-submission-draft',
      target: 'docs/seo-loop/offpage/example-directory.md',
      evidence: [evidence('directory-review', 'Relevant directory submission was prepared for owner review')],
    },
  };

  assert.deepEqual(validateForwardMotionContract(contract), []);
});

test('rejects stale or non-approved owner-action evidence', () => {
  const invalid = {
    ...action,
    meaningfulAction: {
      ...action.meaningfulAction,
      type: 'indexnow-submission',
      evidence: [
        ...action.meaningfulAction.evidence,
        evidence('owner-action-approval', 'awaiting-owner', {
          source: 'direct owner message',
          observedAt: '2026-07-11T16:30:00+09:30',
        }),
      ],
    },
  };

  assert.match(
    validateForwardMotionContract(invalid).join('\n'),
    /requires explicit action-time owner approval evidence/
  );
});

test('rejects inferred approval that does not come from the owner or user', () => {
  const invalid = {
    ...action,
    meaningfulAction: {
      ...action.meaningfulAction,
      type: 'sitemap-submission',
      evidence: [
        ...action.meaningfulAction.evidence,
        evidence('owner-action-approval', 'approved', { source: 'automation inference' }),
      ],
    },
  };

  assert.match(
    validateForwardMotionContract(invalid).join('\n'),
    /requires explicit action-time owner approval evidence/
  );
});
