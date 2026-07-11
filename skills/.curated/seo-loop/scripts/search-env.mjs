#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const CANONICAL_SERPAPI_KEY = 'SERPAPI_KEY'
const SERPAPI_ALIASES = ['SERPAPI_API_KEY', 'SERP_API_KEY']
const SEARCH_ENV_KEYS = [
  'SERPAPI_KEY',
  'SERPAPI_API_KEY',
  'SERP_API_KEY',
  'GOOGLE_GSC_CLIENT_EMAIL',
  'GOOGLE_GSC_PRIVATE_KEY',
  'GOOGLE_GSC_SITE_URL',
  'DATAFORSEO_LOGIN',
  'DATAFORSEO_PASSWORD',
]
const SHARED_SEARCH_ENV_FILE = path.join(os.homedir(), '.codex', 'secrets', 'search.env')
const SHELL_SNIPPET = [
  '# Shared local SEO/search credentials. Secret values live outside git.',
  'if [ -r "$HOME/.codex/secrets/search.env" ]; then',
  '  source "$HOME/.codex/secrets/search.env"',
  'fi',
].join('\n')

function parseSearchEnvText(text) {
  const values = {}

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const normalized = line.startsWith('export ') ? line.slice('export '.length).trim() : line
    const equalsIndex = normalized.indexOf('=')
    if (equalsIndex === -1) continue

    const key = normalized.slice(0, equalsIndex).trim()
    if (!SEARCH_ENV_KEYS.includes(key)) continue

    values[key] = parseEnvValue(normalized.slice(equalsIndex + 1).trim())
  }

  return values
}

function normalizeSearchEnv(values) {
  const env = {}
  const present = Object.fromEntries(SEARCH_ENV_KEYS.map((key) => [key, Boolean(values[key])]))
  let serpApiSourceKey = null

  if (values.SERPAPI_KEY && !isShellReference(values.SERPAPI_KEY)) {
    env.SERPAPI_KEY = values.SERPAPI_KEY
    serpApiSourceKey = 'SERPAPI_KEY'
  } else {
    for (const alias of SERPAPI_ALIASES) {
      if (values[alias] && !isShellReference(values[alias])) {
        env.SERPAPI_KEY = values[alias]
        serpApiSourceKey = alias
        break
      }
    }
  }

  for (const key of [
    'GOOGLE_GSC_CLIENT_EMAIL',
    'GOOGLE_GSC_PRIVATE_KEY',
    'GOOGLE_GSC_SITE_URL',
    'DATAFORSEO_LOGIN',
    'DATAFORSEO_PASSWORD',
  ]) {
    if (values[key]) env[key] = values[key]
  }

  return {
    canonicalSerpApiKey: CANONICAL_SERPAPI_KEY,
    env,
    present,
    serpApiSourceKey,
  }
}

function getSearchEnvStatus(cwd = process.cwd(), env = process.env) {
  const envFile = findSearchEnvFile(cwd, env)
  const processValues = Object.fromEntries(
    SEARCH_ENV_KEYS.filter((key) => env[key]).map((key) => [key, env[key]]),
  )
  const envFileValues = envFile ? parseSearchEnvText(fs.readFileSync(envFile, 'utf8')) : {}
  const values = { ...envFileValues, ...processValues }
  const normalized = normalizeSearchEnv(values)

  return {
    envFileFound: Boolean(envFile),
    envFile,
    sharedEnvFile: SHARED_SEARCH_ENV_FILE,
    canonicalSerpApiKey: normalized.canonicalSerpApiKey,
    serpApiSourceKey: normalized.serpApiSourceKey,
    present: normalized.present,
    presentInProcess: Object.fromEntries(
      SEARCH_ENV_KEYS.map((key) => [key, Boolean(processValues[key])]),
    ),
    presentInEnvFile: Object.fromEntries(
      SEARCH_ENV_KEYS.map((key) => [key, Boolean(envFileValues[key])]),
    ),
    loaded: Object.fromEntries(Object.keys(normalized.env).map((key) => [key, true])),
    aliasWarning:
      normalized.serpApiSourceKey && normalized.serpApiSourceKey !== CANONICAL_SERPAPI_KEY
        ? `${normalized.serpApiSourceKey} was found and mapped to ${CANONICAL_SERPAPI_KEY}; use ${CANONICAL_SERPAPI_KEY} going forward.`
        : null,
    env: normalized.env,
  }
}

function ensureSharedSearchEnv(cwd = process.cwd(), env = process.env) {
  const before = getSearchEnvStatus(cwd, env)
  const sourceKeyPresent = Boolean(before.env.SERPAPI_KEY)

  ensurePrivateDir(path.dirname(SHARED_SEARCH_ENV_FILE))

  if (sourceKeyPresent) {
    upsertSerpApiKey(SHARED_SEARCH_ENV_FILE, before.env.SERPAPI_KEY)
  } else if (!fs.existsSync(SHARED_SEARCH_ENV_FILE)) {
    fs.writeFileSync(SHARED_SEARCH_ENV_FILE, '# Shared SEO/search credentials.\n', { mode: 0o600 })
  }

  chmodIfExists(SHARED_SEARCH_ENV_FILE, 0o600)
  ensureShellSourceSnippet()

  const after = getSearchEnvStatus(cwd, env)
  return {
    ...printableStatus(after),
    ensuredSharedEnvFile: fs.existsSync(SHARED_SEARCH_ENV_FILE),
    shellSourceConfigured: shellSourceConfigured(),
    setupComplete: Boolean(after.loaded.SERPAPI_KEY),
  }
}

function parseEnvValue(value) {
  if (!value) return ''

  const quote = value[0]
  if ((quote === '"' || quote === "'") && value.endsWith(quote)) {
    const unquoted = value.slice(1, -1)
    return quote === '"'
      ? unquoted.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\$/g, '$')
      : unquoted.replace(/'\\''/g, "'")
  }

  const commentStart = value.search(/\s#/)
  return commentStart === -1 ? value : value.slice(0, commentStart).trim()
}

function isShellReference(value) {
  return value === '$SERPAPI_KEY' || value === '${SERPAPI_KEY}'
}

function findSearchEnvFile(cwd, env) {
  for (const explicitFile of [env.SEO_GROWTH_SEARCH_ENV_FILE, env.CODEX_SEARCH_ENV_FILE]) {
    if (explicitFile && fs.existsSync(explicitFile)) return path.resolve(explicitFile)
  }

  const repoRoot = getRepoRoot(cwd)
  const candidates = [
    SHARED_SEARCH_ENV_FILE,
    repoRoot ? path.join(repoRoot, '.env.local') : null,
    repoRoot ? path.join(repoRoot, '.env') : null,
    ...getWorktreeRoots(repoRoot || cwd).flatMap((root) => [
      path.join(root, '.env.local'),
      path.join(root, '.env'),
    ]),
  ].filter(Boolean)

  const seen = new Set()
  for (const candidate of candidates) {
    const resolved = path.resolve(candidate)
    if (seen.has(resolved)) continue
    seen.add(resolved)
    if (fs.existsSync(resolved)) return resolved
  }

  return null
}

function getRepoRoot(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return null
  }
}

function getWorktreeRoots(cwd) {
  try {
    const output = execFileSync('git', ['worktree', 'list', '--porcelain'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })

    return output
      .split(/\r?\n/)
      .filter((line) => line.startsWith('worktree '))
      .map((line) => line.slice('worktree '.length).trim())
      .sort(
        (a, b) =>
          Number(a.includes('/.codex/worktrees/')) - Number(b.includes('/.codex/worktrees/')),
      )
  } catch {
    return []
  }
}

function upsertSerpApiKey(filePath, value) {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : ''
  const cleaned = existing
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim()
      return !/^(export\s+)?SERPAPI_KEY=/.test(trimmed)
        && !/^(export\s+)?SERPAPI_API_KEY=/.test(trimmed)
        && !/^(export\s+)?SERP_API_KEY=/.test(trimmed)
    })
    .join('\n')
    .trimEnd()

  const block = [
    'export SERPAPI_KEY=' + shellSingleQuote(value),
    'export SERPAPI_API_KEY="$SERPAPI_KEY"',
    'export SERP_API_KEY="$SERPAPI_KEY"',
  ].join('\n')

  fs.writeFileSync(filePath, `${cleaned ? `${cleaned}\n\n` : ''}${block}\n`, { mode: 0o600 })
}

function shellSingleQuote(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`
}

function ensurePrivateDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true, mode: 0o700 })
  fs.chmodSync(dirPath, 0o700)
}

function chmodIfExists(filePath, mode) {
  if (fs.existsSync(filePath)) fs.chmodSync(filePath, mode)
}

function ensureShellSourceSnippet() {
  const zshrc = path.join(os.homedir(), '.zshrc')
  const existing = fs.existsSync(zshrc) ? fs.readFileSync(zshrc, 'utf8') : ''
  if (existing.includes('.codex/secrets/search.env')) return

  const prefix = existing && !existing.endsWith('\n') ? '\n\n' : existing ? '\n' : ''
  fs.appendFileSync(zshrc, `${prefix}${SHELL_SNIPPET}\n`)
}

function shellSourceConfigured() {
  const zshrc = path.join(os.homedir(), '.zshrc')
  return fs.existsSync(zshrc) && fs.readFileSync(zshrc, 'utf8').includes('.codex/secrets/search.env')
}

function printableStatus(status) {
  const {
    env: _env,
    envFile: _envFile,
    sharedEnvFile: _sharedEnvFile,
    ...safeStatus
  } = status
  return {
    ...safeStatus,
    envSource: status.envFile
      ? status.envFile === status.sharedEnvFile ? 'shared' : 'local-or-explicit'
      : null,
    capabilities: {
      serp: Boolean(status.env.SERPAPI_KEY),
      gsc: Boolean(
        status.env.GOOGLE_GSC_CLIENT_EMAIL
          && status.env.GOOGLE_GSC_PRIVATE_KEY
          && status.env.GOOGLE_GSC_SITE_URL
      ),
      volume: Boolean(status.env.DATAFORSEO_LOGIN && status.env.DATAFORSEO_PASSWORD),
    },
  }
}

function modeRequirements(mode) {
  const requirements = {
    MEASURE: ['gsc', 'volume'],
    ACT: ['gsc', 'volume', 'serp'],
    OFFPAGE: ['serp'],
    STRATEGY: ['gsc'],
  }
  return requirements[mode] || []
}

function printUsage() {
  console.error('Usage:')
  console.error('  node search-env.mjs --ensure')
  console.error('  node search-env.mjs --check [--mode MEASURE|ACT|OFFPAGE|STRATEGY]')
  console.error('  node search-env.mjs -- <command> [args...]')
}

const args = process.argv.slice(2)

if (args.length === 0 || args[0] === '--check') {
  const status = getSearchEnvStatus()
  const safeStatus = printableStatus(status)
  const modeIndex = args.indexOf('--mode')
  const mode = modeIndex >= 0 ? String(args[modeIndex + 1] || '').toUpperCase() : null
  if (modeIndex >= 0 && !['MEASURE', 'ACT', 'OFFPAGE', 'STRATEGY'].includes(mode)) {
    printUsage()
    process.exit(64)
  }
  const requiredForMode = mode ? modeRequirements(mode) : ['serp']
  const missingForMode = requiredForMode.filter((name) => !safeStatus.capabilities[name])
  console.log(JSON.stringify({ ...safeStatus, mode, requiredForMode, missingForMode }, null, 2))
  process.exit(missingForMode.length === 0 ? 0 : 2)
}

if (args[0] === '--ensure') {
  const status = ensureSharedSearchEnv()
  console.log(JSON.stringify(status, null, 2))
  process.exit(status.setupComplete ? 0 : 2)
}

if (args[0] === '--' && args.length >= 2) {
  const status = getSearchEnvStatus()
  if (!status.loaded.SERPAPI_KEY) {
    console.error('SERPAPI_KEY is not available. Run search-env.mjs --ensure first.')
    process.exit(2)
  }

  const child = spawnSync(args[1], args.slice(2), {
    cwd: process.cwd(),
    env: { ...process.env, ...status.env },
    stdio: 'inherit',
  })

  if (child.error) {
    console.error(child.error.message)
    process.exit(1)
  }

  process.exit(child.status ?? 1)
}

printUsage()
process.exit(64)
