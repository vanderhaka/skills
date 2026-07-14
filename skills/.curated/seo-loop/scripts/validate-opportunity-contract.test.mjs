import test from 'node:test';
import assert from 'node:assert/strict';
import { validateOpportunityBoard } from './validate-opportunity-contract.mjs';

const item = {
  id: 'cannibalization-weduploader',
  url: 'https://example.com/weduploader-alternative',
  query: 'weduploader alternative',
  diagnosis: 'cannibalization',
  allowedFixTypes: ['differentiate-owner', 'clean-internal-anchors'],
  queryOwnership: {
    ownerUrl: 'https://example.com/weduploader-alternative',
    evidenceDate: '2026-07-14',
    competitors: [{
      url: 'https://example.com/other-page',
      impressions28d: 12,
      clicks28d: 0,
      avgPosition: 44.2,
    }],
    misleadingAnchors: [{
      sourceUrl: 'https://example.com/alternatives',
      targetUrl: 'https://example.com/other-page',
      anchorText: 'WedUploader alternative',
    }],
    repairType: 'differentiate-owner',
  },
};

test('accepts one declared query owner with competing page evidence', () => {
  assert.deepEqual(validateOpportunityBoard([item]), []);
});

test('rejects cannibalization without one owner and bounded repair', () => {
  const invalid = {
    ...item,
    allowedFixTypes: ['new-page'],
    queryOwnership: { ...item.queryOwnership, ownerUrl: 'https://example.com/other-page' },
  };
  const errors = validateOpportunityBoard([invalid]).join('\n');
  assert.match(errors, /ownerUrl/);
  assert.match(errors, /repairType/);
  assert.match(errors, /must not allow new-page/);
});

test('requires traceable competing query-page and anchor evidence', () => {
  const invalid = {
    ...item,
    queryOwnership: {
      ...item.queryOwnership,
      competitors: [{ url: item.url }],
      misleadingAnchors: [{}],
    },
  };
  const errors = validateOpportunityBoard([invalid]).join('\n');
  assert.match(errors, /different URL/);
  assert.match(errors, /impressions28d/);
  assert.match(errors, /misleadingAnchors/);
});

test('requires an evidence contract for index diagnoses', () => {
  assert.match(
    validateOpportunityBoard([{ diagnosis: 'index' }]).join('\n'),
    /indexEvidenceRunId/,
  );
});
