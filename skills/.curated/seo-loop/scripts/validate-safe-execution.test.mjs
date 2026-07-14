import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateSafeExecution } from './validate-safe-execution.mjs';

function project({ scripts = {}, vercelProjectId = null } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'seo-safe-execution-'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts }));
  if (vercelProjectId) {
    mkdirSync(join(root, '.vercel'));
    writeFileSync(join(root, '.vercel', 'project.json'), JSON.stringify({ projectId: vercelProjectId, orgId: 'org' }));
  }
  return root;
}

test('accepts a read-only build with no provider mutation credentials', () => {
  const root = project({ scripts: { build: 'next build' } });
  assert.deepEqual(validateSafeExecution({ projectRoot: root, command: 'npm run build', env: {} }), []);
});

test('rejects direct reads of secret env files', () => {
  const root = project();
  assert.match(
    validateSafeExecution({ projectRoot: root, command: 'rg GOOGLE search.env', env: {} }).join('\n'),
    /must not read real env files/,
  );
});

test('rejects deployment commands during local verification', () => {
  const root = project();
  assert.match(
    validateSafeExecution({ projectRoot: root, command: 'vercel deploy --prod', env: {} }).join('\n'),
    /must not deploy/,
  );
});

test('rejects upload-capable builds while provider mutation credentials are loaded', () => {
  const root = project({ scripts: { build: 'next build', postbuild: 'sentry-cli sourcemaps upload .next' } });
  assert.match(
    validateSafeExecution({
      projectRoot: root,
      command: 'npm run build',
      env: { SENTRY_AUTH_TOKEN: 'x' },
    }).join('\n'),
    /SENTRY_AUTH_TOKEN/,
  );
});

test('requires an exact expected Vercel project identity', () => {
  const root = project({ vercelProjectId: 'project-correct' });
  assert.match(
    validateSafeExecution({ projectRoot: root, command: 'npm run test', env: {} }).join('\n'),
    /expected Vercel project id/,
  );
  assert.match(
    validateSafeExecution({
      projectRoot: root,
      command: 'npm run test',
      expectedVercelProjectId: 'project-wrong',
      env: {},
    }).join('\n'),
    /does not match/,
  );
  assert.deepEqual(validateSafeExecution({
    projectRoot: root,
    command: 'npm run test',
    expectedVercelProjectId: 'project-correct',
    env: {},
  }), []);
});
