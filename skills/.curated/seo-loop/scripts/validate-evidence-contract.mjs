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

const CONTRACT_VERSIONS = new Set([1, 2]);
const PROSPECT_MECHANISMS = new Set([
  'earned-editorial',
  'eligible-directory',
  'verified-partnership',
  'discovery-only',
  'paid-no-link',
  'rejected',
]);
const PROSPECT_STATUSES = new Set(['awaiting-owner', 'approved', 'submitted', 'live', 'rejected']);
const LINK_ATTRIBUTE_EVIDENCE = new Set(['verified', 'unknown']);
const COMMERCIAL_PRIORITIES = new Set(['high', 'medium', 'low']);
const INDEX_REPAIR_MECHANISMS = new Set([
  'internal-link',
  'canonical',
  'robots',
  'sitemap',
  'redirect',
  'thin-render',
  'cooldown',
  'owner-request-indexing',
  'none',
]);

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const nonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;
const positiveInteger = (value) => Number.isInteger(value) && value > 0;
const isoTimestamp = (value) =>
  present(value) && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));

function validateShared(contract, errors) {
  if (!CONTRACT_VERSIONS.has(contract.version)) errors.push('version must be 1 or 2');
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

function sameSiteUrl(value, siteUrl) {
  try {
    return new URL(value).hostname.replace(/^www\./, '') === new URL(siteUrl).hostname.replace(/^www\./, '');
  } catch {
    return false;
  }
}

function validateDemandEvidence(demand, label, errors) {
  if (!demand || typeof demand !== 'object' || Array.isArray(demand)) {
    errors.push(`${label} demand object is required`);
    return;
  }
  if (!['evidenced', 'none'].includes(demand.status)) {
    errors.push(`${label} demand status must be evidenced or none`);
  }
  if (demand.status === 'evidenced') {
    if (!present(demand.query)) errors.push(`${label} evidenced demand query is required`);
    if (!present(demand.source)) errors.push(`${label} evidenced demand source is required`);
    const hasMetric = nonNegativeInteger(demand.impressions28d)
      || (typeof demand.monthlyVolume === 'number' && Number.isFinite(demand.monthlyVolume) && demand.monthlyVolume >= 0);
    if (!hasMetric) errors.push(`${label} evidenced demand requires impressions28d or monthlyVolume`);
  } else if (!present(demand.reason)) {
    errors.push(`${label} demand none requires a reason`);
  }
}

function validatePriorityDecisions(contract, errors) {
  if (!Array.isArray(contract.priorityDecisions)) {
    errors.push('priorityDecisions must be an array');
    return;
  }
  if (!nonNegativeInteger(contract.priorityDecisionCount)
    || contract.priorityDecisionCount !== contract.priorityDecisions.length) {
    errors.push('priorityDecisionCount must equal priorityDecisions length');
  }

  const seen = new Set();
  contract.priorityDecisions.forEach((decision, index) => {
    const label = `priorityDecisions[${index}]`;
    if (!decision || typeof decision !== 'object' || Array.isArray(decision)) {
      errors.push(`${label} must be an object`);
      return;
    }
    if (!sameSiteUrl(decision.url, contract.siteUrl)) errors.push(`${label} url must match siteUrl`);
    if (seen.has(decision.url)) errors.push(`${label} url must be unique`);
    seen.add(decision.url);
    if (!GOOGLE_INDEX_STATES.includes(decision.googleState)) errors.push(`${label} googleState is invalid`);
    if (!LIVE_INDEXABILITY_STATES.includes(decision.liveState)) errors.push(`${label} liveState is invalid`);
    if (!COMMERCIAL_PRIORITIES.has(decision.commercialPriority)) {
      errors.push(`${label} commercialPriority must be high, medium, or low`);
    }
    validateDemandEvidence(decision.demand, label, errors);
    if (!['present', 'missing', 'not-applicable'].includes(decision.internalLinkStatus)) {
      errors.push(`${label} internalLinkStatus must be present, missing, or not-applicable`);
    }
    if (!decision.parentHub || typeof decision.parentHub !== 'object') {
      errors.push(`${label} parentHub object is required`);
    } else {
      if (!['present', 'missing', 'not-applicable'].includes(decision.parentHub.status)) {
        errors.push(`${label} parentHub status must be present, missing, or not-applicable`);
      }
      if (decision.parentHub.status !== 'not-applicable' && !sameSiteUrl(decision.parentHub.url, contract.siteUrl)) {
        errors.push(`${label} parentHub url must match siteUrl`);
      }
    }
    if (!INDEX_REPAIR_MECHANISMS.has(decision.mechanism)) errors.push(`${label} mechanism is invalid`);
    if (decision.liveState === 'indexable'
      && ['unknown', 'discovered_not_indexed', 'crawled_not_indexed'].includes(decision.googleState)
      && decision.mechanism === 'none') {
      errors.push(`${label} live-indexable non-indexed URL requires a crawl-path action or cooldown decision`);
    }
    if (decision.mechanism === 'content-rewrite') {
      errors.push(`${label} must not use content-rewrite solely because the URL is unindexed`);
    }
  });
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
  if (contract.version === 2) validatePriorityDecisions(contract, errors);
}

function validateProspects(contract, errors) {
  if (!Array.isArray(contract.prospects)) {
    errors.push('prospects must be an array');
    return;
  }
  if (!nonNegativeInteger(contract.prospectCount) || contract.prospectCount !== contract.prospects.length) {
    errors.push('prospectCount must equal prospects length');
  }
  const seen = new Set();
  contract.prospects.forEach((prospect, index) => {
    const label = `prospects[${index}]`;
    if (!prospect || typeof prospect !== 'object' || Array.isArray(prospect)) {
      errors.push(`${label} must be an object`);
      return;
    }
    if (!present(prospect.domain)) errors.push(`${label} domain is required`);
    if (!PROSPECT_MECHANISMS.has(prospect.mechanism)) errors.push(`${label} mechanism is invalid`);
    if (!present(prospect.destination)) errors.push(`${label} destination is required`);
    if (!Array.isArray(prospect.relevanceEvidence)
      || prospect.relevanceEvidence.length === 0
      || !prospect.relevanceEvidence.every(present)) {
      errors.push(`${label} relevanceEvidence is required`);
    }
    if (!present(prospect.dedupeKey)) errors.push(`${label} dedupeKey is required`);
    if (seen.has(prospect.dedupeKey)) errors.push(`${label} dedupeKey must be unique`);
    seen.add(prospect.dedupeKey);
    if (!present(prospect.ownerPrerequisite)) errors.push(`${label} ownerPrerequisite is required`);
    if (!present(prospect.nextAction)) errors.push(`${label} nextAction is required`);
    if (!LINK_ATTRIBUTE_EVIDENCE.has(prospect.linkAttributeEvidence)) {
      errors.push(`${label} linkAttributeEvidence must be verified or unknown`);
    }
    if (!PROSPECT_STATUSES.has(prospect.status)) errors.push(`${label} status is invalid`);
    if (prospect.status === 'rejected' && !present(prospect.rejectionReason)) {
      errors.push(`${label} rejected status requires rejectionReason`);
    }
    if (prospect.status === 'live') {
      if (prospect.linkAttributeEvidence !== 'verified') {
        errors.push(`${label} live status requires verified linkAttributeEvidence`);
      }
      try {
        new URL(prospect.observedUrl);
      } catch {
        errors.push(`${label} live status requires an absolute observedUrl`);
      }
    }
  });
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
  if (contract.version === 2) validateProspects(contract, errors);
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
  const errors = contracts.flatMap((contract, index) => {
    const errors = validateEvidenceContract(contract).map(
      (error) => `evidenceContracts[${index}]: ${error}`,
    );
    const key = `${contract?.runId ?? ''}:${contract?.kind ?? ''}`;
    if (seen.has(key)) errors.push(`evidenceContracts[${index}]: duplicate runId and kind`);
    seen.add(key);
    return errors;
  });
  if (contracts.length > 0 && contracts.at(-1)?.version !== 2) {
    errors.push(`evidenceContracts[${contracts.length - 1}]: latest contract version must be 2`);
  }
  return errors;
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
