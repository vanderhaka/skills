#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const isoDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const DIAGNOSES = new Set(['ctr', 'position', 'intent', 'cannibalization', 'index']);

export function validateRemediationContract(contract) {
  const errors = [];
  if (!contract || typeof contract !== 'object' || Array.isArray(contract)) return ['contract must be an object'];
  if (contract.version !== 1) errors.push('version must be 1');
  if (!present(contract.runId)) errors.push('runId is required');
  if (!isoDate(contract.date)) errors.push('date must be YYYY-MM-DD');
  if (contract.explicitAuthorization !== true) errors.push('explicitAuthorization must be true');
  if (contract.existingContentOnly !== true) errors.push('existingContentOnly must be true');
  if (contract.newPages !== false) errors.push('newPages must be false');
  if (contract.mutationClass !== 'repository-write') errors.push('mutationClass must be repository-write');
  if (!Number.isInteger(contract.maxRoutes) || contract.maxRoutes < 1 || contract.maxRoutes > 30) {
    errors.push('maxRoutes must be an integer from 1 to 30');
  }
  if (!Array.isArray(contract.routes) || contract.routes.length === 0) {
    errors.push('routes must contain at least one existing route');
    return errors;
  }
  if (Number.isInteger(contract.maxRoutes) && contract.routes.length > contract.maxRoutes) {
    errors.push('routes must not exceed maxRoutes');
  }
  const urls = new Set();
  contract.routes.forEach((route, index) => {
    const label = `routes[${index}]`;
    if (!present(route?.url)) errors.push(`${label} url is required`);
    if (urls.has(route?.url)) errors.push(`${label} url must be unique`);
    urls.add(route?.url);
    if (!present(route?.query)) errors.push(`${label} query is required`);
    if (!DIAGNOSES.has(route?.diagnosis)) errors.push(`${label} diagnosis is invalid`);
    if (route?.currentContentReviewed !== true) errors.push(`${label} currentContentReviewed must be true`);
    if (!present(route?.intendedChange)) errors.push(`${label} intendedChange is required`);
    if (!isoDate(route?.cooldownUntil)) errors.push(`${label} cooldownUntil must be YYYY-MM-DD`);
    if (!route?.demand || !['gsc', 'volume', 'cluster'].includes(route.demand.source)) {
      errors.push(`${label} demand source must be gsc, volume, or cluster`);
    }
    if (route?.diagnosis === 'index' && !present(route?.indexEvidenceRunId)) {
      errors.push(`${label} index diagnosis requires indexEvidenceRunId`);
    }
  });
  return errors;
}

export function validateRemediationTracker(tracker) {
  if (!Array.isArray(tracker?.remediationContracts)) return ['tracker.remediationContracts must be an array'];
  return tracker.remediationContracts.flatMap((contract, index) =>
    validateRemediationContract(contract).map((error) => `remediationContracts[${index}]: ${error}`));
}

if (process.argv[1]?.endsWith('validate-remediation-contract.mjs')) {
  const path = process.argv[2];
  if (!path) {
    console.error('Usage: validate-remediation-contract.mjs <tracker.json>');
    process.exit(2);
  }
  const tracker = JSON.parse(readFileSync(path, 'utf8'));
  const errors = validateRemediationTracker(tracker);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`remediation contracts valid: ${tracker.remediationContracts.length}`);
}
