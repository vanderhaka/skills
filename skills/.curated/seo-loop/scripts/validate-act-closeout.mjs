#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const isoTimestamp = (value) => present(value) && !Number.isNaN(Date.parse(value));

function routeKey(value) {
  if (!present(value)) return null;
  try {
    return new URL(value).pathname;
  } catch {
    return value.startsWith('/') ? value : null;
  }
}

function sameHost(left, right) {
  try {
    return new URL(left).hostname.replace(/^www\./, '') === new URL(right).hostname.replace(/^www\./, '');
  } catch {
    return false;
  }
}

export function validateActCloseout({ tracker, receipt, repository }) {
  const errors = [];
  if (!tracker || typeof tracker !== 'object') return ['tracker object is required'];
  if (!receipt || typeof receipt !== 'object') return ['receipt object is required'];
  if (!repository || typeof repository !== 'object') return ['repository evidence is required'];
  if (receipt.version !== 1) errors.push('receipt version must be 1');
  if (!present(receipt.runId)) errors.push('receipt runId is required');
  if (!present(receipt.baseSha) || !present(receipt.headSha)) errors.push('receipt baseSha and headSha are required');
  if (repository.commitCount !== 1) errors.push('ACT closeout requires exactly one implementation commit');
  if (repository.headSha !== receipt.headSha) errors.push('repository HEAD must equal receipt headSha');

  const changedFiles = Array.isArray(repository.changedFiles) ? repository.changedFiles : [];
  if (!changedFiles.includes('docs/seo-loop/tracker.json')) {
    errors.push('implementation commit must include docs/seo-loop/tracker.json');
  }
  if (!changedFiles.includes('docs/seo-loop/ledger.html')) {
    errors.push('implementation commit must include docs/seo-loop/ledger.html');
  }

  const completed = Array.isArray(tracker.completedRuns)
    ? tracker.completedRuns.find((entry) => entry?.runId === receipt.runId)
    : null;
  const remediation = Array.isArray(tracker.remediationContracts)
    ? tracker.remediationContracts.find((entry) => entry?.runId === receipt.runId)
    : null;
  if (!completed && !remediation) errors.push('receipt runId must exist in completedRuns or remediationContracts');
  const contract = Array.isArray(tracker.forwardMotionContracts)
    ? tracker.forwardMotionContracts.find((entry) => entry?.runId === receipt.runId)
    : null;
  if (!remediation && (!contract || contract.version !== 2)) {
    errors.push('ACT receipt runId requires a version 2 forward-motion contract');
  }
  const cooldownRoutes = remediation?.routes ?? [completed].filter(Boolean);
  for (const route of cooldownRoutes) {
    const cooldownKey = routeKey(route?.url);
    if (!cooldownKey || !present(tracker.routeCooldowns?.[cooldownKey])) {
      errors.push(`completed route must have a recorded cooldown: ${route?.url ?? 'unknown'}`);
    }
  }

  if (receipt.deploymentCount !== 1) errors.push('ACT closeout requires exactly one production deployment');
  const deployment = receipt.deployment;
  if (!deployment || typeof deployment !== 'object') {
    errors.push('deployment proof is required');
  } else {
    if (!present(deployment.id)) errors.push('deployment id is required');
    if (deployment.status !== 'ready') errors.push('deployment status must be ready');
    if (deployment.commitSha !== receipt.headSha) errors.push('deployment commitSha must equal receipt headSha');
    if (!present(deployment.productionUrl)) errors.push('deployment productionUrl is required');
  }

  const live = receipt.liveProof;
  if (!live || typeof live !== 'object') {
    errors.push('liveProof is required');
  } else {
    if (!sameHost(live.url, tracker.siteUrl)) errors.push('liveProof url must match tracker.siteUrl');
    if (!isoTimestamp(live.observedAt)) errors.push('liveProof observedAt must be an ISO timestamp');
    if (live.result !== 'success') errors.push('liveProof result must be success');
  }
  return errors;
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

if (process.argv[1]?.endsWith('validate-act-closeout.mjs')) {
  const [trackerPath, receiptPath] = process.argv.slice(2);
  if (!trackerPath || !receiptPath) {
    console.error('Usage: validate-act-closeout.mjs <tracker.json> <ephemeral-receipt.json>');
    process.exit(2);
  }
  const tracker = JSON.parse(readFileSync(trackerPath, 'utf8'));
  const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'));
  const headSha = git(['rev-parse', 'HEAD']);
  const repository = {
    headSha,
    commitCount: Number(git(['rev-list', '--count', `${receipt.baseSha}..${headSha}`])),
    changedFiles: git(['diff-tree', '--no-commit-id', '--name-only', '-r', headSha]).split(/\r?\n/).filter(Boolean),
    trackerPath: path.relative(process.cwd(), trackerPath),
  };
  const errors = validateActCloseout({ tracker, receipt, repository });
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`ACT closeout valid: ${receipt.runId}`);
}
