#!/usr/bin/env node
import { readFileSync } from 'node:fs';

export const LANES = [
  'onPage',
  'technical',
  'internalLinks',
  'contentRefresh',
  'authority',
  'measurementRepair',
];
const ACTION_OUTCOMES = new Set(['shipped', 'drafted', 'repaired']);
const OUTCOMES = new Set([...ACTION_OUTCOMES, 'no-op']);
const BROAD_LOCAL_BLOCKERS = new Set(['local', 'localseo']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const evidencePresent = (value) => Array.isArray(value) && value.length > 0 && value.every(present);
const compact = (value) => (typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]+/g, '') : '');

const isIsoDateOrTimestamp = (value) => {
  if (!present(value)) return false;
  if (ISO_DATE.test(value)) {
    const timestamp = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(timestamp) && new Date(timestamp).toISOString().startsWith(value);
  }
  return ISO_TIMESTAMP.test(value) && !Number.isNaN(Date.parse(value));
};

const validateEvidence = (value, label) => {
  if (!Array.isArray(value) || value.length === 0) return [`${label} is required`];

  return value.flatMap((entry, index) => {
    const entryLabel = `${label}[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return [`${entryLabel} must be an object`];
    }

    const errors = [];
    if (!present(entry.kind)) errors.push(`${entryLabel} kind is required`);
    if (!present(entry.source)) errors.push(`${entryLabel} source is required`);
    if (!isIsoDateOrTimestamp(entry.observedAt)) {
      errors.push(`${entryLabel} observedAt must be an ISO 8601 date or timestamp`);
    }
    if (!present(entry.result)) errors.push(`${entryLabel} result is required`);
    if (Object.hasOwn(entry, 'artifact') && !present(entry.artifact)) {
      errors.push(`${entryLabel} artifact must be a non-empty string when present`);
    }
    return errors;
  });
};

const isOwnerGatedAction = (type) => {
  const value = compact(type);
  if (value.includes('draft')) return false;
  return value.includes('indexnow')
    || value.includes('requestindexing')
    || value.includes('indexingrequest')
    || (value.includes('sitemap') && (value.includes('submit') || value.includes('submission')))
    || (value.includes('directory') && (value.includes('submit') || value.includes('submission')))
    || (value.includes('profile') && (value.includes('submit') || value.includes('submission')))
    || (value.includes('outreach') && (value.includes('send') || value.includes('sent')))
    || (value.includes('disavow') && (value.includes('upload') || value.includes('submit')));
};

const hasActionTimeOwnerApproval = (evidence, contractDate) => Array.isArray(evidence)
  && evidence.some((entry) => entry
    && typeof entry === 'object'
    && !Array.isArray(entry)
    && compact(entry.kind) === 'owneractionapproval'
    && (compact(entry.source).includes('owner') || compact(entry.source).includes('user'))
    && typeof entry.result === 'string'
    && entry.result.trim().toLowerCase() === 'approved'
    && ISO_TIMESTAMP.test(entry.observedAt || '')
    && !Number.isNaN(Date.parse(entry.observedAt))
    && entry.observedAt.startsWith(`${contractDate}T`));

export function validateForwardMotionContract(contract) {
  const errors = [];
  if (!contract || typeof contract !== 'object' || Array.isArray(contract)) {
    return ['contract must be an object'];
  }
  if (contract.version !== 1) errors.push('version must be 1');
  if (!present(contract.runId)) errors.push('runId is required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(contract.date || '')) errors.push('date must be YYYY-MM-DD');
  if (!OUTCOMES.has(contract.outcome)) errors.push('outcome must be shipped, drafted, repaired, or no-op');
  if (!Array.isArray(contract.blockedLanes)) {
    errors.push('blockedLanes must be an array');
  } else {
    contract.blockedLanes.forEach((blocked, index) => {
      if (!present(blocked?.lane)) errors.push(`blockedLanes[${index}] lane is required`);
      if (BROAD_LOCAL_BLOCKERS.has(compact(blocked?.lane))) {
        errors.push(`blocked lane ${blocked.lane} is too broad; use gbpProviderAccess`);
      }
      if (!present(blocked?.reason)) errors.push(`blockedLanes[${index}] reason is required`);
      errors.push(...validateEvidence(blocked?.evidence, `blockedLanes[${index}] evidence`));
      if (!present(blocked?.parkedUntil)) errors.push(`blockedLanes[${index}] parkedUntil is required`);
    });
  }
  if (!contract.lanes || typeof contract.lanes !== 'object') {
    errors.push('lanes object is required');
  } else {
    for (const lane of LANES) {
      const entry = contract.lanes[lane];
      if (!entry) {
        errors.push(`lane ${lane} is required`);
        continue;
      }
      if (!['completed', 'exhausted'].includes(entry.status)) {
        errors.push(`lane ${lane} status must be completed or exhausted`);
      }
      errors.push(...validateEvidence(entry.evidence, `lane ${lane} evidence`));
    }
  }

  if (ACTION_OUTCOMES.has(contract.outcome)) {
    const action = contract.meaningfulAction;
    if (!action || typeof action !== 'object') {
      errors.push(`${contract.outcome} outcome requires meaningfulAction`);
    } else {
      if (!LANES.includes(action.lane)) errors.push('meaningfulAction lane is invalid');
      if (!present(action.type)) errors.push('meaningfulAction type is required');
      if (!present(action.target)) errors.push('meaningfulAction target is required');
      if (!present(action.expectedEffect)) errors.push('meaningfulAction expectedEffect is required');
      errors.push(...validateEvidence(action.evidence, 'meaningfulAction evidence'));
      if (!evidencePresent(action.proof)) errors.push('meaningfulAction proof is required');
      if (LANES.includes(action.lane) && contract.lanes?.[action.lane]?.status !== 'completed') {
        errors.push('meaningfulAction lane must be completed');
      }
      if (isOwnerGatedAction(action.type) && !hasActionTimeOwnerApproval(action.evidence, contract.date)) {
        errors.push(`${action.type} requires explicit action-time owner approval evidence`);
      }
    }
  }

  if (contract.outcome === 'no-op') {
    if (contract.meaningfulAction != null) errors.push('no-op must not include meaningfulAction');
    for (const lane of LANES) {
      if (contract.lanes?.[lane]?.status !== 'exhausted') {
        errors.push(`no-op requires lane ${lane} to be exhausted`);
      }
    }
  }
  return errors;
}

export function validateTracker(tracker) {
  const contracts = tracker?.forwardMotionContracts;
  if (!Array.isArray(contracts)) return ['tracker.forwardMotionContracts must be an array'];
  return contracts.flatMap((contract, index) =>
    validateForwardMotionContract(contract).map((error) => `forwardMotionContracts[${index}]: ${error}`)
  );
}

if (process.argv[1]?.endsWith('validate-forward-motion.mjs')) {
  const path = process.argv[2];
  if (!path) {
    console.error('Usage: validate-forward-motion.mjs <tracker.json>');
    process.exit(2);
  }
  const errors = validateTracker(JSON.parse(readFileSync(path, 'utf8')));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`forward-motion contracts valid: ${JSON.parse(readFileSync(path, 'utf8')).forwardMotionContracts.length}`);
}
