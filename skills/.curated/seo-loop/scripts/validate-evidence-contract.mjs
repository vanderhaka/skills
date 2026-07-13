#!/usr/bin/env node
import { readFileSync } from 'node:fs';

export const GOOGLE_INDEX_STATES = [
  'indexed',
  'unknown',
  'discovered_not_indexed',
  'crawled_not_indexed',
  'canonicalized_elsewhere',
  'soft_404',
  'excluded',
  'provider_error',
];

export const LIVE_INDEXABILITY_STATES = [
  'indexable',
  'blocked_robots',
  'blocked_noindex',
  'redirected',
  'fetch_error',
  'unknown',
];

const SUMMARY_FIELDS = [
  'backlinks',
  'referringDomains',
  'referringMainDomains',
  'brokenBacklinks',
  'brokenPages',
];

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const nonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;
const positiveInteger = (value) => Number.isInteger(value) && value > 0;
const isoTimestamp = (value) =>
  present(value) && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));

function validateShared(contract, errors) {
  if (contract.version !== 1) errors.push('version must be 1');
  if (!present(contract.runId)) errors.push('runId is required');
  if (!isoTimestamp(contract.capturedAt)) errors.push('capturedAt must be an ISO timestamp');
  if (contract.mutation !== 'read-only') errors.push('mutation must be read-only');
  if (!present(contract.artifact) || !contract.artifact.startsWith('docs/seo-loop/')) {
    errors.push('artifact must be a relative path under docs/seo-loop/');
  }
  if (typeof contract.artifact === 'string' && contract.artifact.includes('..')) {
    errors.push('artifact must not traverse directories');
  }
}

function expectedProperty(siteUrl) {
  try {
    return `sc-domain:${new URL(siteUrl).hostname.replace(/^www\./, '')}`;
  } catch {
    return null;
  }
}

function validateStateCounts({ value, states, completedCount, label }, errors) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    errors.push(`${label} object is required`);
    return;
  }
  for (const state of states) {
    if (!nonNegativeInteger(value[state])) {
      errors.push(`${label} ${state} must be a non-negative integer`);
    }
  }
  const unknownStates = Object.keys(value).filter((state) => !states.includes(state));
  if (unknownStates.length) errors.push(`unknown ${label} states: ${unknownStates.join(', ')}`);
  if (states.every((state) => nonNegativeInteger(value[state]))) {
    const total = states.reduce((sum, state) => sum + value[state], 0);
    if (total !== completedCount) errors.push(`${label} counts must equal completedCount`);
  }
}

function validateIndexing(contract, errors) {
  const property = expectedProperty(contract.siteUrl);
  if (!property) errors.push('siteUrl must be an absolute URL');
  if (!present(contract.exactProperty) || contract.exactProperty !== property) {
    errors.push('exactProperty must match the siteUrl domain');
  }
  try {
    const sitemap = new URL(contract.sitemapUrl);
    const site = new URL(contract.siteUrl);
    if (sitemap.hostname.replace(/^www\./, '') !== site.hostname.replace(/^www\./, '')) {
      errors.push('sitemapUrl must match the siteUrl domain');
    }
  } catch {
    errors.push('sitemapUrl must be an absolute URL');
  }
  if (!['priority', 'full'].includes(contract.scope)) {
    errors.push('scope must be priority or full');
  }
  if (!positiveInteger(contract.candidateCount)) errors.push('candidateCount must be a positive integer');
  if (!nonNegativeInteger(contract.completedCount)) errors.push('completedCount must be a non-negative integer');
  if (contract.completedCount > contract.candidateCount) {
    errors.push('completedCount must not exceed candidateCount');
  }
  if (contract.scope === 'full' && contract.completedCount !== contract.candidateCount) {
    errors.push('full scope requires completedCount to equal candidateCount');
  }

  validateStateCounts(
    {
      value: contract.googleStates,
      states: GOOGLE_INDEX_STATES,
      completedCount: contract.completedCount,
      label: 'googleStates',
    },
    errors,
  );

  const live = contract.liveIndexability;
  if (!live || typeof live !== 'object' || Array.isArray(live)) {
    errors.push('liveIndexability object is required');
  } else {
    if (!['all', 'non-indexed-only', 'priority'].includes(live.scope)) {
      errors.push('liveIndexability scope must be all, non-indexed-only, or priority');
    }
    if (!nonNegativeInteger(live.candidateCount)) {
      errors.push('liveIndexability candidateCount must be a non-negative integer');
    }
    if (!nonNegativeInteger(live.completedCount)) {
      errors.push('liveIndexability completedCount must be a non-negative integer');
    }
    if (
      nonNegativeInteger(live.candidateCount) &&
      nonNegativeInteger(live.completedCount) &&
      live.completedCount > live.candidateCount
    ) {
      errors.push('liveIndexability completedCount must not exceed candidateCount');
    }
    if (
      nonNegativeInteger(live.candidateCount) &&
      nonNegativeInteger(live.completedCount) &&
      live.completedCount !== live.candidateCount
    ) {
      errors.push('liveIndexability requires every scoped candidate to be classified');
    }
    validateStateCounts(
      {
        value: live.states,
        states: LIVE_INDEXABILITY_STATES,
        completedCount: live.completedCount,
        label: 'liveIndexabilityStates',
      },
      errors,
    );
  }

  const reliability = contract.reliability;
  if (!reliability || typeof reliability !== 'object') {
    errors.push('reliability object is required');
  } else {
    if (!positiveInteger(reliability.concurrency)) errors.push('reliability concurrency must be positive');
    if (!positiveInteger(reliability.timeoutMs)) errors.push('reliability timeoutMs must be positive');
    for (const field of ['resumable', 'atomic', 'deterministic']) {
      if (reliability[field] !== true) errors.push(`reliability ${field} must be true`);
    }
  }
}

function validateAuthority(contract, errors) {
  if (!present(contract.target)) errors.push('target is required');
  if (!present(contract.provider)) errors.push('provider is required');
  const summary = contract.summary;
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
    errors.push('summary object is required');
  } else {
    if (typeof summary.rank !== 'number' || !Number.isFinite(summary.rank) || summary.rank < 0 || summary.rank > 100) {
      errors.push('summary rank must be a finite 0-100 number');
    }
    for (const field of SUMMARY_FIELDS) {
      if (!nonNegativeInteger(summary[field])) errors.push(`summary ${field} must be a non-negative integer`);
    }
  }
  if (contract.responseValidation?.strictEnvelope !== true) {
    errors.push('responseValidation strictEnvelope must be true');
  }
  if (contract.responseValidation?.explicitZeroShape !== true) {
    errors.push('responseValidation explicitZeroShape must be true');
  }
}

export function validateEvidenceContract(contract) {
  const errors = [];
  if (!contract || typeof contract !== 'object' || Array.isArray(contract)) {
    return ['contract must be an object'];
  }
  validateShared(contract, errors);
  if (contract.kind === 'indexing') validateIndexing(contract, errors);
  else if (contract.kind === 'authority') validateAuthority(contract, errors);
  else errors.push('kind must be indexing or authority');
  return errors;
}

export function validateEvidenceTracker(tracker) {
  const contracts = tracker?.evidenceContracts;
  if (!Array.isArray(contracts)) return ['tracker.evidenceContracts must be an array'];

  const seen = new Set();
  return contracts.flatMap((contract, index) => {
    const errors = validateEvidenceContract(contract).map(
      (error) => `evidenceContracts[${index}]: ${error}`,
    );
    const key = `${contract?.runId ?? ''}:${contract?.kind ?? ''}`;
    if (seen.has(key)) errors.push(`evidenceContracts[${index}]: duplicate runId and kind`);
    seen.add(key);
    return errors;
  });
}

if (process.argv[1]?.endsWith('validate-evidence-contract.mjs')) {
  const path = process.argv[2];
  if (!path) {
    console.error('Usage: validate-evidence-contract.mjs <tracker.json>');
    process.exit(2);
  }
  const tracker = JSON.parse(readFileSync(path, 'utf8'));
  const errors = validateEvidenceTracker(tracker);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`evidence contracts valid: ${tracker.evidenceContracts.length}`);
}
