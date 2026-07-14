#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ENV_READ = /\b(?:cat|sed|rg|grep)\b[^\n]*(?:search\.env|\.env(?:\.[\w-]+)?)(?:\s|$)/i;
const DEPLOY_COMMAND = /\b(?:vercel\s+(?:deploy|--prod)|netlify\s+deploy|firebase\s+deploy)\b/i;
const UPLOAD_BUILD = /(?:sentry-cli|sourcemaps?\s+upload|sentry\w*Plugin|withSentryConfig)/i;
const PROVIDER_MUTATION_CREDENTIALS = ['SENTRY_AUTH_TOKEN', 'VERCEL_TOKEN'];

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function validateSafeExecution({ projectRoot, command, expectedVercelProjectId, env = process.env }) {
  const errors = [];
  if (typeof command !== 'string' || !command.trim()) return ['command is required'];
  if (ENV_READ.test(command)) errors.push('verification commands must not read real env files directly');
  if (DEPLOY_COMMAND.test(command)) errors.push('verification command must not deploy or mutate a hosting provider');

  const packagePath = path.join(projectRoot, 'package.json');
  if (existsSync(packagePath) && /\bbuild\b/i.test(command)) {
    const scripts = readJson(packagePath).scripts ?? {};
    const scriptText = Object.values(scripts).join('\n');
    const loadedMutationCredentials = PROVIDER_MUTATION_CREDENTIALS.filter((key) => Boolean(env[key]));
    if (UPLOAD_BUILD.test(scriptText) && loadedMutationCredentials.length > 0) {
      errors.push(`build may upload provider artifacts while mutation credentials are loaded: ${loadedMutationCredentials.join(', ')}`);
    }
  }

  const vercelProjectPath = path.join(projectRoot, '.vercel', 'project.json');
  if (existsSync(vercelProjectPath)) {
    const project = readJson(vercelProjectPath);
    if (!expectedVercelProjectId) {
      errors.push('expected Vercel project id is required for a linked project');
    } else if (project.projectId !== expectedVercelProjectId) {
      errors.push('linked Vercel project id does not match the expected project');
    }
  }
  return errors;
}

if (process.argv[1]?.endsWith('validate-safe-execution.mjs')) {
  const [projectRoot = '.', ...args] = process.argv.slice(2);
  const commandIndex = args.indexOf('--command');
  const expectedIndex = args.indexOf('--expected-vercel-project-id');
  const command = commandIndex >= 0 ? args[commandIndex + 1] : '';
  const expectedVercelProjectId = expectedIndex >= 0 ? args[expectedIndex + 1] : null;
  const errors = validateSafeExecution({ projectRoot: path.resolve(projectRoot), command, expectedVercelProjectId });
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log('safe execution preflight valid');
}
