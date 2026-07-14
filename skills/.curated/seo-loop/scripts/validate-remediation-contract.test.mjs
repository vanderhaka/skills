import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRemediationContract } from './validate-remediation-contract.mjs';

const contract = {
  version: 1,
  runId: 'remediate-20260714-existing-pages',
  date: '2026-07-14',
  explicitAuthorization: true,
  existingContentOnly: true,
  newPages: false,
  mutationClass: 'repository-write',
  maxRoutes: 20,
  routes: [{
    url: 'https://example.com/adelaide-service',
    query: 'adelaide service',
    diagnosis: 'position',
    demand: { source: 'gsc', impressions28d: 45 },
    currentContentReviewed: true,
    intendedChange: 'Clarify Adelaide service evidence and add the missing parent link',
    cooldownUntil: '2026-08-04',
  }],
};

test('accepts an explicitly authorized existing-content remediation batch', () => {
  assert.deepEqual(validateRemediationContract(contract), []);
});

test('rejects new pages, missing authorization, and oversized batches', () => {
  const invalid = { ...contract, explicitAuthorization: false, newPages: true, maxRoutes: 31 };
  const errors = validateRemediationContract(invalid).join('\n');
  assert.match(errors, /explicitAuthorization/);
  assert.match(errors, /newPages/);
  assert.match(errors, /maxRoutes/);
});

test('requires every route to have demand, diagnosis, current-content review, and cooldown', () => {
  const invalid = { ...contract, routes: [{ url: contract.routes[0].url }] };
  const errors = validateRemediationContract(invalid).join('\n');
  assert.match(errors, /query/);
  assert.match(errors, /diagnosis/);
  assert.match(errors, /currentContentReviewed/);
  assert.match(errors, /demand source/);
  assert.match(errors, /cooldownUntil/);
});

test('requires indexing evidence before remediating an index diagnosis', () => {
  const invalid = { ...contract, routes: [{ ...contract.routes[0], diagnosis: 'index' }] };
  assert.match(validateRemediationContract(invalid).join('\n'), /indexEvidenceRunId/);
});
