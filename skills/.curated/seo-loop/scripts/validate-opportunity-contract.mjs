#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const nonNegativeNumber = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const REPAIR_TYPES = new Set(['differentiate-owner', 'clean-internal-anchors', 'consolidate-duplicate-intent']);

function validateCannibalization(item, label, errors) {
  const ownership = item.queryOwnership;
  if (!ownership || typeof ownership !== 'object' || Array.isArray(ownership)) {
    errors.push(`${label} queryOwnership object is required`);
    return;
  }
  if (!present(ownership.ownerUrl) || ownership.ownerUrl !== item.url) {
    errors.push(`${label} queryOwnership ownerUrl must equal item.url`);
  }
  if (!present(ownership.evidenceDate)) errors.push(`${label} queryOwnership evidenceDate is required`);
  if (!Array.isArray(ownership.competitors) || ownership.competitors.length === 0) {
    errors.push(`${label} queryOwnership competitors are required`);
  } else {
    ownership.competitors.forEach((competitor, index) => {
      const competitorLabel = `${label} competitors[${index}]`;
      if (!present(competitor?.url) || competitor.url === ownership.ownerUrl) {
        errors.push(`${competitorLabel} must name a different URL`);
      }
      for (const field of ['impressions28d', 'clicks28d', 'avgPosition']) {
        if (!nonNegativeNumber(competitor?.[field])) errors.push(`${competitorLabel} ${field} is required`);
      }
    });
  }
  if (!Array.isArray(ownership.misleadingAnchors)) {
    errors.push(`${label} queryOwnership misleadingAnchors must be an array`);
  } else {
    ownership.misleadingAnchors.forEach((anchor, index) => {
      if (!present(anchor?.sourceUrl) || !present(anchor?.targetUrl) || !present(anchor?.anchorText)) {
        errors.push(`${label} misleadingAnchors[${index}] requires sourceUrl, targetUrl, and anchorText`);
      }
    });
  }
  if (!REPAIR_TYPES.has(ownership.repairType)) errors.push(`${label} queryOwnership repairType is invalid`);
  if (!Array.isArray(item.allowedFixTypes) || !item.allowedFixTypes.includes(ownership.repairType)) {
    errors.push(`${label} allowedFixTypes must include the queryOwnership repairType`);
  }
  if (item.allowedFixTypes?.includes('new-page')) errors.push(`${label} cannibalization must not allow new-page`);
}

export function validateOpportunityBoard(board) {
  if (!Array.isArray(board)) return ['opportunityBoard must be an array'];
  const errors = [];
  board.forEach((item, index) => {
    const label = `opportunityBoard[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${label} must be an object`);
      return;
    }
    if (item.diagnosis === 'cannibalization') validateCannibalization(item, label, errors);
    if (item.diagnosis === 'index' && !present(item.indexEvidenceRunId)) {
      errors.push(`${label} index diagnosis requires indexEvidenceRunId`);
    }
  });
  return errors;
}

if (process.argv[1]?.endsWith('validate-opportunity-contract.mjs')) {
  const path = process.argv[2];
  if (!path) {
    console.error('Usage: validate-opportunity-contract.mjs <tracker.json>');
    process.exit(2);
  }
  const tracker = JSON.parse(readFileSync(path, 'utf8'));
  const errors = validateOpportunityBoard(tracker.opportunityBoard);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`opportunity contracts valid: ${tracker.opportunityBoard.length}`);
}
