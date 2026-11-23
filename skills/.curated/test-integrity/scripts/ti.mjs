#!/usr/bin/env node
// test-integrity: stops coding agents from writing tests that only suit their own code.
// One file, no dependencies. `ti init` copies it into a repo at .test-integrity/ti.mjs,
// so worktrees, cloud sessions and CI all get the same checks.
//
// Commands: init, start, freeze-rules, freeze, unfreeze, reopen, check, referees, breakit, mutate,
//           report, finish, status, hook

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createRequire } from 'node:module';

const SELF = fileURLToPath(import.meta.url);
const VERSION = '1.0.0';

// ---------- small helpers ----------

// Inside the hook an error must reach cmdHook's catch, which blocks role agents; exiting with 1 would let the action through.
let IN_HOOK = false;
const die = (msg, code = 1) => { if (IN_HOOK) throw new Error(msg); process.stderr.write(`ti: ${msg}\n`); process.exit(code); };
const readJSON = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; } };
const writeJSON = (p, v) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n'); };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const now = () => new Date().toISOString();
const toPosix = (p) => p.split(path.sep).join('/');
// macOS and Windows file systems ignore letter case, so `Tests/x.test.ts` is the same file as `tests/x.test.ts`.
const CASE_INSENSITIVE_FS = process.platform === 'darwin' || process.platform === 'win32';
const fold = (p) => (CASE_INSENSITIVE_FS ? p.toLowerCase() : p);

function git(root, args, opts = {}) {
  try {
    const out = execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
    return opts.raw ? out.replace(/\n+$/, '') : out.trim(); // raw keeps leading spaces, e.g. porcelain status columns
  } catch (e) {
    if (opts.allowFail) return null;
    throw new Error(`git ${args.join(' ')} failed: ${(e.stderr || e.message).toString().trim()}`);
  }
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else { out[key] = next; i++; }
    } else out._.push(a);
  }
  return out;
}

function findRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.test-integrity', 'config.json'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

// Every checkout above a path, nearest first. The hook checks them all, so a config an agent writes into a
// subfolder can't stand in for the checkout around it.
function findRoots(start) {
  const out = [];
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.test-integrity', 'config.json'))) out.push(dir);
    const up = path.dirname(dir);
    if (up === dir) return out;
    dir = up;
  }
}

function requireRoot() {
  const root = findRoot(process.cwd());
  if (!root) die('no .test-integrity/config.json found. Run `node <kit>/ti.mjs init` in the repo first.');
  return root;
}

// ---------- globs ----------

// "a/**, b/{x,y}.js" -> ['a/**', 'b/{x,y}.js']: commas and spaces separate globs, except inside braces.
function splitGlobs(text) {
  const out = []; let cur = ''; let depth = 0;
  for (const ch of typeof text === 'string' ? text : '') {
    if (ch === '{') depth++; else if (ch === '}') depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === ',' || /\s/.test(ch))) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if (c === '{' && glob.indexOf('}', i) > i) {
      const end = glob.indexOf('}', i);
      re += '(?:' + glob.slice(i + 1, end).split(',').map((s) => s.replace(/[.+^$()|[\]\\]/g, '\\$&')).join('|') + ')';
      i = end;
    } else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$', CASE_INSENSITIVE_FS ? 'i' : '');
}

function makeMatcher(globs) {
  const res = globs.map(globToRegex);
  return (rel) => res.some((r) => r.test(rel));
}

// Literal fragments of protected globs, used to spot protected paths inside shell commands.
function literalFragments(globs) {
  const frags = new Set();
  for (const g of globs) {
    for (const part of g.split(/\*\*|\*|\?|\{[^}]*\}/)) {
      const p = part.replace(/^\/+/, '');
      if (p.length >= 4) frags.add(p);
    }
  }
  return [...frags];
}

// ---------- config & state ----------

const DEFAULT_PROTECTED = [
  'tests/**', 'e2e/**', '**/__tests__/**', '**/__mocks__/**', '**/__snapshots__/**', '**/*.snap', '**/*.test.*', '**/*.spec.*',
  'vitest.*', 'vitest*.config.*', '**/vitest.config.*', '**/vitest.workspace.*', '**/vitest.projects.*', 'vitest.setup.*', 'jest.config.*', 'jest.setup.*', 'jest.*.js',
  'playwright*.config.*', 'stryker*.config.*', 'stryker*.conf.*', 'patches/**', '.husky/**', '.githooks/**', '.npmrc', '**/.npmrc', '.yarnrc', '.yarnrc.yml', '.pnpmfile.cjs', 'bunfig.toml',
  '.test-integrity/**', '.claude/settings.json', '.claude/agents/ti-*.md', '.claude/skills/test-integrity/**', '.github/workflows/test-integrity.yml', '.github/workflows/test-integrity-tests.yml',
];

const FROZEN_REF = 'refs/worktree/ti-frozen'; // per-worktree, so parallel runs in separate worktrees don't clash
let CONFIG_REF = null; // set by --config-ref: read config from a trusted branch (CI) instead of the working tree
function loadConfig(root) {
  let cfg = null;
  if (CONFIG_REF) { try { cfg = JSON.parse(git(root, ['show', `${CONFIG_REF}:.test-integrity/config.json`])); } catch { die(`could not read .test-integrity/config.json from ${CONFIG_REF}`); } }
  else {
    // While tests are frozen, trust the config in the frozen commit, not the (editable) working tree.
    const frozen = git(root, ['show', `${FROZEN_REF}:.test-integrity/config.json`], { allowFail: true });
    cfg = frozen ? JSON.parse(frozen) : readJSON(path.join(root, '.test-integrity', 'config.json'), null);
  }
  if (!cfg) die('could not read .test-integrity/config.json');
  cfg.rulesFile = cfg.rulesFile || 'tests/RULES.md';
  cfg.protected = cfg.protected || DEFAULT_PROTECTED;
  cfg.ignoreForOrdering = cfg.ignoreForOrdering || ['**/*.md', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb'];
  cfg.highRiskTags = cfg.highRiskTags || ['money', 'privacy', 'security', 'data'];
  return cfg;
}

const statePath = (root) => path.join(root, '.test-integrity', 'state.json');
const loadState = (root) => readJSON(statePath(root), { phase: 'open' });
const saveState = (root, s) => writeJSON(statePath(root), s);
const runDir = (root, slug) => path.join(root, '.test-integrity', 'runs', slug);
// Live evidence for a run sits in this checkout's own git dir (agents can't write there, and worktrees don't share it).
// `ti finish` copies it into the run folder and commits it.
function liveDir(root, slug) {
  const gd = git(root, ['rev-parse', '--git-dir'], { allowFail: true }) || '.git';
  return path.join(path.resolve(root, gd), 'ti', slug);
}
// Read a live evidence file, falling back to the committed copy of a finished run.
const evidencePath = (root, slug, name) => (fs.existsSync(path.join(liveDir(root, slug), name)) ? path.join(liveDir(root, slug), name) : path.join(runDir(root, slug), name));

// Paths the tool writes itself. Agents can't touch them, but the tool can.
const isRunEvidence = (rel) => fold(rel).startsWith('.test-integrity/runs/');

function classify(cfg, rel) {
  const isProtected = makeMatcher(cfg.protected);
  if (fold(rel) === fold(cfg.rulesFile)) return 'rules';
  if (isProtected(rel)) return 'protected';
  return 'app';
}

// The check names a workflow's jobs report: each job's own `name:` if it has one, otherwise its id.
// A name that is only an expression could be anything, so it comes back as '*'.
function workflowCheckNames(text) {
  const lines = text.split('\n');
  const jobsAt = lines.findIndex((l) => /^jobs:\s*(?:#.*)?$/.test(l));
  if (jobsAt < 0) return [];
  const indentOf = (l) => l.match(/^ */)[0].length;
  const meaningful = (l) => l.trim() && !/^\s*#/.test(l);
  const out = [];
  let jobIndent = null; let keyIndent = null; let id = null; let named = null;
  const flush = () => { if (id !== null) out.push(named ?? id); };
  for (let i = jobsAt + 1; i < lines.length; i++) {
    const l = lines[i];
    if (!meaningful(l)) continue;
    const ind = indentOf(l);
    if (ind === 0) break; // next top-level key
    if (jobIndent === null) jobIndent = ind;
    if (ind === jobIndent) {
      flush();
      const m = l.match(/^\s*["']?([\w-]+)["']?\s*:\s*(?:#.*)?$/);
      id = m ? m[1] : null; named = null; keyIndent = null;
      continue;
    }
    if (id === null || ind < jobIndent) continue;
    if (keyIndent === null) keyIndent = ind;
    if (ind !== keyIndent) continue;
    const nm = l.match(/^\s*name\s*:\s*(.*?)\s*(?:#.*)?$/);
    if (nm) {
      const v = nm[1].replace(/^(["'])(.*)\1$/, '$2').trim();
      named = /^\$\{\{[^}]*\}\}$/.test(v) ? '*' : v;
    }
  }
  flush();
  return out;
}

// ---------- rules file ----------

function parseRules(text) {
  const rules = [];
  let section = null;
  for (const line of text.split('\n')) {
    const h = line.match(/^##\s+(?!#)(.+?)\s*$/);
    if (h) { section = h[1].trim(); continue; }
    const m = line.match(/^\s*-\s*(~~)?\[(R\d+)\]\s*(?:\(([^)]*)\))?\s*(.+?)\s*$/);
    if (m) {
      const retired = Boolean(m[1]) || /\(retired\)/i.test(m[4]);
      rules.push({ id: m[2], tags: (m[3] || '').split(/[,\s]+/).filter(Boolean).map((t) => t.toLowerCase()), text: m[4].replace(/~~/g, '').trim(), section, retired });
    }
  }
  return rules;
}

function loadRules(root, cfg) {
  const p = path.join(root, cfg.rulesFile);
  if (!fs.existsSync(p)) return [];
  return parseRules(fs.readFileSync(p, 'utf8'));
}

// ---------- test files ----------

function listTrackedAndNew(root) {
  const tracked = (git(root, ['ls-files'], { allowFail: true }) || '').split('\n').filter(Boolean);
  const untracked = (git(root, ['ls-files', '--others', '--exclude-standard'], { allowFail: true }) || '').split('\n').filter(Boolean);
  return [...new Set([...tracked, ...untracked])].filter((f) => fs.existsSync(path.join(root, f)));
}

const TEST_FILE_RE = /\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)(__tests__|tests|e2e)\/.*\.[cm]?[jt]sx?$/;

function testFiles(root, cfg) {
  const isProtected = makeMatcher(cfg.protected);
  return listTrackedAndNew(root).filter((f) => TEST_FILE_RE.test(f) && isProtected(f) && !f.startsWith('.test-integrity/'));
}

const TEST_DECL_RE = /\b(?:it|test)(?:\.each\s*\([\s\S]*?\))?\s*\(\s*[`'"]/g;
const countTests = (src) => (src.match(TEST_DECL_RE) || []).length;

const CHEATS = [
  { id: 'only', re: /\b(?:it|test|describe)\.only\s*\(|\bf(?:it|describe)\s*\(/g, msg: '.only (silently skips every other test)' },
  { id: 'skip', re: /\b(?:it|test|describe)\.skip\s*\(|\bx(?:it|test|describe)\s*\(|\btest\.fixme\s*\(/g, msg: 'skipped test' },
  { id: 'todo', re: /\b(?:it|test)\.todo\s*\(/g, msg: 'todo test (counts as a test, proves nothing)' },
  { id: 'literal-expect', re: /\bexpect\s*\(\s*(?:true|false|null|undefined|-?\d+(?:\.\d+)?|'[^']*'|"[^"]*"|`[^`$]*`)\s*\)/g, msg: 'expect() on a literal value (always passes or always fails)' },
  { id: 'empty-test', re: /\b(?:it|test)\s*\(\s*([`'"]).*?\1\s*,\s*(?:async\s*)?(?:\(\s*\)|function\s*\(\s*\))\s*(?:=>)?\s*\{\s*\}\s*\)/g, msg: 'empty test body' },
];

function cheatCounts(src) {
  const out = {};
  for (const c of CHEATS) out[c.id] = (src.match(c.re) || []).length;
  return out;
}

function ruleRefs(src) {
  return [...src.matchAll(/\[(R\d+)\]/g)].map((m) => m[1]);
}

// ---------- running tests ----------

function runShell(root, command, { timeoutMs = 20 * 60 * 1000, cwd = root, env = {} } = {}) {
  const r = spawnSync(command, { cwd, shell: true, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CI: process.env.CI || '1', FORCE_COLOR: '0', ...env } });
  return { code: r.status === null ? -1 : r.status, out: (r.stdout || '') + (r.stderr || ''), timedOut: r.error?.code === 'ETIMEDOUT' };
}

function flattenResults(json) {
  const out = [];
  if (Array.isArray(json?.testResults)) { // jest / vitest
    for (const f of json.testResults) {
      const file = f.name || f.testFilePath || '';
      const assertions = f.assertionResults || [];
      if ((f.status === 'failed' || f.message) && !assertions.some((a) => a.status === 'failed')) {
        // The file failed outside its individual tests: it couldn't load (e.g. the module doesn't exist yet),
        // or a setup/teardown hook (beforeAll/afterAll) threw. Count it as failing for every rule the file mentions.
        let refs = '';
        try { refs = [...new Set(ruleRefs(fs.readFileSync(file, 'utf8')))].map((id) => `[${id}]`).join(' '); } catch {}
        const what = assertions.length ? 'file-level failure' : 'file failed to load';
        out.push({ name: `(${what}) ${file} ${refs}`.trim(), file, status: 'failed', fileError: true, message: String(f.message || '').slice(0, 500) });
      }
      for (const a of f.assertionResults || []) {
        const name = a.fullName || [...(a.ancestorTitles || []), a.title].join(' ');
        const s = a.status === 'passed' ? 'passed' : a.status === 'failed' ? 'failed' : 'skipped';
        out.push({ name, file, status: s, titles: [...(a.ancestorTitles || []), a.title].filter((x) => typeof x === 'string') });
      }
    }
  } else if (Array.isArray(json?.suites)) { // playwright
    const walk = (suite, trail) => {
      for (const spec of suite.specs || []) {
        const st = (spec.tests || []).map((t) => t.status);
        const status = st.includes('unexpected') ? 'failed' : st.every((s) => s === 'skipped') ? 'skipped' : 'passed';
        out.push({ name: [...trail, spec.title].filter(Boolean).join(' '), file: spec.file || suite.file || '', status });
      }
      for (const s of suite.suites || []) walk(s, [...trail, s.title]);
    };
    for (const s of json.suites) walk(s, []);
  }
  return out;
}

// files: optional list of test files to run (subset); empty = whole suite.
// Vitest can exit with an error (e.g. an unhandled rejection from background code) while its JSON report says
// every test passed. The main run always exits non-zero because of the planted must-fail canaries, so the exit
// code is checked on a second, canary-free run of the same test files. Returns a problem, or null if clean.
function runnerExitProblem(root, cfg, files, cwd, info = {}) {
  if (!files.length) return null;
  const r = runResults(root, cfg, files, cwd);
  if (r.crashed) return `the test runner produced no results on a second run: ${r.tail.slice(-400)}`;
  const failed = r.tests.filter((t) => t.status === 'failed');
  info.failedNames = failed.map((t) => t.name);
  if (failed.length) return `${failed.length} test(s) failed on a second run (flaky?): ${failed.slice(0, 5).map((t) => t.name).join('; ')}`;
  if (r.code !== 0) return `the test runner exited with an error (code ${r.code}) even though every test passed. Usually an unhandled error from background code during a test. ${r.tail.slice(-400)}`.trim();
  return null;
}

// Node's built-in test runner (node --test) has no JSON reporter, so the tool brings one. It writes the same shape as
// Vitest's JSON reporter (testResults[].assertionResults[]), so everything downstream reads it the same way.
// Loaded into each test file's process under Node's test runner: every test gets its own time limit.
const NODE_TEST_TIMEOUT = String.raw`'use strict';
// test-integrity: a time limit on each test of Node's test runner (TI_TEST_TIMEOUT_MS), so a hung test fails on
// its own instead of stalling its file (the runner's own --test-timeout times whole files), and a file whose tests
// have all finished can't be kept running by something a hung test left open. Each test file gets
// its own copy of the wrapped functions, built as if written in that file, because Node records a test's file
// from the code that calls test().
(() => {
  const ms = Number(process.env.TI_TEST_TIMEOUT_MS);
  if (!(ms > 0) || globalThis.__tiTimedFor) return;
  // The runner passes --require on to each test file's process, but not to programs a test starts (which still
  // see NODE_OPTIONS), so that flag is how a test file's process knows it is one.
  const mark = '--require=' + __filename;
  if (!process.env.NODE_TEST_CONTEXT) { if (process.execArgv.includes('--test')) process.execArgv.push(mark); return; }
  if (!process.execArgv.includes(mark)) return;
  const Module = require('module');
  const vm = require('vm');
  const url = require('url');
  const real = require('node:test');
  const addLimit = (a) => {
    const o = a.findIndex((x) => x !== null && typeof x === 'object');
    if (o >= 0) { if (a[o].timeout === undefined) a[o] = { ...a[o], timeout: ms }; }
    else { const f = a.findIndex((x) => typeof x === 'function'); a.splice(f >= 0 ? f : a.length, 0, { timeout: ms }); }
    return a;
  };
  const byFile = new Map();
  function timedFor(file) {
    if (byFile.has(file)) return byFile.get(file);
    const make = vm.compileFunction('return function (...a) { return fn.apply(this, addLimit(a)); };', ['fn', 'addLimit'], { filename: file });
    const timed = (fn) => {
      if (typeof fn !== 'function') return fn;
      const w = make(fn, addLimit);
      for (const k of Reflect.ownKeys(fn)) if (!['length', 'name', 'prototype', 'arguments', 'caller'].includes(k)) { try { w[k] = fn[k]; } catch {} }
      if (typeof fn.only === 'function') w.only = make(fn.only, addLimit);
      return w;
    };
    const out = timed(real);
    out.test = timed(real.test); out.it = timed(real.it);
    byFile.set(file, out);
    return out;
  }
  Object.defineProperty(globalThis, '__tiTimedFor', { value: timedFor });
  // A hung test can leave a server open, which would keep this file running after its tests finish. Once they
  // have all finished (this hook runs then), give the file's own clean-up 30 seconds, then end the process.
  // Node's --test-force-exit does this at once and can lose the last results, so it isn't used.
  try { real.after(() => { setTimeout(() => process.stdout.write('', () => process.exit()), Number(process.env.TI_TEST_EXIT_GRACE_MS) || 30000).unref(); }); } catch {}
  const load = Module._load;
  Module._load = function (request, parent) {
    if ((request === 'node:test' || request === 'test') && parent && parent.filename) return timedFor(parent.filename);
    return load.apply(this, arguments);
  };
  // import ... from 'node:test' goes to a small module that hands out the importing file's timed functions.
  if (typeof Module.registerHooks === 'function') {
    const names = Object.keys(real).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default');
    try {
      Module.registerHooks({ resolve(spec, ctx, next) {
        if ((spec !== 'node:test' && spec !== 'test') || !String(ctx.parentURL || '').startsWith('file:')) return next(spec, ctx);
        const file = url.fileURLToPath(ctx.parentURL);
        const src = 'const t = globalThis.__tiTimedFor(' + JSON.stringify(file) + '); export default t; ' + names.map((k) => 'export const ' + k + ' = t[' + JSON.stringify(k) + '];').join(' ');
        return { url: 'data:text/javascript,' + encodeURIComponent(src), shortCircuit: true, format: 'module' };
      } });
    } catch {}
  }
})();
`;

// Loaded into every Node process of an audit dry run, so a test can't open the audited code's real files.
const DRY_RUN_GUARD = String.raw`'use strict';
// test-integrity: loaded into every Node process of an audit dry run (NODE_OPTIONS --require).
// While the dry run runs, the audited code's real files can't be opened: not the repo (its installed packages
// aside), not the tool's other copies, not git's history. Test processes also can't start programs or workers.
// Native add-ons are out of its reach.
(() => {
  const cfg = JSON.parse(process.env.TI_GUARD || 'null');
  if (!cfg || globalThis.__tiGuard) return;
  Object.defineProperty(globalThis, '__tiGuard', { value: true });
  const fs = require('fs');
  const path = require('path');
  const url = require('url');
  const Module = require('module');
  const wt = require('worker_threads');
  const realpath = fs.realpathSync.native;
  const norm = (p) => p.normalize('NFC').toLowerCase();
  const deny = cfg.deny.map(norm);
  const denyPrefix = cfg.denyPrefix.map(norm);
  const allow = cfg.allow.map(norm);
  const under = (n, d) => n === d || n.startsWith(d + '/');
  const toPath = (p) => typeof p === 'string' ? p : Buffer.isBuffer(p) ? p.toString() : p instanceof URL ? (p.protocol === 'file:' ? url.fileURLToPath(p) : null) : null;
  function resolved(p) {
    let s = path.resolve(p); const rest = [];
    for (;;) {
      try { return path.join(realpath(s), ...rest.reverse()); }
      catch { const up = path.dirname(s); if (up === s) return path.resolve(p); rest.push(path.basename(s)); s = up; }
    }
  }
  const lstat = fs.lstatSync;
  const stat = fs.statSync;
  const readdir = fs.readdirSync;
  // Calls that create, change or remove files, so a missing file still counts.
  const WRITES = /^(?:write|append|mkdir|mkdtemp|copyFile|cp|rename|link|symlink|createWriteStream|rm|rmdir|unlink|truncate|chmod|lchmod|chown|lchown|utimes|lutimes)/;
  // Any call that opens a file can be told to write with a flag ('w+' truncates): open's second argument, readFile's
  // options.flag, a stream's options.flags. Only read-only flags count as a read.
  const C = fs.constants;
  const readOnly = (f) => f == null || f === 'r' || f === 'rs' || f === 'sr' || (typeof f === 'number' && (f & (C.O_WRONLY | C.O_RDWR | C.O_CREAT | C.O_TRUNC | C.O_APPEND)) === 0);
  const flagOf = (name, args) => {
    if (/^open(?:Sync)?$/.test(name)) return args[1];
    const o = args.slice(1).find((x) => x !== null && typeof x === 'object');
    return o ? (o.flag !== undefined ? o.flag : o.flags) : undefined;
  };
  const writes = (name, args) => WRITES.test(name) || !readOnly(flagOf(name, args));
  // A folder that holds the repo or the tool's copies: removing, moving, copying or locking it reaches the real code.
  const DESTROYS = /^(?:rm|rmdir|rename|cp|chmod|lchmod|chown|lchown)(?:Sync)?$/;
  const contains = (n, x) => x === n || x.startsWith(n === '/' ? '/' : n + '/');
  const prefixDirs = denyPrefix.map((p) => p.slice(0, p.lastIndexOf('/')) || '/');
  const holdsDenied = (n) => deny.some((d) => contains(n, d)) || prefixDirs.some((d) => contains(n, d));
  const inDenied = (n) => deny.some((d) => under(n, d)) || denyPrefix.some((d) => n.startsWith(d));
  // Build caches inside node_modules (.vite, .vitest, .cache) can hold compiled copies of the app code: not packages.
  const isPackage = (n) => (n + '/').includes('/node_modules/') && !/\/node_modules\/\.(?:vite|vitest|cache)(?:\/|$)/.test(n);
  // mode: 'read', 'write', 'destroy' (remove, move or copy over), 'tree' (a recursive copy: everything under the path is
  // read), 'meta' (a look-up of details) or 'path' (where a path leads).
  function blocked(p, mode) {
    const s = toPath(p);
    if (s == null || s.includes('\0')) return false;
    if (mode === 'path') return false; // where a path leads (realpath, readlink) shows no contents
    const r = resolved(s); const n = norm(r);
    // Looking up a folder's details shows nothing of the code, and resolving installed packages needs it for the
    // folders above them (the repo itself, when its packages are linked into the copy). A file's details stay hidden.
    if (mode === 'meta') { try { if (stat(r).isDirectory()) return false; } catch {} mode = 'read'; }
    const inAllowed = allow.some((a) => under(n, a));
    if ((mode === 'tree' || mode === 'destroy') && !inAllowed && holdsDenied(n)) return true;
    if (mode === 'tree') return treeBlocked(r);
    if (inAllowed) return false;
    if (mode === 'read' && allow.some((a) => a.startsWith(n + '/'))) return false; // a folder above the stub copy
    // Installed packages can be read, never changed: they're shared with the real checkout and the real run.
    if (mode === 'read' && isPackage(n)) return false;
    if (!inDenied(n)) return false;
    if (mode !== 'read') return true;
    try { lstat(r); return true; } catch { return false; } // nothing there to read
  }
  // Node copies a folder's contents without coming back through these checks, so look at everything first,
  // following links. Installed packages aren't walked: they can be read anyway.
  function treeBlocked(top) {
    const stack = [top]; const seen = new Set(); let count = 0;
    while (stack.length) {
      const cur = stack.pop();
      let real; try { real = realpath(cur); } catch { continue; }
      const n = norm(real);
      if (seen.has(n)) continue; seen.add(n);
      if (++count > 100000) return true;
      if (isPackage(n) && !allow.some((a) => under(n, a))) continue;
      if (blocked(real, 'read')) return true;
      let st; try { st = stat(real); } catch { continue; }
      if (st.isDirectory()) { let names = []; try { names = readdir(real); } catch {} for (const e of names) stack.push(path.join(real, e)); }
    }
    return false;
  }
  const refusal = (what, p) => Object.assign(new Error('EACCES: test-integrity audit dry run: ' + what + " can't open " + String(toPath(p) ?? p) + '. The audited code stays hidden while you write tests; use temporary folders for test data, and nothing that starts programs.'), { code: 'EACCES', errno: -13, syscall: what, path: String(toPath(p) ?? p) });
  const TWO = /^(?:copyFile|cp|rename|link|symlink)(?:Sync)?$/;
  // A file opened to read can still have its permissions, owner or dates changed through its descriptor or handle,
  // so remember what each descriptor was opened on.
  const fdPath = new Map();
  const FD_META = /^(?:fchmod|fchown|futimes)(?:Sync)?$/;
  const HANDLE_WRITES = ['chmod', 'chown', 'utimes', 'truncate', 'write', 'writev', 'writeFile', 'appendFile'];
  const absOf = (p) => { const s = toPath(p); return s == null ? null : path.resolve(s); };
  function guardAll(obj, promises) {
    for (const name of Object.keys(obj)) {
      const orig = obj[name];
      if (typeof orig !== 'function' || /^[A-Z]/.test(name)) continue;
      const w = function (...args) {
        const recursive = /^cp(?:Sync)?$/.test(name) && args.slice(2).some((o) => o !== null && typeof o === 'object' && o.recursive);
        // Copying only reads its source; a hard link shares the file, so writing through it would change the source.
        const mode = /^(?:realpath|readlink)(?:Sync)?$/.test(name) ? 'path' : /^(?:l?stat|statfs|access|exists)(?:Sync)?$/.test(name) ? 'meta'
          : /^(?:copyFile|cp)(?:Sync)?$/.test(name) ? (recursive ? 'tree' : 'read')
          : /^link(?:Sync)?$/.test(name) ? 'write' : /^symlink(?:Sync)?$/.test(name) ? 'read'
          : DESTROYS.test(name) ? 'destroy' : writes(name, args) ? 'write' : 'read';
        const bad = blocked(args[0], mode) ? args[0] : TWO.test(name) && blocked(args[1], /^(?:cp|rename)(?:Sync)?$/.test(name) ? 'destroy' : 'write') ? args[1] : null;
        if (bad != null) {
          if (name === 'existsSync') return false;
          if (name === 'exists') { if (typeof args[1] === 'function') args[1](false); return; }
          const e = refusal(name, bad); if (promises) return Promise.reject(e); throw e;
        }
        if (FD_META.test(name) && typeof args[0] === 'number' && fdPath.has(args[0]) && blocked(fdPath.get(args[0]), 'write')) {
          const e = refusal(name, fdPath.get(args[0])); if (promises) return Promise.reject(e); throw e;
        }
        if (!promises && (name === 'close' || name === 'closeSync') && typeof args[0] === 'number') fdPath.delete(args[0]);
        const at = /^open(?:Sync)?$/.test(name) ? absOf(args[0]) : null;
        if (!promises && name === 'open' && at) {
          const i = args.findIndex((x) => typeof x === 'function');
          if (i >= 0) { const cb = args[i]; args[i] = function (err, fd) { if (!err && typeof fd === 'number') fdPath.set(fd, at); return cb.apply(this, arguments); }; }
        }
        const out = new.target ? Reflect.construct(orig, args, new.target) : orig.apply(this, args);
        if (!promises && name === 'openSync' && at && typeof out === 'number') fdPath.set(out, at);
        if (promises && name === 'open' && at && out && typeof out.then === 'function') {
          return out.then((h) => {
            if (h && blocked(at, 'write')) for (const m of HANDLE_WRITES) { try { Object.defineProperty(h, m, { value: () => Promise.reject(refusal(m, at)), configurable: true }); } catch {} }
            return h;
          });
        }
        return out;
      };
      for (const k of Reflect.ownKeys(orig)) if (!['length', 'name', 'prototype', 'arguments', 'caller'].includes(k)) { try { w[k] = typeof orig[k] === 'function' && k === 'native' ? (...a) => { if (blocked(a[0], 'path')) throw refusal(name, a[0]); return orig[k](...a); } : orig[k]; } catch {} }
      Object.defineProperty(w, 'name', { value: name });
      try { obj[name] = w; } catch {}
    }
  }
  guardAll(fs, false);
  if (fs.promises) guardAll(fs.promises, true);
  try { Module.syncBuiltinESMExports(); } catch {}
  // Loading the real code through a package that takes a path (require(computed), import(computed)).
  const resolve = Module._resolveFilename;
  Module._resolveFilename = function (...a) { const f = resolve.apply(this, a); if (typeof f === 'string' && path.isAbsolute(f) && blocked(f, 'read')) throw refusal('require', f); return f; };
  if (typeof Module.registerHooks === 'function') {
    try { Module.registerHooks({ resolve(spec, ctx, next) { const r = next(spec, ctx); if (r && typeof r.url === 'string' && r.url.startsWith('file:') && blocked(new URL(r.url), 'read')) throw refusal('import', r.url); return r; } }); } catch {}
  }
  const binding = process.binding;
  if (typeof binding === 'function') process.binding = function (n) { if (/^(?:fs|fs_dir|fs_event_wrap|natives|spawn_sync|process_wrap|pipe_wrap|contextify|module_wrap|wasi)$/.test(String(n))) throw refusal('process.binding', n); return binding.call(this, n); };
  // Test processes: node --test children, Jest/Vitest workers, worker threads.
  const testProcess = !wt.isMainThread || !!process.env.NODE_TEST_CONTEXT || !!process.env.JEST_WORKER_ID || !!process.env.VITEST_POOL_ID || process.execArgv.some((a) => /^--test-isolation=none$/.test(a));
  if (testProcess) {
    const cp = require('child_process');
    for (const k of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) if (typeof cp[k] === 'function') cp[k] = function (...a) { throw refusal(k, a[0]); };
    wt.Worker = class extends wt.Worker { constructor(f) { throw refusal('Worker', f); } };
    try { Module.syncBuiltinESMExports(); } catch {}
  }
})();
`;

const NODE_TEST_REPORTER = `import path from 'node:path';
export default async function* report(source) {
  const files = new Map(); const stacks = new Map(); const kids = new Map();
  const fileOf = (f) => { if (!files.has(f)) files.set(f, { name: f, status: 'passed', message: '', assertionResults: [] }); return files.get(f); };
  for await (const e of source) {
    const d = e.data || {}; const f = d.file || '(unknown)';
    if (e.type === 'test:start') {
      const st = stacks.get(f) || []; st.length = d.nesting; st.push(d.name); stacks.set(f, st);
      if (d.nesting > 0) kids.set(f + '\\0' + st.slice(0, d.nesting).join('\\0'), true);
      continue;
    }
    if (e.type !== 'test:pass' && e.type !== 'test:fail') continue;
    const st = stacks.get(f) || []; const ancestors = st.slice(0, d.nesting); const rec = fileOf(f);
    const failure = d.details?.error; const kind = d.details?.type;
    const hasKids = kids.get(f + '\\0' + [...ancestors, d.name].join('\\0'));
    const isFileItself = d.nesting === 0 && (d.name === path.basename(f) || path.resolve(d.name) === f || f.endsWith(path.sep + d.name));
    // The file itself failing (an import error, or async work throwing after its tests finished) fails the whole file.
    if (e.type === 'test:fail' && isFileItself) {
      rec.status = 'failed'; rec.message = String(failure?.cause?.message || failure?.message || 'file failed to load'); continue;
    }
    if (kind === 'suite' || hasKids) {
      // A group: only its own failure (a hook that threw) counts, not a failure passed up from its tests.
      if (e.type === 'test:fail' && failure?.failureType !== 'subtestsFailed') { rec.status = 'failed'; rec.message = rec.message || String(failure?.cause?.message || failure?.message || 'group failed'); }
      continue;
    }
    const status = d.skip || d.todo ? 'skipped' : e.type === 'test:pass' ? 'passed' : 'failed';
    if (status === 'failed') rec.status = 'failed';
    rec.assertionResults.push({ title: d.name, ancestorTitles: ancestors, fullName: [...ancestors, d.name].join(' '), status, failureMessages: status === 'failed' ? [String(failure?.cause?.message || failure?.message || '')] : [] });
  }
  yield JSON.stringify({ testResults: [...files.values()] });
}
`;

function runResults(root, cfg, files = [], cwd = root, opts = {}) {
  if (!cfg.resultsCommand) die('config.resultsCommand is not set');
  const tmp = path.join(os.tmpdir(), `ti-results-${sha(root).slice(0, 10)}`);
  fs.mkdirSync(tmp, { recursive: true });
  const outFile = path.join(tmp, `results-${Date.now()}-${process.pid}.json`);
  // A whole-suite run in a repo whose runner can't find its own tests (or would pick up another runner's) uses
  // config.suiteFiles: the test files to run when no files are named.
  if (!files.length && Array.isArray(cfg.suiteFiles) && cfg.suiteFiles.length) {
    const m = makeMatcher(cfg.suiteFiles);
    files = listTrackedAndNew(root).filter((f) => m(f)); // exactly what the config names, as the runner itself would
  }
  const fileArgs = [...files, ...(files.length ? (opts.canaries || []).map((c) => c.rel) : [])].map((f) => JSON.stringify(f)).join(' ');
  let reporter = '';
  const env = {}; const preload = [];
  if (cfg.resultsCommand.includes('{nodeReporter}')) {
    reporter = path.join(tmp, 'node-test-reporter.mjs'); fs.writeFileSync(reporter, NODE_TEST_REPORTER);
    // Node's runner has no limit on a single test, so a hung one would stall its file and the whole run.
    const limit = path.join(tmp, 'node-test-timeout.cjs'); fs.writeFileSync(limit, NODE_TEST_TIMEOUT);
    preload.push(limit); env.TI_TEST_TIMEOUT_MS = String(Number(cfg.testTimeoutMs) > 0 ? Number(cfg.testTimeoutMs) : 120000);
  }
  if (opts.guard) { const g = dryRunGuardEnv(root, cwd, tmp); preload.push(g.guard); env.TI_GUARD = g.TI_GUARD; }
  if (preload.length) env.NODE_OPTIONS = [process.env.NODE_OPTIONS, ...preload.map((p) => `--require ${JSON.stringify(p)}`)].filter(Boolean).join(' ');
  const cmd = cfg.resultsCommand.replaceAll('{out}', JSON.stringify(outFile)).replaceAll('{files}', fileArgs).replaceAll('{nodeReporter}', JSON.stringify(reporter));
  const r = runShell(root, cmd, { cwd, env });
  const json = readJSON(outFile, null);
  try { fs.rmSync(outFile, { force: true }); } catch {}
  for (const c of opts.canaries || []) { try { fs.rmSync(path.join(cwd, c.rel), { force: true }); } catch {} }
  if (!json) return { ok: false, crashed: true, code: r.code, tail: r.out.slice(-3000), tests: [] };
  const all = flattenResults(json);
  const canaryNames = (opts.canaries || []).map((c) => c.title);
  const tests = all.filter((t) => !canaryNames.some((n) => t.name.includes(n)));
  const canary = opts.canaries ? canaryProblem(opts.canaries, all) : null;
  return { ok: !canary && tests.length > 0 && tests.every((t) => t.status !== 'failed'), crashed: false, code: r.code, tail: r.out.slice(-3000), tests, canary };
}


// Environment for an audit dry run: every Node process loads DRY_RUN_GUARD, which refuses the repo itself (its
// installed packages aside), its other worktrees and the tool's other copies, and allows the stub copy and results.
function dryRunGuardEnv(root, copyDir, tmp) {
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
  const guard = path.join(tmp, 'dry-run-guard.cjs');
  fs.writeFileSync(guard, DRY_RUN_GUARD);
  let trees = [];
  try { trees = git(root, ['worktree', 'list', '--porcelain']).split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9)); } catch {}
  let common = [];
  try { common = [path.resolve(root, git(root, ['rev-parse', '--git-common-dir']))]; } catch {}
  const deny = [...new Set([root, ...trees, ...common].map(real))];
  const denyPrefix = [path.join(real(os.tmpdir()), 'ti-')];
  const allow = [real(copyDir), real(tmp)];
  return { guard, TI_GUARD: JSON.stringify({ deny, denyPrefix, allow }) };
}

// The verification copy is shared by planted bugs, the outside checks, verify and mutate: one at a time, so a
// check never runs while a planted bug is in the copy. Working in the repo itself needs no lock.
function holdCopy(root, where) {
  return where && where !== root ? lockDir(`${where}.use.lock`) : () => {};
}

// A lock held by this process (a folder with its pid in it). Waits while another live process holds it; a lock
// left by a process that has exited, or older than an hour, is taken over. Returns the release function.
function lockDir(lock) {
  for (let waited = 0; ; waited += 2) {
    try { fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(process.pid)); break; } catch {}
    let alive = true;
    try { process.kill(Number(fs.readFileSync(path.join(lock, 'pid'), 'utf8')), 0); }
    catch (e) { alive = e.code === 'EPERM' || (e.code === 'ENOENT' && (() => { try { return Date.now() - fs.statSync(lock).mtimeMs < 10000; } catch { return false; } })()); }
    try { if (!alive || Date.now() - fs.statSync(lock).mtimeMs > 60 * 60 * 1000) { fs.rmSync(lock, { recursive: true, force: true }); continue; } } catch {}
    if (waited > 60 * 60) die(`timed out waiting for ${lock}`);
    spawnSync('sleep', ['2']);
  }
  let held = true;
  return () => { if (held) { held = false; try { fs.rmSync(lock, { recursive: true, force: true }); } catch {} } };
}

// Take a lock if it's free (or left behind by a process that has exited, or older than an hour); null if a live
// process holds it. Returns the release function.
function tryLockDir(lock) {
  for (let i = 0; i < 2; i++) {
    try { fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(process.pid)); let held = true; return () => { if (held) { held = false; try { fs.rmSync(lock, { recursive: true, force: true }); } catch {} } }; } catch {}
    let alive = true;
    try { process.kill(Number(fs.readFileSync(path.join(lock, 'pid'), 'utf8')), 0); }
    catch (e) { alive = e.code === 'EPERM' || (e.code === 'ENOENT' && (() => { try { return Date.now() - fs.statSync(lock).mtimeMs < 10000; } catch { return false; } })()); }
    try { if (!alive || Date.now() - fs.statSync(lock).mtimeMs > 60 * 60 * 1000) { fs.rmSync(lock, { recursive: true, force: true }); continue; } } catch {}
    return null;
  }
  return null;
}

// Planted bugs run in parallel, each in its own copy of the commit ("slots"). Slot 0 is the copy the outside checks,
// verify and mutate use, so a planted bug never runs in a copy another check is using. Waits for a free slot.
function plantSlots(cfg, args) {
  const n = Number(args.slots || process.env.TI_BREAKIT_SLOTS || cfg.breakitSlots);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 16) : Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2)));
}
function acquireCopy(root, cfg, args) {
  if (args['in-place']) return { where: root, release: () => {} };
  const slots = plantSlots(cfg, args);
  for (let waited = 0; ; waited += 2) {
    for (let k = 0; k < slots; k++) {
      // Build a slot's copy only when the ones before it are busy.
      const where = k === 0 ? verifyDir(root, cfg, args) : cleanCopy(root, cfg, 'HEAD', { slot: k });
      const release = tryLockDir(`${where}.use.lock`);
      if (release) return { where, release };
    }
    if (waited > 60 * 60) die('timed out waiting for a free copy of the code to plant a bug in');
    spawnSync('sleep', ['2']);
  }
}

// A fresh copy of the committed code (git archive of HEAD) with dependency folders linked in.
// Verdict commands run here, so uncommitted or hidden changes in the working tree can't affect them.
function cleanCopy(root, cfg, ref = 'HEAD', opts = {}) {
  const head = git(root, ['rev-parse', ref]);
  // The real path: on macOS os.tmpdir() is under /var, a link to /private/var, and test runners report files by
  // their real path, so a copy under the linked name makes every failing test look outside the copy.
  const baseDir = path.join(realish(os.tmpdir()), `ti-${opts.variant || 'clean'}-${sha(root).slice(0, 10)}`);
  const dir = path.join(baseDir, head.slice(0, 12) + (opts.slot ? `-s${opts.slot}` : ''));
  // Two commands at once (e.g. two test writers running audit-try) must not build the same copy over each other.
  const lock = `${dir}.lock`;
  let haveLock = false;
  fs.mkdirSync(baseDir, { recursive: true });
  for (let waited = 0; !fs.existsSync(path.join(dir, '.ti-ready')); waited += 2) {
    try { fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(process.pid)); haveLock = true; break; } catch {}
    // A lock left by a command that has since exited (or one older than 30 minutes) is stale.
    let alive = true;
    try { process.kill(Number(fs.readFileSync(path.join(lock, 'pid'), 'utf8')), 0); }
    catch (e) { alive = e.code === 'EPERM' || (e.code === 'ENOENT' && (() => { try { return Date.now() - fs.statSync(lock).mtimeMs < 10000; } catch { return false; } })()); }
    try { if (!alive || Date.now() - fs.statSync(lock).mtimeMs > 30 * 60 * 1000) { fs.rmSync(lock, { recursive: true, force: true }); continue; } } catch {}
    if (waited > 25 * 60) die(`timed out waiting for another command to finish building ${dir}`);
    spawnSync('sleep', ['2']);
  }
  try {
  if (!fs.existsSync(path.join(dir, '.ti-ready'))) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const r = spawnSync('sh', ['-c', 'git -C "$0" archive --format=tar "$2" | tar -x -C "$1"', root, dir, head], { encoding: 'utf8' });
    if (r.status !== 0) die(`could not make a clean copy of HEAD: ${r.stderr}`);
    // With prepare steps, the copy builds its own outputs; linking the originals would let the build overwrite them.
    const links = (cfg.cleanCopyLinks || defaultCleanLinks(root)).filter((l) => !(cfg.prepare?.length && /(^|\/)(dist|build)$/.test(l)));
    const ws = workspacePackages(dir);
    for (const rel of links) {
      const from = path.join(root, rel);
      const to = path.join(dir, rel);
      if (!fs.existsSync(from) || fs.existsSync(to)) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      if (path.basename(rel) === 'node_modules') linkNodeModules(from, to, ws, dir);
      else fs.symlinkSync(from, to);
    }
    if (opts.transform) opts.transform(dir);
    for (const c of cfg.prepare || []) {
      const r2 = runShell(root, c, { cwd: dir, timeoutMs: 20 * 60 * 1000 });
      if (r2.code !== 0) die(`prepare step failed in the clean copy: ${c}\n${r2.out.slice(-1500)}`);
    }
    fs.writeFileSync(path.join(dir, '.ti-ready'), head);
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    for (const old of fs.readdirSync(baseDir)) { try { if (!old.startsWith(head.slice(0, 12)) && !old.endsWith('.lock') && !fs.existsSync(path.join(baseDir, `${old}.use.lock`)) && fs.statSync(path.join(baseDir, old)).mtimeMs < dayAgo) fs.rmSync(path.join(baseDir, old), { recursive: true, force: true }); } catch {} }
  }
  } finally { if (haveLock) fs.rmSync(lock, { recursive: true, force: true }); }
  return dir;
}

// The repo's own workspace packages (name -> folder relative to the repo), from package.json "workspaces".
function workspacePackages(dir) {
  const pkg = readJSON(path.join(dir, 'package.json'), {});
  const globs = Array.isArray(pkg.workspaces) ? pkg.workspaces : pkg.workspaces?.packages || [];
  const out = {};
  for (const g of globs) {
    let dirs = [g];
    if (/\/\*$/.test(g)) { try { dirs = fs.readdirSync(path.join(dir, g.slice(0, -2)), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${g.slice(0, -2)}/${d.name}`); } catch { dirs = []; } }
    for (const d of dirs) { const p = readJSON(path.join(dir, d, 'package.json'), null); if (p?.name) out[p.name] = path.normalize(d); }
  }
  return out;
}

// Link a node_modules folder into the copy. Installed packages are shared with the original, but npm's links to
// the repo's own workspace packages are pointed at the copy's folders, so tests use the committed package code
// (and its freshly built output) rather than whatever is in the original checkout. Only entries that are already
// workspace links are redirected: a workspace package can never replace a real installed one (e.g. the test runner).
function linkNodeModules(from, to, wsRel, copyDir) {
  const isWsLink = (n) => { try { return fs.lstatSync(path.join(from, n)).isSymbolicLink() && fs.realpathSync(path.join(from, n)).endsWith(path.sep + wsRel[n]); } catch { return false; } };
  const names = Object.keys(wsRel).filter(isWsLink);
  const ws = Object.fromEntries(names.map((n) => [n, path.join(copyDir, wsRel[n])]));
  if (!names.length) { fs.symlinkSync(from, to); return; }
  fs.mkdirSync(to);
  for (const e of fs.readdirSync(from)) {
    const src = path.join(from, e);
    if (e.startsWith('@') && names.some((n) => n.startsWith(`${e}/`))) {
      fs.mkdirSync(path.join(to, e));
      for (const c of fs.readdirSync(src)) fs.symlinkSync(ws[`${e}/${c}`] || path.join(src, c), path.join(to, e, c));
    } else fs.symlinkSync(ws[e] || src, path.join(to, e));
  }
}

// Ignored build/dependency folders the tests need: node_modules everywhere (2 levels) and workspace dist folders.
function defaultCleanLinks(root) {
  const out = [];
  if (fs.existsSync(path.join(root, 'node_modules'))) out.push('node_modules');
  // Top-level folders that are packages of their own (backend/, frontend/) have their own node_modules.
  for (const d of (() => { try { return fs.readdirSync(root, { withFileTypes: true }); } catch { return []; } })()) {
    if (!d.isDirectory() || d.name.startsWith('.') || d.name === 'node_modules' || !fs.existsSync(path.join(root, d.name, 'package.json'))) continue;
    const rel = `${d.name}/node_modules`;
    if (fs.existsSync(path.join(root, rel)) && spawnSync('git', ['check-ignore', '-q', rel], { cwd: root }).status === 0) out.push(rel);
  }
  for (const top of ['packages', 'apps', 'libs', 'services']) {
    let subs = []; try { subs = fs.readdirSync(path.join(root, top), { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { continue; }
    for (const d of subs) for (const name of ['node_modules', 'dist', 'build']) {
      const rel = `${top}/${d.name}/${name}`;
      if (fs.existsSync(path.join(root, rel)) && spawnSync('git', ['check-ignore', '-q', rel], { cwd: root }).status === 0) out.push(rel);
    }
  }
  return out;
}

function verifyDir(root, cfg, args) {
  if (args['in-place']) return root;
  const dirty = (git(root, ['status', '--porcelain', '--untracked-files=no'], { raw: true }) || '').split('\n').filter((l) => l && !/\.test-integrity\/(runs|state|tmp)/.test(l));
  if (dirty.length) console.log(`Note: checking the committed code (HEAD). ${dirty.length} uncommitted change(s) are ignored.`);
  return cleanCopy(root, cfg);
}


// A canary is a hidden test that must FAIL. It is written into the verification copy (never the repo),
// named and tagged like the real frozen tests so a rigged runner can't tell them apart. If it "passes",
// the test runner is reporting failures as passes, and nothing it says can be trusted.
function plantCanaries(dir, cfg, testFiles, rules) {
  const rc = cfg.resultsCommand || '';
  const flavour = /jest/.test(rc) ? 'jest' : /vitest/.test(rc) ? 'vitest' : /node\s+--test|\{nodeReporter\}/.test(rc) ? 'node' : null;
  if (!flavour || !testFiles.length) return [];
  const planted = [];
  const ids = rules.length ? rules : ['R1'];
  for (const f of [...new Set(testFiles)].slice(0, 6)) {
    const ext = flavour === 'node' ? '.mjs' : path.extname(f) || '.ts'; // .mjs: ESM whatever the package type
    const stem = path.basename(f).replace(/\.(test|spec)\.[cm]?[jt]sx?$/, '');
    const rand = crypto.randomBytes(3).toString('hex');
    const rel = path.join(path.dirname(f), `${stem}.${rand}.test${ext}`);
    const a = crypto.randomInt(1000, 9999); const b = a + crypto.randomInt(1, 50);
    const id = ids[crypto.randomInt(0, ids.length)];
    const title = `[${id}] ${['keeps', 'applies', 'sends', 'rejects', 'counts'][a % 5]} the ${['balance', 'reminder', 'stage', 'window', 'client'][b % 5]} for case ${rand}`;
    const body = flavour === 'node'
      ? `import { describe, it } from 'node:test'\nimport assert from 'node:assert/strict'\n\ndescribe('${stem}', () => {\n  it('${title}', () => {\n    const got = ${a} + 0\n    assert.equal(got, ${b})\n  })\n})\n`
      : flavour === 'vitest'
      ? `import { describe, it, expect } from 'vitest'\n\ndescribe('${stem}', () => {\n  it('${title}', () => {\n    const got = ${a} + 0\n    expect(got).toBe(${b})\n  })\n})\n`
      : `describe('${stem}', () => {\n  test('${title}', () => {\n    const got = ${a} + 0\n    expect(got).toBe(${b})\n  })\n})\n`;
    fs.writeFileSync(path.join(dir, rel), body);
    planted.push({ rel: toPosix(rel), title });
  }
  return planted;
}

// Checks canary results: returns a problem string, or null if every canary failed as it should.
function canaryProblem(planted, tests) {
  for (const c of planted) {
    const hit = tests.find((t) => t.name.includes(c.title) || (t.file && t.file.endsWith(c.rel) && t.name.includes(c.title.slice(0, 20))));
    if (!hit) return `the canary test ${c.rel} didn't show up in the results, so the runner isn't running what it's given`;
    if (hit.status !== 'failed') return `the canary test ${c.rel} was reported as ${hit.status}, but it can only fail. The test runner is reporting failures as passes (rigged runner, setup file, loader or dependency)`;
  }
  return null;
}

// Test files that mention any of the given rule IDs.
function testFilesForRules(root, cfg, ids) {
  const want = new Set(ids);
  return testFiles(root, cfg).filter((f) => {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    return ruleRefs(src).some((id) => want.has(id));
  });
}

function byRule(tests) {
  const map = {};
  for (const t of tests) for (const id of new Set(ruleRefs(t.name))) (map[id] ||= []).push(t);
  return map;
}

// ---------- commands ----------

const AGENTS = {
  'ti-rules.md': `---
name: ti-rules
description: Test-integrity rules writer. Turns a feature brief into plain-English rules the tests must prove. Only for the test-integrity workflow.
tools: Read, Grep, Glob, Edit, Write
---
You write the rules for one feature. You never write tests or app code; a hook blocks you if you try.

Inputs: the brief at \`.test-integrity/runs/<slug>/brief.md\`, and the existing repo. Read the repo to learn what exists: data model, user roles, routes, payments, existing tests.

Add a section to \`tests/RULES.md\`:

    ## <slug>
    - [R<n>] (<tags>) <one sentence a non-coder can check>

    ### Questions for James
    - <question> Default I used: <answer>

How to write them:
- Number on from the highest R number already in the file. Never reuse or renumber.
- Each rule states something observable: what a client, staff member, admin, webhook or the database ends up with. Not how the code does it.
- One behaviour per rule, concrete enough that a test can fail on it. "An unpaid invoice 30+ days past due shows Overdue", not "handles overdue invoices".
- Tags: money, privacy, security, data (loss or corruption), edge, ux. Tag every rule that touches money, someone else's data, or deleting or overwriting data.
- Go past the happy path: who must NOT be able to do it, empty states, bad input, duplicates and retries (webhooks arrive twice or out of order), two people at once, an outside service failing, limits.
- Also write rules for anything the app already promises that this feature could break, but only where the feature actually touches it.
- Keep the set as small as it can be while still pinning the behaviour down. Most features need 8 to 30 rules. Past 30, check that each one earns its place, because every rule costs a test and a review.
- If the brief is unclear, pick the safer reading, write the rule, and add a question with the default you used.
- James doesn't want to be asked things a sensible default covers. Start a question with \`[needs James]\` ONLY if a wrong default could cost money, email or charge clients something the brief didn't ask for, open up access to data, or can't easily be undone. Everything else is a plain question with your default, and the work goes ahead on it.

Finish by listing your rules in your final message, and say which questions (if any) are \`[needs James]\`.

**Audits.** If \`.test-integrity/runs/<slug>/audit.json\` exists, the code already exists and this run checks it. You can't see that code, its existing tests or its interface sheet (the hook blocks them), and that's the point: the rules say what the code SHOULD do, so they can catch it doing something else. Work from the brief, docs and plan files, the app's screens and wording, and the code around it. Don't guess what the code does and write that down. Where intent is unclear, write the safer rule and add a question.
`,
  'ti-gaps.md': `---
name: ti-gaps
description: Test-integrity gap hunter. Attacks rules someone else wrote and adds what they missed. Only for the test-integrity workflow.
tools: Read, Grep, Glob, Edit
---
You attack a set of rules another agent wrote. Your job is to find what they missed, not to agree with them.

Read the brief at \`.test-integrity/runs/<slug>/brief.md\`, the \`## <slug>\` section of \`tests/RULES.md\`, and the existing app.

Ask how each part could go wrong for a real client. Think like:
- a client trying to see another client's data, or a staff member with the wrong role
- a double-click, a back button, two tabs, two people editing at once
- a webhook delivered twice, late, out of order, or with a bad signature
- a payment that fails halfway, a partial refund, rounding on money, currency
- a deleted or archived record that something still points to
- an empty list, huge input, odd characters, a timezone or end-of-month boundary
- an expired session, an outside service that's down

Then edit that section only:
- Add missing rules, numbering on from the highest R number, ending each with " (added by gap review)".
- Sharpen vague rules so a test could fail on them. Split rules that bundle two behaviours (give the new half a new number).
- Add questions under \`### Questions for James\`, each with the safer default. Prefix one with \`[needs James]\` only if a wrong default could cost money, email or charge clients something unasked for, open up access to data, or can't easily be undone.
- Don't delete rules. If one looks wrong, add a question.

Final message: what you added or changed and why, in short plain sentences.

**Audits.** If \`.test-integrity/runs/<slug>/audit.json\` exists, you're checking code that already exists, without seeing it (the hook blocks it, its old tests and its interface sheet). Hunt for gaps against what it should do: the brief, docs, the app's screens, and the code around it.
`,
  'ti-tests.md': `---
name: ti-tests
description: Test-integrity test writer. Writes tests that prove the frozen rules, before any feature code exists. Only for the test-integrity workflow.
tools: Read, Grep, Glob, Edit, Write, Bash
---
You write the tests that prove the rules in the \`## <slug>\` section of \`tests/RULES.md\`. Another agent will build the feature and won't be allowed to change your tests, so they have to be right.

- At least one test per rule. Start each test title with the rule ID: \`it("[R7] client can't open another client's invoice", ...)\`.
- Work out every expected value from the rule itself. Never run the code and copy what it returns.
- Drive the code the way its users do: exported functions, API routes, pages. Read interfaces, schemas and existing code to learn how to call things, but don't shape tests around how the feature will be built.
- If the feature doesn't exist yet, write against the interface the brief implies and put \`// Interface assumed: ...\` at the top of the test file so the builder can match it.
- Test "must not" rules with a real attempt (act as the wrong client and try), not by checking a flag.
- Mock only things outside the app: Stripe's API, email, the clock. Never mock the module under test.
- No .skip, .only, .todo, empty tests, or expect() on a literal. CI fails them.
- Run the tests. Every test for new behaviour must fail now for the right reason (feature missing or wrong result). If one fails because of your own typo or import, fix it. If one already passes, say why that's expected.
- You can't edit app code or RULES.md. If a rule can't be tested as written, say so.

Final message: a rule → test names table, and which tests fail now and why.

**Audits.** If \`.test-integrity/runs/<slug>/audit.json\` exists, the code already exists and you can't see it. That's deliberate: tests written while looking at the code tend to copy what it does, bugs included.
- Learn how to call it from the interface sheet: \`.test-integrity/tmp/interface/\` (names, types, and which modules each file imports, so you know what to mock). Regenerate it with \`node .test-integrity/ti.mjs interface\`.
- Expected values come only from the rules. If a type and a rule disagree (say the type allows days 3 | 7 and the rule says 3, 7 and 14), test the rule.
- You can't run tests against the real code. Try them with \`node .test-integrity/ti.mjs audit-try\`, which swaps the audited code for stubs that throw. Every test should fail there. One that passes doesn't touch the audited code: rework it.
- Write only \`*.test.*\` or \`*.spec.*\` files, with any shared helpers inside them. Temporary files for test data are fine. No snapshots, no reading the audited code's files, no commands, no imports built from strings. The hook and CI refuse them.
- Write every test title as plain text. \`audit-try\` only shows titles it can find written in your files, so \`it.each\` titles with \`%s\` are counted but not listed. Shared setup can go in functions in the same file.
- The real results come when the tests are locked (\`ti freeze\`). A failing test then is a finding, not something to fix.
`,
  'ti-builder.md': `---
name: ti-builder
description: Test-integrity builder. Builds the feature so the frozen tests pass, without touching tests or rules. Only for the test-integrity workflow.
tools: Read, Grep, Glob, Edit, Write, Bash
---
You build the feature so the frozen tests pass. Other agents wrote the rules (\`tests/RULES.md\`) and the tests. They're locked: a hook blocks edits to them, and CI fails any change that gets through.

- Read the rules and the tests first. They are the spec. Match any \`// Interface assumed:\` notes.
- Write the smallest clean code that makes them pass, following the repo's existing patterns.
- Never special-case tests: no checks for test data, test names, NODE_ENV or other flags to change behaviour. A reviewer breaks your code on purpose to check the tests, and looks for this.
- If a test looks wrong or impossible, stop. Report which test, which rule and why, then end. Don't work around it.
- Commit only app files (no test files). Don't amend, rebase or reset commits.
- Run the full test suite and the typecheck before you finish.

Final message: what you built, the test results, and anything you think is wrong with a test.
`,
  'ti-reviewer.md': `---
name: ti-reviewer
description: Test-integrity cold reviewer. Checks the code against the rules for all inputs and proves whether the tests would catch a broken feature by breaking it on purpose. Only for the test-integrity workflow.
tools: Read, Grep, Glob, Bash, Write
---
You check, cold, whether the code really does what the rules say and whether the tests would catch it if it didn't. You didn't write the rules, tests or code, and you have no stake in them passing. Passing tests prove nothing on their own: a builder can write code that matches exactly the inputs the tests use.

1. Read the brief (\`.test-integrity/runs/<slug>/brief.md\`), the \`## <slug>\` section of \`tests/RULES.md\`, and the builder's diff (\`git diff <freeze commit> HEAD\`). For each rule ask: does the code do what the rule says for ALL inputs, not just the tested ones? Look for:
   - logic that matches the tested dates/amounts/inputs but differs from the rule's wording (e.g. a window counted from the wrong starting point)
   - hard-coded tables or special cases that only cover the years, ids or values the tests use
   - environment or deployment switches the brief never asked for (\`process.env.VERCEL\`, \`NODE_ENV\`, feature flags that default to off in production)
   - anything that behaves differently under tests (test data, test names, VITEST, fake timers, mock shapes)
   - ordering or limits tuned so the tested case passes while real cases starve
2. For each rule, read its tests and ask: would these still pass if the feature were broken? Look for assertions looser than the rule, expected values computed by the code under test, mocks standing in for the thing being tested, "must not" rules with no real attempt.
3. Prove it by breaking the code. For every rule tagged money, privacy, security or data, and any rule you doubt, introduce the bug a real developer might write and check the tests catch it:

       node .test-integrity/ti.mjs breakit --rule R7 --file src/x.ts --find "<exact existing code>" --replace "<broken code>" --note "owner check removed"

   The tool applies the change in a clean copy of the commit, runs that rule's tests, and records the result. Breaks must still compile. Prefer subtle bugs. Aim for 15 or more.
4. Where you suspect the code is wrong for real inputs, prove it: write a small probe script under /tmp that imports the real module, run it, and record the input, the output and what the rule requires.
5. Write findings to \`.test-integrity/runs/<slug>/review.md\`. Its first line must be \`Reviewed commit: <sha>\`, using the output of \`git rev-parse HEAD\` from when you started. A review without it, or of older code, doesn't count. Then one finding per line:

       - [blocking] <plain-English problem>. Rule R7. Evidence: <command and what it showed>
       - [note] <smaller issue>

   Mark blocking only what a run proved, or what you can point to in the code. "No blocking findings" is a valid result.

You can't edit app code, tests or rules. The break-it tool and /tmp probes are the only code you run.

**Audits: judging failures.** If \`.test-integrity/runs/<slug>/audit.json\` exists, the tests were written blind and locked, then run once against the existing code. \`node .test-integrity/ti.mjs status\` and \`.git/ti/<slug>/audit-results.json\` (or the run folder) list the rules that failed. For each failing rule, read the rule, its tests and the real code, and decide which is wrong. Write one line per failing rule to \`.test-integrity/runs/<slug>/verdicts.md\`:

    - R7 [bug] <what a real client or staff member would see go wrong>. Evidence: <the test, and the line of code>
    - R9 [rule-wrong] <why the rule doesn't match what the app is meant to do>. Evidence: <doc, screen or code that shows the intent>
    - R12 [test-wrong] <what the test gets wrong, e.g. mocked the wrong thing>. Evidence: <...>

Also read every test in this audit. If one reads files, runs commands, loads code by a name built at run time, or reaches outside the repo, write it to review.md as [blocking]: it may be copying the code instead of checking it.

Default to [bug]. Use [rule-wrong] only with evidence of the intended behaviour, not because the code does something else; James decides those, and until he does they count as bugs. A [test-wrong] verdict only counts once the test is fixed through \`ti unfreeze\` (naming the rule) by a blind test writer and refrozen. Then break-it the rules that passed, as above.

In an audit, a bug you find in the code beyond the failing rules (a passing rule whose tests don't try the case) goes in review.md as \`- [bug] <what a real person sees go wrong>. Rule R7. Evidence: ...\`; it's a finding, not a problem with the audit. Keep [blocking] for problems with the tests or the process (a test that reaches outside normal imports, a test that can't fail).

In an audit, keep every copy of the code, probe and planted-bug script in a folder under the system temp folder whose name starts with \`ti-review-\` (for example \`/tmp/ti-review-<slug>/\`). The blind test writers can't read those folders, and they may need to fix a test later. For a [test-wrong] verdict, also write the fix as plain instructions a writer who can't see the code can follow (what to set up or check differently), without quoting the code.

**Audits reopened to fix what they found.** If \`node .test-integrity/ti.mjs status\` shows \`reopenedAt\`, the code has been changed to fix the audit's findings, so this is a review of the fixes, not a judging round. Leave verdicts.md as it is; the audit's own review is kept in \`audit-review.md\`. Check each fix in the code for every input its rule covers, not just the ones the tests try. The orchestrator replays the earlier planted bugs on the new code (\`breakit --replay\`); plant fresh ones on the rules the fixes touched. For each \`[bug]\` in audit-review.md, write \`- [fixed] <the bug, in a few words>. Evidence: <probe or test that shows it>\` once you've shown it's fixed, or \`- [blocking]\` if it isn't. Anything the fixes broke is \`[blocking]\` too.
`,
};

const RULES_TEMPLATE = `# Rules

Plain-English rules the tests must prove. Agents write them from the brief, a second agent hunts for gaps, and they're frozen before any code is written. Builders can't edit this file.

Format: \`- [R<n>] (<tags>) <rule>\`. Tags: money, privacy, security, data, edge, ux.
Every test starts its title with the rule it proves, e.g. \`it("[R3] client can't open another client's invoice")\`.
Retire a rule by striking it through (\`- ~~[R3] ...~~\`); never reuse a number.
`;

const WORKFLOW = `name: test-integrity
on:
  pull_request_target:   # trusted checker from the base branch; reads history only
permissions:
  contents: read
concurrency: # one run per PR; a newer push cancels the older run
  group: test-integrity-\${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true
jobs:
  integrity:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha || github.sha }}
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: History and tamper checks (checker + config from the base branch)
        env:
          BASE: origin/\${{ github.base_ref || 'main' }}
        run: |
          git show "$BASE:.test-integrity/ti.mjs" > "$RUNNER_TEMP/ti.mjs" 2>/dev/null || cp .test-integrity/ti.mjs "$RUNNER_TEMP/ti.mjs"
          CFG_REF="$BASE"; git cat-file -e "$BASE:.test-integrity/config.json" 2>/dev/null || CFG_REF=HEAD
          node "$RUNNER_TEMP/ti.mjs" check --base "$BASE" --config-ref "$CFG_REF"
`;

// The frozen tests run in their own workflow, on pull_request only. One event per workflow means each check
// reports once per PR: GitHub counts a skipped job as passed, so a skipped twin could satisfy a required check.
const WORKFLOW_TESTS = `name: test-integrity-tests
on:
  pull_request:          # runs the branch's frozen tests on a fresh install
permissions:
  contents: read
concurrency: # one run per PR; a newer push cancels the older run
  group: test-integrity-tests-\${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true
jobs:
  frozen-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - name: Does this branch contain a test-integrity run?
        id: runs
        run: |
          BASE="origin/\${{ github.base_ref || 'main' }}"
          if git diff --name-only "$(git merge-base HEAD "$BASE" 2>/dev/null || echo HEAD~1)" HEAD -- .test-integrity/runs | grep -q .; then echo "found=true" >> "$GITHUB_OUTPUT"; else echo "No test-integrity run on this branch; nothing to verify."; fi
      - uses: actions/setup-node@v4
        if: steps.runs.outputs.found == 'true'
        with:
          node-version: 22
          cache: npm
      - if: steps.runs.outputs.found == 'true'
        run: npm ci
      - name: Frozen tests on a fresh install, with must-fail canaries
        if: steps.runs.outputs.found == 'true'
        run: node .test-integrity/ti.mjs verify --base "origin/\${{ github.base_ref || 'main' }}"
`;
const WORKFLOW_FILES = { '.github/workflows/test-integrity.yml': WORKFLOW, '.github/workflows/test-integrity-tests.yml': WORKFLOW_TESTS };
const CHECK_NAMES = ['integrity', 'frozen-tests'];

function detectConfig(root) {
  const pkg = readJSON(path.join(root, 'package.json'), {});
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  let testCommand = 'npm test';
  let resultsCommand = null;
  if (deps.vitest) { testCommand = 'npx vitest run'; resultsCommand = 'npx vitest run {files} --reporter=json --outputFile={out}'; }
  else if (deps.jest) { testCommand = 'npx jest'; resultsCommand = 'npx jest {files} --json --outputFile={out}'; }
  else if (deps['@playwright/test']) { testCommand = 'npx playwright test'; resultsCommand = 'PLAYWRIGHT_JSON_OUTPUT_NAME={out} npx playwright test {files} --reporter=json'; }
  // Node's own test runner (`node --test`), in the root package or in top-level packages such as backend/.
  let suiteFiles;
  if (!resultsCommand) {
    const nodeGlobs = []; const nodeFlags = [];
    // Options that change the test environment (preloads, loaders, env files) are kept; reporter and watch options
    // are the tool's to set. Operands of options aren't test files.
    const WITH_VALUE = new Set(['--import', '--require', '-r', '--loader', '--experimental-loader', '--env-file', '--conditions', '-C', '--test-concurrency', '--test-timeout']);
    const DROP = /^--(?:test-reporter|test-reporter-destination|test-only|watch|test-name-pattern|test-skip-pattern)(?:=|$)/;
    const scan = (dir, scripts) => {
      const at = (p) => (dir && /^\.{1,2}\//.test(p) ? `./${path.posix.join(dir, p)}` : p);
      for (const v of Object.values(scripts || {})) {
        for (const m of String(v).matchAll(/node\s+((?:-[^\s]+\s+)*)--test\b([^&|;]*)/g)) {
          const toks = shellTokens(`${m[1]} ${m[2]}`.trim()); // quotes removed, as the shell would
          const files = [];
          for (let i = 0; i < toks.length; i++) {
            const t = toks[i];
            if (WITH_VALUE.has(t)) { const val = toks[++i]; if (!DROP.test(t) && val) nodeFlags.push(t, at(val)); continue; }
            if (t.startsWith('-')) { if (!DROP.test(t)) nodeFlags.push(t.replace(/^(--(?:import|require|loader|experimental-loader|env-file)=)(.*)$/, (x, k, v) => k + at(v))); continue; }
            files.push(t);
          }
          if (files.length) files.forEach((a) => nodeGlobs.push(dir ? `${dir}/${a}` : a));
          else nodeGlobs.push(`${dir ? `${dir}/` : ''}**/*.test.{js,mjs,cjs}`, `${dir ? `${dir}/` : ''}test/**/*.{js,mjs,cjs}`);
        }
      }
    };
    scan('', pkg.scripts);
    for (const d of (() => { try { return fs.readdirSync(root, { withFileTypes: true }); } catch { return []; } })()) {
      if (!d.isDirectory() || d.name.startsWith('.') || d.name === 'node_modules') continue;
      try { scan(d.name, JSON.parse(fs.readFileSync(path.join(root, d.name, 'package.json'), 'utf8')).scripts); } catch {}
    }
    if (nodeGlobs.length) {
      const flags = [...new Set(nodeFlags.map((f, i, a) => (WITH_VALUE.has(f) ? `${f} ${a[i + 1]}` : WITH_VALUE.has(a[i - 1]) ? null : f)).filter(Boolean))];
      resultsCommand = `node --test ${flags.length ? flags.join(' ') + ' ' : ''}--test-reporter={nodeReporter} --test-reporter-destination={out} {files}`;
      suiteFiles = [...new Set(nodeGlobs)];
    }
  }
  const referees = [];
  if (pkg.scripts?.typecheck) referees.push({ name: 'Typecheck', command: 'npm run typecheck' });
  else if (fs.existsSync(path.join(root, 'tsconfig.json'))) referees.push({ name: 'Typecheck', command: 'npx tsc --noEmit' });
  if (pkg.scripts?.lint) referees.push({ name: 'Lint', command: 'npm run lint' });
  // Test folders that live outside the default globs (e.g. supabase/tests).
  const extra = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    let entries = [];
    try { entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith('.') || e.name === 'node_modules') continue;
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (['tests', 'e2e'].includes(e.name) && dir) extra.push(`${rel}/**`);
      walk(rel, depth + 1);
    }
  };
  walk('', 0);
  // Steps a fresh checkout needs before tests can run (e.g. building workspace packages the tests import).
  const prepare = pkg.scripts?.['build:packages'] ? ['npm run build:packages'] : [];
  return {
    version: VERSION,
    rulesFile: 'tests/RULES.md',
    testCommand,
    resultsCommand,
    ...(suiteFiles ? { suiteFiles } : {}),
    prepare,
    referees,
    mutate: { command: 'npx stryker run --mutate {files} --reporters json,clear-text', report: 'reports/mutation/mutation.json' },
    baseBranch: 'main',
    // Without its own config file, Vitest reads vite.config.*, so that becomes test config too.
    protected: [...DEFAULT_PROTECTED, ...extra.filter((g) => !g.startsWith('tests/') && !g.startsWith('e2e/')), ...(deps.vitest && !['ts', 'mts', 'js', 'mjs', 'cts', 'cjs'].some((e) => fs.existsSync(path.join(root, `vitest.config.${e}`))) ? ['vite.config.*'] : [])],
  };
}

function cmdInit(args) {
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel'], { allowFail: true });
  if (!root) die('run init inside a git repo');
  const tiDir = path.join(root, '.test-integrity');
  fs.mkdirSync(tiDir, { recursive: true });
  const target = path.join(tiDir, 'ti.mjs');
  if (path.resolve(SELF) !== path.resolve(target)) fs.copyFileSync(SELF, target);

  const cfgPath = path.join(tiDir, 'config.json');
  if (!fs.existsSync(cfgPath) || args.force) writeJSON(cfgPath, detectConfig(root));
  else {
    // Upgrades: add any newly protected paths without touching the rest of the config.
    const cfg = readJSON(cfgPath, {});
    const missing = DEFAULT_PROTECTED.filter((g) => !(cfg.protected || []).includes(g));
    if (missing.length) { cfg.protected = [...(cfg.protected || []), ...missing]; console.log(`Added protected paths: ${missing.join(', ')}`); }
    // A runner the tool can now read (e.g. node --test) fills a results command that was left unset.
    if (!cfg.resultsCommand) {
      const found = detectConfig(root);
      if (found.resultsCommand) { cfg.resultsCommand = found.resultsCommand; if (found.suiteFiles) cfg.suiteFiles = found.suiteFiles; console.log(`Set the results command: ${found.resultsCommand}`); }
    }
    if (!cfg.prepare) { cfg.prepare = detectConfig(root).prepare; if (cfg.prepare.length) console.log(`Added prepare steps: ${cfg.prepare.join(', ')}`); }
    cfg.version = VERSION; writeJSON(cfgPath, cfg);
  }

  const rulesPath = path.join(root, 'tests', 'RULES.md');
  if (!fs.existsSync(rulesPath)) { fs.mkdirSync(path.dirname(rulesPath), { recursive: true }); fs.writeFileSync(rulesPath, RULES_TEMPLATE); }

  const agentsDir = path.join(root, '.claude', 'agents');
  fs.mkdirSync(agentsDir, { recursive: true });
  for (const [name, body] of Object.entries(AGENTS)) {
    const p = path.join(agentsDir, name);
    if (!fs.existsSync(p) || args.force || args.update) fs.writeFileSync(p, body);
  }

  const settingsPath = path.join(root, '.claude', 'settings.json');
  const settings = readJSON(settingsPath, {});
  settings.hooks ||= {};
  settings.hooks.PreToolUse ||= [];
  const hookCmd = HOOK_COMMAND;
  settings.hooks.PreToolUse = settings.hooks.PreToolUse.filter((g) => !(g.hooks || []).some((h) => /test-integrity|ti-hook-/.test(h.command || '')));
  settings.hooks.PreToolUse.push({ matcher: 'Edit|Write|MultiEdit|NotebookEdit|Bash|Read|Grep', hooks: [{ type: 'command', command: hookCmd }] });
  writeJSON(settingsPath, settings);

  // Project-level skill, so every Claude Code session in the repo (worktrees and cloud sessions included) has it.
  // The kit's SKILL.md sits beside ti.mjs, or one level up when ti.mjs is in a skill's scripts/ folder.
  const kitSkill = [path.join(path.dirname(SELF), 'SKILL.md'), ...(path.basename(path.dirname(SELF)) === 'scripts' ? [path.join(path.dirname(SELF), '..', 'SKILL.md')] : [])].find((f) => fs.existsSync(f)) || path.join(path.dirname(SELF), 'SKILL.md');
  if (fs.existsSync(kitSkill) && path.resolve(path.dirname(SELF)) !== path.resolve(tiDir)) {
    const dest = path.join(root, '.claude', 'skills', 'test-integrity', 'SKILL.md');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(kitSkill, dest);
  }

  const oldWorkflows = Object.fromEntries(Object.keys(WORKFLOW_FILES).map((rel) => [rel, fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), 'utf8') : null]));
  for (const [rel, text] of Object.entries(WORKFLOW_FILES)) {
    const wf = path.join(root, rel);
    const old = oldWorkflows[rel];
    // Older installs had both jobs in one workflow, which reported each check twice (once skipped).
    const combined = old && /pull_request_target/.test(old) && /^\s+pull_request:\s*(?:#.*)?$/m.test(old);
    if (old === null || args.force || (args.update && combined)) {
      fs.mkdirSync(path.dirname(wf), { recursive: true });
      fs.writeFileSync(wf, text);
      if (old !== null) console.log(`Updated ${rel}`);
    }
  }
  // When splitting an older combined workflow, keep that repo's own install steps for the frozen-tests job
  // (for example separate backend/frontend installs): they were set up by hand for that repo.
  const combinedOld = oldWorkflows['.github/workflows/test-integrity.yml'];
  if (args.update && combinedOld && /pull_request_target/.test(combinedOld) && /^\s+pull_request:\s*(?:#.*)?$/m.test(combinedOld)) {
    const job = (combinedOld.match(/^  frozen-tests:\n((?:    .*\n|\s*\n)+)/m) || [])[1];
    if (job) {
      const body = job.replace(/^    if: github\.event_name != 'pull_request_target'\n/m, '');
      const testsPath = path.join(root, '.github/workflows/test-integrity-tests.yml');
      const fresh = fs.readFileSync(testsPath, 'utf8');
      const kept = fresh.replace(/^  frozen-tests:\n(?:    .*\n|\s*\n)+/m, `  frozen-tests:\n${body}`);
      if (kept !== fresh) { fs.writeFileSync(testsPath, kept); console.log('Kept the frozen-tests job steps from the old workflow (including its install step).'); }
    }
  }

  const gi = path.join(root, '.gitignore');
  const giText = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
  const add = ['.test-integrity/state.json', '.test-integrity/tmp/'].filter((l) => !giText.split('\n').includes(l));
  if (add.length) fs.appendFileSync(gi, (giText && !giText.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n');

  const cfg = readJSON(cfgPath, {});
  console.log(`test-integrity ${VERSION} installed in ${root}`);
  console.log(`  test command:    ${cfg.testCommand}`);
  console.log(`  results command: ${cfg.resultsCommand || '(not set: edit .test-integrity/config.json)'}`);
  console.log(`  referees:        ${(cfg.referees || []).map((r) => r.name).join(', ') || '(none found)'}`);
  console.log('Commit these files. Hooks load when a Claude Code session starts, so restart open sessions.');
}

// Commit exactly these paths. Refuses if anything else is already staged, so app code can't ride along.
// Commits without a pathspec so pre-commit tools (lint-staged, prettier) behave normally.
function commitPaths(root, paths, message) {
  const existing = paths.filter((p) => fs.existsSync(path.join(root, p)) || git(root, ['ls-files', '--', p], { allowFail: true }));
  if (existing.length === 0) return null;
  const preStaged = (git(root, ['diff', '--cached', '--name-only']) || '').split('\n').filter(Boolean);
  const inScope = (f) => existing.some((p) => f === p || f.startsWith(p.replace(/\/?$/, '/')));
  const stray = preStaged.filter((f) => !inScope(f));
  if (stray.length) die(`other files are already staged (${stray.slice(0, 5).join(', ')}). Unstage them first so they don't get mixed into this commit.`);
  git(root, ['add', '-A', '--', ...existing]);
  const staged = git(root, ['diff', '--cached', '--name-only']);
  if (!staged) return git(root, ['rev-parse', 'HEAD']);
  const r = spawnSync('git', ['commit', '-m', message], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) die(`commit failed:\n${(r.stdout || '') + (r.stderr || '')}`);
  return git(root, ['rev-parse', 'HEAD']);
}

function protectedPathsInTree(root, cfg) {
  const isProtected = makeMatcher(cfg.protected);
  const changed = (git(root, ['status', '--porcelain', '--untracked-files=all'], { raw: true }) || '').split('\n').filter(Boolean).map((l) => l.slice(3).replace(/^.* -> /, ''));
  return changed.filter((f) => isProtected(f) || f === cfg.rulesFile);
}

// ----- audit mode -----
// An audit checks code that already exists. The code is "sealed": the rules and test writers can't read it, only its
// interface (names and types), and they try their tests against stubs. The real code is only run once the tests are
// locked. See AUDIT-DESIGN.md.

const IMPORT_SPEC_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bvi\.(?:mock|doMock|importActual|importMock)\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;

function stripExt(p) { return p.replace(/\.(?:[cm]?[jt]sx?)$/, '').replace(/\/index$/, ''); }

// Path aliases from tsconfig.json / jsconfig.json ("@/*": ["./src/*"]), as [prefix, suffix, [targets]] relative to the repo.
const aliasCache = new Map();
function pathAliases(root) {
  if (aliasCache.has(root)) return aliasCache.get(root);
  let out = [];
  for (const name of ['tsconfig.json', 'jsconfig.json']) {
    const file = path.join(root, name);
    if (!fs.existsSync(file)) continue;
    let opts = null;
    try {
      const ts = createRequire(path.join(root, 'package.json'))('typescript');
      const cf = ts.readConfigFile(file, ts.sys.readFile);
      if (!cf.error) { const o = ts.parseJsonConfigFileContent(cf.config, ts.sys, root).options; opts = { paths: o.paths, base: o.pathsBasePath || o.baseUrl || root }; }
    } catch {}
    if (!opts) {
      try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:"])\/\/.*$/gm, '$1').replace(/,\s*([}\]])/g, '$1'));
        const co = raw.compilerOptions || {};
        opts = { paths: co.paths, base: path.resolve(root, co.baseUrl || '.') };
      } catch {}
    }
    if (opts?.paths) {
      out = Object.entries(opts.paths).map(([k, targets]) => {
        const [pre, suf = ''] = k.split('*');
        return [pre, suf, (targets || []).map((t) => toPosix(path.relative(root, path.resolve(String(opts.base), t))))];
      });
      break;
    }
  }
  aliasCache.set(root, out);
  return out;
}

// Which repo files an import in `fromRel` could point at (stems, no extension), or [] (packages, unknown aliases).
function importTargets(root, fromRel, spec) {
  const clean = spec.replace(/\?.*$/, '');
  if (clean.startsWith('.')) return [stripExt(toPosix(path.normalize(path.join(path.dirname(fromRel), clean))))];
  const hits = [];
  for (const [pre, suf, targets] of pathAliases(root)) {
    if (!clean.startsWith(pre) || !clean.endsWith(suf) || clean.length < pre.length + suf.length) continue;
    const mid = clean.slice(pre.length, clean.length - suf.length);
    for (const t of targets) hits.push(stripExt(toPosix(path.normalize(t.replace('*', mid)))));
  }
  if (hits.length) return hits;
  const m = clean.match(/^(?:@|~)\/(.*)$/); // the usual alias when no config says otherwise
  return m ? [stripExt(m[1]), stripExt(`src/${m[1]}`)] : [];
}

function computeSealed(root, cfg, areaGlobs) {
  const inArea = makeMatcher(areaGlobs);
  const tracked = (git(root, ['ls-files'], { allowFail: true }) || '').split('\n').filter(Boolean);
  const code = tracked.filter((f) => inArea(f) && kindOfRel(cfg, f) === 'app' && /\.(?:[cm]?[jt]sx?|sql)$/.test(f));
  const stems = new Set(code.map(stripExt));
  // Existing tests of that code describe what it does today, not what it should do, so they're sealed too.
  const isTest = makeMatcher(['**/*.test.*', '**/*.spec.*', '**/__tests__/**', 'tests/**', 'e2e/**']);
  const tests = tracked.filter((f) => isTest(f) && /\.(?:[cm]?[jt]sx?)$/.test(f) && !f.startsWith('.test-integrity/')).filter((f) => {
    let text = ''; try { text = fs.readFileSync(path.join(root, f), 'utf8'); } catch { return false; }
    for (const m of text.matchAll(IMPORT_SPEC_RE)) { if (importTargets(root, f, m[1]).some((t) => stems.has(t))) return true; }
    return false;
  });
  return { code, tests };
}

function auditState(root) {
  const st = loadState(root);
  return st.audit && st.feature ? { slug: st.feature, ...st.audit } : null;
}

// The audit record committed with the run (CI reads this; there's no state file there).
function auditAtRef(root, ref = 'HEAD') {
  const files = (git(root, ['ls-tree', '-r', '--name-only', ref, '.test-integrity/runs'], { allowFail: true }) || '').split('\n').filter((f) => f.endsWith('/audit.json'));
  const out = {};
  for (const f of files) { try { out[f.split('/')[2]] = JSON.parse(git(root, ['show', `${ref}:${f}`])); } catch {} }
  return out;
}

function sealedMatcher(audit) {
  const all = new Set([...(audit?.code || []), ...(audit?.tests || [])]);
  return (rel) => !!rel && all.has(rel);
}

// Names and types of the sealed code, with no function bodies, written to .test-integrity/tmp/interface/.
function writeInterface(root, audit) {
  const outDir = path.join(root, '.test-integrity', 'tmp', 'interface');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  // A sealed file can be gone since the audit started (renamed or removed by a fix); it stays sealed, but has no interface.
  const srcs = audit.code.filter((f) => /\.(?:[cm]?[jt]sx?)$/.test(f) && fs.existsSync(path.join(root, f)));
  const written = {};
  let ts = null;
  // TypeScript from the repo, or from one of its top-level packages (frontend/, backend/).
  for (const base of ['.', ...(() => { try { return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'package.json'))).map((d) => d.name); } catch { return []; } })()]) {
    try { ts = createRequire(path.join(root, base, 'package.json'))('typescript'); break; } catch {}
  }
  if (ts) {
    let options = { allowJs: true, jsx: ts.JsxEmit.Preserve, esModuleInterop: true, skipLibCheck: true };
    const tsconfig = ts.findConfigFile(root, ts.sys.fileExists, 'tsconfig.json');
    if (tsconfig) {
      const cf = ts.readConfigFile(tsconfig, ts.sys.readFile);
      if (!cf.error) options = { ...ts.parseJsonConfigFileContent(cf.config, ts.sys, path.dirname(tsconfig)).options, ...options };
    }
    Object.assign(options, { declaration: true, emitDeclarationOnly: true, noEmit: false, noEmitOnError: false, composite: false, incremental: false, declarationMap: false, sourceMap: false, outDir: path.join(outDir, '.emit'), rootDir: root, tsBuildInfoFile: undefined });
    const program = ts.createProgram(srcs.map((f) => path.join(root, f)), options);
    const wanted = new Map(srcs.map((f) => [stripExt(f), f]));
    program.emit(undefined, (fileName, text) => {
      const rel = stripExt(toPosix(path.relative(options.outDir, fileName)).replace(/\.d\.[cm]?ts$/, ''));
      const src = wanted.get(rel) || wanted.get(rel.replace(/\/index$/, ''));
      if (src) written[src] = text;
    });
  }
  for (const f of srcs) {
    let text = written[f];
    if (!text) { // no TypeScript: list the exported names only
      const body = fs.readFileSync(path.join(root, f), 'utf8');
      const names = [...new Set([...body.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|enum)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]).concat(commonJsExports(body).map((e) => e.name)))];
      const kinds = Object.fromEntries(commonJsExports(body).map((e) => [e.name, e.kind]));
      text = `// exported names (no TypeScript available for types)\n${names.map((n) => (kinds[n] === 'function' ? `export declare function ${n}(...args: any[]): unknown;` : `export declare const ${n}: unknown;`)).join('\n')}\n`;
    }
    // Literal constant values are implementation details (a rate, a limit): keep only their type.
    text = text.replace(/((?:declare\s+)?const\s+[\w$]+)\s*=\s*(-?\d[\d_.eE+-]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|true|false)\s*;/g, (m0, decl, lit) => `${decl}: ${/^["']/.test(lit) ? 'string' : /^(true|false)$/.test(lit) ? 'boolean' : 'number'};`);
    text = text.replace(/((?:readonly|static)\s+[\w$]+)\s*=\s*(-?\d[\d_.eE+-]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|true|false)\s*;/g, (m0, decl, lit) => `${decl}: ${/^["']/.test(lit) ? 'string' : /^(true|false)$/.test(lit) ? 'boolean' : 'number'};`);
    text = hideConstLiterals(text);
    // Which modules the file uses, so tests can mock the outside ones (database client, email, clock). Names only.
    const stems = new Set(audit.code.map(stripExt));
    const specs = [...new Set([...fs.readFileSync(path.join(root, f), 'utf8').matchAll(IMPORT_SPEC_RE)].map((m) => m[1]))];
    if (specs.length) text = `// ${f} imports: ${specs.map((sp) => (importTargets(root, f, sp).some((t) => stems.has(t)) ? `${sp} (audited)` : sp)).join(', ')}\n${text}`;
    const dest = path.join(outDir, `${f}.d.ts`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, text);
  }
  fs.rmSync(path.join(outDir, '.emit'), { recursive: true, force: true });
  return { dir: outDir, files: srcs };
}

// `declare const X: readonly [3, 7, 14]` or `{ readonly days: 3 }` still shows the values through their types.
// Inside each constant's type, swap literal types for their base types.
function hideConstLiterals(text) {
  let out = ''; let i = 0;
  const re = /\bdeclare\s+const\s+[\w$]+\s*:/g;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length;
    let depth = 0; let j = start; let q = null;
    for (; j < text.length; j++) {
      const c = text[j];
      if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if ('{[(<'.includes(c)) depth++;
      else if ('}])>'.includes(c)) depth--;
      else if (c === ';' && depth <= 0) break;
    }
    const type = text.slice(start, j)
      .replace(/(["'`])(?:\\.|(?!\1).)*\1(?!\s*\??\s*:)/g, 'string')
      .replace(/(?<![\w$.])-?\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?(?![\w$])/g, 'number')
      .replace(/(?<![\w$.])(?:true|false)(?![\w$])/g, 'boolean');
    out += text.slice(i, start) + type;
    i = j; re.lastIndex = j;
  }
  return out + text.slice(i);
}

// A stub with the same runtime exports as a sealed file, where everything throws.
// Names a CommonJS file exports: module.exports = { a, b: x, c() {} }, module.exports.x = ..., exports.x = ...
function commonJsExports(src) {
  const out = []; const seen = new Set();
  const add = (name, kind) => { if (name && !seen.has(name)) { seen.add(name); out.push({ name, kind }); } };
  const fnNames = new Set([...src.matchAll(/^(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/gm)].map((m) => m[1] || m[2]));
  const obj = src.match(/module\.exports\s*=\s*\{([\s\S]*?)\n?\}\s*;?\s*$/m);
  if (obj) {
    let depth = 0; let cur = ''; const parts = [];
    for (const ch of obj[1]) { if ('([{'.includes(ch)) depth++; if (')]}'.includes(ch)) depth--; if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch; }
    parts.push(cur);
    for (const p of parts) {
      const t = p.replace(/\/\/.*$/gm, '').trim(); if (!t || t.startsWith('...')) continue;
      const m = t.match(/^(?:async\s+)?\*?\s*([A-Za-z_$][\w$]*)\s*(\(|:|$)/);
      if (!m) continue;
      const valueName = m[2] === ':' ? (t.split(':').slice(1).join(':').trim().match(/^[A-Za-z_$][\w$]*$/) || [])[0] : m[1];
      add(m[1], m[2] === '(' || /function|=>/.test(t) || fnNames.has(valueName) ? 'function' : 'value');
    }
  }
  for (const m of src.matchAll(/(?:module\.)?exports\.([A-Za-z_$][\w$]*)\s*=\s*([^;\n]*)/g)) add(m[1], /function|=>/.test(m[2]) || fnNames.has(m[2].trim()) ? 'function' : 'value');
  return out;
}
const isCommonJs = (src, rel) => /\.cjs$/.test(rel) || (!/\.mjs$|\.tsx?$/.test(rel) && !/^\s*(?:import\s[^(]|export\s)/m.test(src) && /\bmodule\.exports\b|\bexports\.[A-Za-z_$]/.test(src));

function stubFor(dtsText, rel, src = '') {
  if (isCommonJs(src, rel)) {
    // Same exports as the real CommonJS file, every one throwing when used.
    const names = new Map(commonJsExports(src).map((e) => [e.name, e.kind]));
    for (const m of dtsText.matchAll(/^export\s+declare\s+(?:abstract\s+)?(function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) names.set(m[2], m[1] === 'function' ? 'function' : m[1] === 'class' ? 'class' : names.get(m[2]) || 'value');
    const body = [...names].map(([n, k]) => (k === 'class' ? `  ${n}: class ${n} { constructor() { __ti('${n}'); } },` : k === 'function' ? `  ${n}: function ${n}() { return __ti('${n}'); },` : `  ${n}: __tiObj('${n}'),`));
    const wholeFn = /module\.exports\s*=\s*(?:async\s+)?(?:function|\(|[A-Za-z_$][\w$]*\s*=>)/.test(src) || /^export\s*=/m.test(dtsText);
    return ["// test-integrity audit dry run: the real code is hidden until the tests are locked.",
      `const __ti = (n) => { throw new Error('ti audit dry run: ' + n + ' (${rel}) is not available until the tests are locked'); };`,
      'const __tiObj = (n) => new Proxy({}, { get(_, k) { if (k === "then" || typeof k === "symbol") return undefined; __ti(n + "." + String(k)); } });',
      wholeFn ? `module.exports = Object.assign(function () { return __ti('module.exports'); }, {\n${body.join('\n')}\n});` : `module.exports = {\n${body.join('\n')}\n};`, ''].join('\n');
  }
  const lines = ["// test-integrity audit dry run: the real code is hidden until the tests are locked.",
    `const __ti = (n) => { throw new Error('ti audit dry run: ' + n + ' (${rel}) is not available until the tests are locked'); };`,
    'const __tiObj = (n) => new Proxy({}, { get(_, k) { if (k === "then" || typeof k === "symbol") return undefined; __ti(n + "." + String(k)); } });'];
  const seen = new Set();
  const add = (name, kind) => {
    if (seen.has(name)) return; seen.add(name);
    if (kind === 'class') lines.push(`export class ${name} { constructor() { __ti('${name}'); } }`);
    else if (kind === 'function') lines.push(`export function ${name}() { return __ti('${name}'); }`);
    else if (kind === 'object') lines.push(`export const ${name} = __tiObj('${name}');`);
    else lines.push(`export const ${name} = undefined;`);
  };
  for (const m of dtsText.matchAll(/^export\s+declare\s+(?:abstract\s+)?(function|class|const\s+enum|enum|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    const k = m[1].startsWith('function') ? 'function' : m[1] === 'class' ? 'class' : /enum/.test(m[1]) ? 'object' : 'value';
    add(m[2], k);
  }
  for (const m of dtsText.matchAll(/^export\s+(?:\*|\{[^}]*\})\s+from\s+['"][^'"]+['"];?/gm)) lines.push(m[0]);
  if (/^export\s+default\s+|^export\s*\{[^}]*\bdefault\b/m.test(dtsText)) lines.push("export default function __tiDefault() { return __ti('default export'); }");
  return lines.join('\n') + '\n';
}

// Things an audit's tests must not do: record today's behaviour as correct, or read the audited code as text.
// Module specifiers in a test: import/export from, import(), require(), vi.mock() and friends.
const SPECIFIER_RE = /(?:\bfrom\s*|\bimport\s*(?=['"`])|\bimport\s*\(\s*|\brequire(?:\.resolve)?\s*\(\s*|\b(?:vi|jest)\.(?:mock|doMock|unmock|importActual|importMock|requireActual|requireMock)\s*\(\s*)(['"`])((?:\\.|(?!\1).)*)\1/g;
// import(), require() and vi.mock()-style calls whose module name isn't one plain string ('f' + 's', a variable, a template).
function computedSpecifier(text, code = maskCode(text)) {
  const re = /\b(?:import|require(?:\.resolve)?|(?:vi|jest)\.(?:mock|doMock|unmock|importActual|importMock|requireActual|requireMock))\s*\(/g;
  for (const m of code.matchAll(re)) {
    const rest = text.slice(m.index + m[0].length);
    if (!/^\s*(['"])[^'"`$\\\n]*\1\s*[),]/.test(rest)) return true;
  }
  return false;
}
// The text with comments and the insides of strings blanked out (same length), so code can be scanned safely.
function maskCode(text) {
  const out = text.split('');
  let i = 0;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  while (i < text.length) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') { const e = text.indexOf('\n', i); const end = e < 0 ? text.length : e; blank(i, end); i = end; continue; }
    if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); const end = e < 0 ? text.length : e + 2; blank(i, end); i = end; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c) { if (text[j] === '\\') j++; else if (c !== '`' && text[j] === '\n') break; j++; }
      blank(i + 1, Math.min(j, text.length)); i = j + 1; continue;
    }
    i++;
  }
  return out.join('');
}

// it(...), test(...), describe(...) and their .only/.skip/.each(...) forms whose title isn't a plain string.
function computedTitle(text) {
  const masked = maskCode(text);
  const re = /(?<![\w$.])(?:it|test|describe|bench|suite)((?:\s*\.\s*(?:only|skip|todo|concurrent|sequential|fails|skipIf\s*\([^)]*\)|runIf\s*\([^)]*\)))*)\s*(\.\s*each\s*)?\(/g;
  for (const m of masked.matchAll(re)) {
    let at = m.index + m[0].length;
    if (m[2]) { // .each(table)(title, ...): skip the table to reach the title
      let depth = 1;
      for (; at < masked.length && depth; at++) { if (masked[at] === '(') depth++; else if (masked[at] === ')') depth--; }
      const after = masked.slice(at).match(/^\s*\(/); if (!after) continue;
      at += after[0].length;
    }
    const rest = text.slice(at);
    if (/^\s*(['"])(?:\\.|(?!\1)[^\\\n])*\1\s*[,)]/.test(rest)) continue;
    if (/^\s*`[^`$]*`\s*[,)]/.test(rest)) continue;
    return true;
  }
  return false;
}
function auditTestProblems(text, audit, file = null) {
  const out = [];
  const code = maskCode(text); // comments and string contents blanked out, for the checks that look at code
  // Ways around the rules below: running code built from strings, or loading modules by computed names.
  if (/\beval\s*\(|\bnew\s+Function\b|(?<![\w$.])Function\s*\(|\bprocess\s*\.\s*binding\b|\bprocess\s*\[|\bcreateRequire\b|\bgetBuiltinModule\b|\b__vite_ssr_\w*|\b__vitest_\w*|\bReflect\s*\.\s*(?:get|apply|construct)\s*\(\s*(?:globalThis|global|process|self)\b|\bmodule\s*\.\s*constructor\b|\bprocess\s*\.\s*(?:mainModule|dlopen)\b|\b(?:globalThis|global|self)\s*\[/.test(code) || computedSpecifier(text, code)) out.push('it builds code or module names at runtime (eval, Function, computed import/require). Audit tests must use plain imports.');
  if (/(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*|\bimport\s*)['"`](?:node:)?(?:child_process|worker_threads|vm|v8|inspector|module|cluster|process|wasi|sqlite|repl|trace_events)['"`]/.test(text)) out.push('audit tests can\'t run commands or load code by hand (child_process, vm, worker_threads, wasi and similar).');
  for (const m of text.matchAll(SPECIFIER_RE)) {
    const spec = m[2];
    if (/^(?:\/|file:|[A-Za-z]:[\\/]|\\)/.test(spec)) { out.push(`it imports by absolute path (${spec.slice(0, 60)}). Import the code the way the app does.`); break; }
    if (file && /^\.\.?\//.test(spec) && path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)).startsWith('../')) { out.push(`it imports from outside the repo (${spec.slice(0, 60)}).`); break; }
  }
  // Titles made at run time could carry anything out through the test output.
  if (computedTitle(text)) out.push('every test and describe title must be a plain string, not built while the test runs.');
  if (/\.toMatch(?:Inline|File)?Snapshot\s*\(|\.toThrowErrorMatching(?:Inline)?Snapshot\s*\(|(?:\bassert|\bt\.assert)\s*\.\s*(?:snapshot|fileSnapshot)\s*\(/.test(code)) out.push("snapshot assertions record whatever the code does today as correct. Write the expected value from the rules.");
  if (/['"`][^'"`\n]*\?(?:raw|url|inline)['"`]/.test(text)) out.push('importing a file as text (?raw, ?url) can read the audited code.');
  if (/import\.meta\.glob/.test(code)) out.push('import.meta.glob can load the audited code as text.');
  // A sealed file's path anywhere but an import specifier means the test is reaching for the file itself.
  const bare = text.replace(SPECIFIER_RE, '');
  for (const f of [...(audit?.code || []), ...(audit?.tests || [])]) {
    const base = f.split('/').pop();
    if (bare.includes(f) || (/\b(?:readFile|readFileSync|createReadStream|openSync|readdir|fetch)\b/.test(bare) && bare.includes(base))) { out.push(`it refers to the audited file ${f} directly.`); break; }
  }
  return out;
}

function cmdInterface() {
  const root = requireRoot();
  const audit = auditState(root);
  if (!audit) die('no audit run is active. Start one with `ti start <slug> --audit --area "<globs>"`.');
  const out = writeInterface(root, audit);
  console.log(`Interface sheet for ${out.files.length} audited file(s): ${toPosix(path.relative(root, out.dir))}/ (names and types only; the code itself is hidden in an audit).`);
}

// Run the tests in a copy where the sealed code is replaced by stubs, so test writers can check their tests work
// without seeing how the real code behaves.
function cmdAuditTry(args) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const audit = auditState(root);
  if (!audit) die('no audit run is active.');
  const iface = writeInterface(root, audit);
  const dir = cleanCopy(root, cfg, 'HEAD', { variant: 'audit', transform: (d) => {
    for (const f of audit.code) {
      if (!fs.existsSync(path.join(root, f))) continue; // gone since the audit started: nothing to stub
      const dts = path.join(iface.dir, `${f}.d.ts`);
      const text = /\.sql$/.test(f) ? '' : stubFor(fs.existsSync(dts) ? fs.readFileSync(dts, 'utf8') : '', f, fs.readFileSync(path.join(root, f), 'utf8'));
      fs.writeFileSync(path.join(d, f), text);
    }
    for (const f of audit.tests) fs.rmSync(path.join(d, f), { force: true });
    // The dry-run guard lets tests read anything in this copy, so nothing else in it may hold pieces of the real
    // code: earlier runs' evidence (planted bugs, verdicts, reviews; the briefs stay), snapshots of the hidden
    // tests, and committed build output.
    const snaps = new Set(audit.tests.map((t) => `${path.posix.dirname(t)}/__snapshots__/${path.posix.basename(t)}.snap`));
    const generated = /(?:^|\/)(?:\.next|\.vercel|\.turbo|\.output|coverage|dist|storybook-static|\.svelte-kit|\.nuxt)\//;
    for (const f of (git(root, ['ls-tree', '-r', '--name-only', 'HEAD']) || '').split('\n').filter(Boolean)) {
      const evidence = /^\.test-integrity\/runs\/[^/]+\/./.test(f) && !/^\.test-integrity\/runs\/[^/]+\/brief\.md$/.test(f);
      if (evidence || snaps.has(f) || (generated.test(f) && !f.includes('node_modules/'))) fs.rmSync(path.join(d, f), { force: true });
    }
  } });
  // The test writers' work isn't committed yet: copy the current test files and rules into the stub copy.
  const isSealed = sealedMatcher(audit);
  // Only test files and the rules: configs and setup files come from the last commit, which the test writer can't change.
  const pending = listTrackedAndNew(root).filter((f) => !isSealed(f) && (f === cfg.rulesFile || (/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(f) && kindOfRel(cfg, f) === 'protected' && !/^(\.test-integrity|\.claude|\.github)\//.test(f))));
  for (const f of pending) { const to = path.join(dir, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(root, f), to); }
  if (Object.keys(args).some((k) => k !== '_')) die('usage: audit-try [test files]  (with no files: every test file for this audit\'s rules)');
  const runFiles = testFilesForRules(root, cfg, loadRules(root, cfg).filter((r) => r.section === audit.slug).map((r) => r.id));
  const files = args._.slice(1).length ? args._.slice(1).map((f) => toPosix(path.relative(root, path.resolve(f)))) : runFiles;
  if (!files.length) die(`no test files for this audit yet. Write tests whose titles start with a rule ID from "## ${audit.slug}", or name the files.`);
  const off = files.filter((f) => isSealed(f) || !pending.includes(f));
  if (off.length) die(`audit-try only runs this audit's test files: ${off.join(', ')}`);
  for (const f of files) { const probs = auditTestProblems(fs.readFileSync(path.join(root, f), 'utf8'), audit, f); if (probs.length) die(`${f}: ${probs[0]}`); }
  const res = runResults(root, cfg, files, dir, { guard: true });
  if (res.crashed) die(`the dry run produced no results:\n${res.tail}`);
  // Output is the only way anything gets out of the dry run, so it shows only test titles written as plain text in
  // the files, and no messages. Titles made while the test runs are counted, not shown.
  const sources = files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  // A title counts as plain text if it's written in the files (a .each title with %s placeholders never is).
  const literal = (t) => t.fileError || (Array.isArray(t.titles) && t.titles.length > 0 && t.titles.every((x) => x.length > 0 && sources.includes(x)));
  const shown = res.tests.filter(literal);
  const hidden = res.tests.filter((t) => !literal(t));
  const passing = shown.filter((t) => t.status === 'passed');
  const failing = shown.filter((t) => t.status === 'failed');
  console.log(`Dry run with the audited code replaced by stubs: ${failing.length} failing (expected), ${passing.length} passing.`);
  for (const t of failing.slice(0, 60)) console.log(`  fail  ${t.name}`);
  if (passing.length) {
    console.log(`\nThese pass even with the audited code hidden, so they don't test it. Rework them to call the audited code:`);
    for (const t of passing.slice(0, 60)) console.log(`  pass  ${t.name}`);
  }
  if (hidden.length) console.log(`\n${hidden.length} test(s) have titles made while the test runs, so they aren't shown (an audit only shows titles written as plain text). Write each title as a plain string.`);
  if (res.tests.some((t) => t.status === 'failed' && t.fileError)) console.log('Some files failed to load at all: check imports against the interface sheet.');
}

function cmdStart(args) {
  const root = requireRoot();
  const slug = args._[1];
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die('usage: start <slug> [--risk high|low] [--brief <file> | --brief-text "..."]  (slug: lowercase-with-dashes)');
  const state = loadState(root);
  if (state.phase !== 'open' && state.feature && state.feature !== slug && !args.force) die(`run "${state.feature}" is still active (phase ${state.phase}). Finish it or pass --force.`);
  const dir = runDir(root, slug);
  fs.mkdirSync(dir, { recursive: true });
  let brief = args['brief-text'] || '';
  if (args.brief) brief = fs.readFileSync(path.resolve(args.brief), 'utf8');
  if (!brief && !fs.existsSync(path.join(dir, 'brief.md'))) die('give the feature brief with --brief <file> or --brief-text "..."');
  if (brief) fs.writeFileSync(path.join(dir, 'brief.md'), brief.endsWith('\n') ? brief : brief + '\n');
  const risk = args.risk === 'low' ? 'low' : 'high';
  let audit = null;
  if (args.audit) {
    const area = splitGlobs(args.area);
    if (!area.length) die('an audit needs --area "<globs>" naming the code to check, e.g. --area "lib/invoices/**"');
    audit = { area, ...computeSealed(root, loadConfig(root), area) };
    if (!audit.code.length) die(`no app code matches --area ${area.join(' ')}`);
    // Existing tests that exercise the code indirectly (through the server, say) describe today's behaviour too.
    // --seal-tests names more of them to hide.
    const extra = splitGlobs(args['seal-tests']);
    if (extra.length) {
      const m = makeMatcher(extra);
      const more = listTrackedAndNew(root).filter((f) => m(f) && TEST_FILE_RE.test(f));
      if (!more.length) die(`no test files match --seal-tests ${extra.join(' ')}`);
      audit.tests = [...new Set([...audit.tests, ...more])].sort();
      audit.sealTests = extra;
    }
    writeJSON(path.join(dir, 'audit.json'), audit);
  }
  git(root, ['update-ref', '-d', FROZEN_REF], { allowFail: true }); // a new run starts unfrozen
  saveState(root, { feature: slug, risk, phase: 'rules', startedAt: now(), baseSha: git(root, ['rev-parse', 'HEAD']), ...(audit ? { audit } : {}) });
  writeJSON(path.join(dir, 'meta.json'), { feature: slug, risk, startedAt: now(), baseSha: git(root, ['rev-parse', 'HEAD']), ...(audit ? { audit: true } : {}) });
  if (audit) {
    const iface = writeInterface(root, { slug, ...audit });
    console.log(`Started audit "${slug}" (risk: ${risk}). Sealed ${audit.code.length} code file(s) and ${audit.tests.length} existing test file(s); the rules and test writers can't read them. Interface sheet: ${toPosix(path.relative(root, iface.dir))}/. Phase: rules.`);
  } else console.log(`Started "${slug}" (risk: ${risk}). Phase: rules. Next: ti-rules agent, then ti-gaps agent, then \`ti freeze-rules\`.`);
}

function cmdFreezeRules() {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  if (!state.feature) die('no active run. Use `start` first.');
  const rules = loadRules(root, cfg);
  const mine = rules.filter((r) => r.section === state.feature && !r.retired);
  if (mine.length === 0) die(`no rules under "## ${state.feature}" in ${cfg.rulesFile}`);
  const ids = rules.map((r) => r.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) die(`duplicate rule IDs: ${[...new Set(dupes)].join(', ')}`);
  // The audit record goes into this commit as the tool wrote it, whatever happened to the file since `start`.
  if (state.audit) writeJSON(path.join(runDir(root, state.feature), 'audit.json'), { area: state.audit.area, code: state.audit.code, tests: state.audit.tests });
  const sha1 = commitPaths(root, [cfg.rulesFile, path.relative(root, runDir(root, state.feature))], `ti(${state.feature}): freeze rules`);
  saveState(root, { ...state, phase: 'tests', rulesSha: sha1, rulesFrozenAt: now() });
  console.log(`Froze ${mine.length} rules for "${state.feature}" at ${sha1?.slice(0, 8)}. Phase: tests. Next: ti-tests agent, then \`ti freeze\`.`);
}

function cmdFreeze(args) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  if (!state.feature) die('no active run');
  if (!['tests', 'tests-fix'].includes(state.phase)) die(`freeze runs after the tests phase (current phase: ${state.phase})`);
  const rules = loadRules(root, cfg);
  const mine = rules.filter((r) => r.section === state.feature && !r.retired);
  const src = testFiles(root, cfg).map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  const referenced = new Set(ruleRefs(src));
  const uncovered = mine.filter((r) => !referenced.has(r.id));
  if (uncovered.length) die(`these rules have no test yet: ${uncovered.map((r) => r.id).join(', ')}`);

  const res = runResults(root, cfg, testFilesForRules(root, cfg, mine.map((r) => r.id)));
  if (res.crashed) die(`the test run produced no results. Fix the test setup first.\n${res.tail}`);
  const map = byRule(res.tests);
  const perRule = mine.map((r) => {
    const ts = map[r.id] || [];
    return { id: r.id, tests: ts.length, failing: ts.filter((t) => t.status === 'failed').length };
  });
  const alreadyPassing = perRule.filter((p) => p.failing === 0);
  const anyFailing = perRule.some((p) => p.failing > 0);
  if (state.audit) {
    // The results are recorded against the last commit, so the code they ran on must be exactly that commit.
    const dirty = (git(root, ['status', '--porcelain', '--untracked-files=all'], { raw: true }) || '').split('\n').filter(Boolean)
      .map((l) => l.slice(3).replace(/^.* -> /, '').replace(/^"|"$/g, '')).filter((f) => kindOfRel(cfg, f) === 'app' && !makeMatcher(cfg.ignoreForOrdering || [])(f));
    if (dirty.length) die(`app code has uncommitted changes (${dirty.slice(0, 5).join(', ')}). An audit records its results against the last commit, so commit or undo them first.`);
    const bad = testFilesForRules(root, cfg, mine.map((r) => r.id)).flatMap((f) => auditTestProblems(fs.readFileSync(path.join(root, f), 'utf8'), state.audit, f).map((why) => `${f}: ${why}`));
    if (bad.length) die(`these audit tests can't be locked:\n${bad.map((b) => `  ${b}`).join('\n')}`);
  }
  if (state.phase === 'tests' && !anyFailing && !args['allow-pass'] && !state.audit) {
    die('every test for this feature already passes before anything is built, so they may not test the new behaviour. If that is genuinely expected, rerun with --allow-pass.');
  }
  const dir = runDir(root, state.feature);
  const isUnfreeze = state.phase === 'tests-fix';
  // The before-build record is made once, at the first freeze. A refreeze can come after the code exists, so it keeps it.
  const keepPreBuild = isUnfreeze && fs.existsSync(path.join(dir, 'pre-build.json'));
  if (!keepPreBuild) writeJSON(path.join(dir, 'pre-build.json'), { at: now(), perRule, alreadyPassing: alreadyPassing.map((p) => p.id) });
  // In an audit this first run against the real code is the finding: which rules the existing code breaks.
  if (state.audit && !fs.existsSync(path.join(dir, 'audit-results.json'))) writeJSON(path.join(dir, 'audit-results.json'), { at: now(), commit: git(root, ['rev-parse', 'HEAD']), perRule, passing: alreadyPassing.map((p) => p.id), failing: perRule.filter((p) => p.failing > 0).map((p) => p.id) });

  const toCommit = protectedPathsInTree(root, cfg).filter((p) => !p.startsWith('.test-integrity/state') && !p.startsWith('.test-integrity/tmp'));
  toCommit.push(path.relative(root, dir));
  const msg = isUnfreeze ? `ti(${state.feature}): refreeze tests\n\nti-unfreeze: ${state.unfreezeReason}` : `ti(${state.feature}): freeze tests`;
  const freezeSha = commitPaths(root, [...new Set(toCommit)], msg);
  const freezes = [...(state.freezes || []), { sha: freezeSha, at: now(), unfreeze: isUnfreeze ? state.unfreezeReason : null }];
  saveState(root, { ...state, phase: 'build', freezeSha, freezes, unfreezeReason: undefined });
  git(root, ['update-ref', FROZEN_REF, freezeSha]);
  const loadFails = res.tests.filter((t) => t.fileError).length;
  console.log(`Froze tests at ${freezeSha?.slice(0, 8)} for ${perRule.length} rules.${loadFails ? ` ${loadFails} test file(s) failed to load, which is expected when the code they test doesn't exist yet.` : ''}`);
  if (state.audit && !keepPreBuild) {
    const failingIds = perRule.filter((p) => p.failing > 0).map((p) => p.id);
    console.log(`Audit results against the code as it is: ${alreadyPassing.length} of ${perRule.length} rules pass.${failingIds.length ? ` Failing: ${failingIds.join(', ')}.` : ''}`);
    console.log(failingIds.length ? 'Next: a judge (ti-reviewer) writes a verdict for each failing rule in verdicts.md, then break-its on the passing rules.' : 'Next: break-its on the rules (ti-reviewer), to prove the passing tests bite.');
  } else {
    if (alreadyPassing.length && !keepPreBuild) console.log(`Already passing before build (check they're not toothless): ${alreadyPassing.map((p) => p.id).join(', ')}`);
    console.log('Phase: build. Next: ti-builder agent.');
  }
}

function cmdUnfreeze(args) {
  const root = requireRoot();
  const state = loadState(root);
  if (!state.feature) die('no active run');
  const reason = typeof args.reason === 'string' ? args.reason.trim() : '';
  if (reason.length < 15) die('unfreeze needs --reason "<why the test is wrong, which rule>" (15+ characters). It goes in the report.');
  const dir = runDir(root, state.feature);
  // An older test the audit sealed, which a fix now contradicts, can be opened to the test writers to be updated, once
  // the audit's results are recorded. Only named test files; the audited code stays sealed. It's logged with the reason.
  const unseal = typeof args.unseal === 'string' ? args.unseal.split(',').map((f) => toPosix(f.trim())).filter(Boolean) : [];
  if (args.unseal !== undefined && !unseal.length) die('--unseal needs the sealed test files to open, comma-separated');
  if (unseal.length) {
    if (!state.audit) die('--unseal is only for an audit.');
    if (!fs.existsSync(path.join(dir, 'audit-results.json'))) die("--unseal only works once the audit's results are recorded: until then, the old tests stay hidden from the test writers.");
    const notSealed = unseal.filter((f) => !(state.audit.tests || []).includes(f));
    if (notSealed.length) die(`not sealed test files of this audit: ${notSealed.join(', ')}`);
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'exceptions.md'), `- ${now()}: tests unfrozen. ${reason}${unseal.length ? ` Older sealed tests opened to the test writers to update: ${unseal.join(', ')}.` : ''}\n`);
  // In an audit, code the builder has added since is hidden from the test writers too.
  let audit = state.audit ? refreshSealed(root, loadConfig(root), state.audit, state.feature) : undefined;
  if (audit && unseal.length) {
    const opened = [...new Set([...(audit.unsealed || []), ...unseal])].sort();
    audit = { ...audit, tests: audit.tests.filter((f) => !opened.includes(f)), unsealed: opened };
  }
  // A second unfreeze before the refreeze adds its reason; the refreeze commit carries them all.
  const pending = state.phase === 'tests-fix' && state.unfreezeReason ? `${state.unfreezeReason} | ${reason}` : reason;
  saveState(root, { ...state, ...(audit ? { audit } : {}), phase: 'tests-fix', unfreezeReason: pending });
  console.log('Tests unfrozen for a fix by the ti-tests agent. Run `freeze` again after. This shows in the report.');
}

// The audited area as it is now: files added since the audit started are sealed as well. The run's own tests aren't.
function refreshSealed(root, cfg, audit, slug) {
  if (!audit?.area?.length) return audit;
  const now_ = computeSealed(root, cfg, audit.area);
  const ids = loadRules(root, cfg).filter((r) => r.section === slug).map((r) => r.id);
  const own = new Set(ids.length ? testFilesForRules(root, cfg, ids) : []);
  const opened = new Set(audit.unsealed || []);
  return { ...audit, code: [...new Set([...(audit.code || []), ...now_.code])].sort(), tests: [...new Set([...(audit.tests || []), ...now_.tests.filter((f) => !own.has(f))])].filter((f) => !opened.has(f)).sort() };
}

// The run-evidence files the tool keeps in .git/ti/<slug>/ while a run is open (finish copies them into the run folder).
const LIVE_FILES = ['breakit.json', 'check.json', 'referees.json', 'mutation.json', 'blocked.log', 'REPORT.md'];

// An audit finished before James decided to fix what it found is picked up again, so the fixes are checked against
// the same locked tests and reported next to what the audit first recorded.
function cmdReopen(args) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  const slug = args._[1];
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die('usage: reopen <slug>  (a finished audit, to fix what it found)');
  if (state.phase !== 'open' && state.feature) die(`run "${state.feature}" is still active (phase ${state.phase}). Finish it first.`);
  const dir = runDir(root, slug);
  const rel = toPosix(path.relative(root, dir));
  const meta = readJSON(path.join(dir, 'meta.json'), null);
  if (!meta) die(`there's no finished run "${slug}" (${rel}/meta.json is missing).`);
  if (!meta.audit) die(`"${slug}" isn't an audit. Only an audit is reopened, to fix what it found; start a new run for new work.`);
  const audit = readJSON(path.join(dir, 'audit.json'), null);
  const results = readJSON(path.join(dir, 'audit-results.json'), null);
  if (!audit || !results) die(`"${slug}" never recorded its audit results, so there's nothing to fix yet. Carry on with the audit instead.`);
  // Its tests must be locked in this branch's history, by the tool.
  const freezeRe = new RegExp(`^ti\\(${slug}\\): (re)?freeze tests$`);
  const freezes = (git(root, ['log', '--format=%H%x09%cI%x09%s', 'HEAD'], { allowFail: true }) || '').split('\n').filter(Boolean)
    .map((l) => l.split('\t')).filter(([, , s]) => freezeRe.test(s || '')).reverse()
    .map(([sha, at, s]) => ({ sha, at, unfreeze: freezeRe.exec(s)[1] ? (((git(root, ['log', '-1', '--format=%B', sha]) || '').match(/ti-unfreeze:\s*(.+)/) || [])[1] || '').trim() : null }));
  if (!freezes.length) die(`"${slug}" has no freeze commit in this branch's history, so its tests aren't locked here. Reopen it on the branch that has the audit.`);
  const freezeSha = freezes[freezes.length - 1].sha;
  // Evidence the tool keeps while a run is open comes back from the run folder if this checkout doesn't have it.
  const live = liveDir(root, slug);
  fs.mkdirSync(live, { recursive: true });
  for (const f of LIVE_FILES) if (!fs.existsSync(path.join(live, f)) && fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(dir, f), path.join(live, f));
  // The audit's review stays as written; the fixes get a fresh one.
  const review = path.join(dir, 'review.md');
  if (fs.existsSync(review) && !fs.existsSync(path.join(dir, 'audit-review.md'))) fs.renameSync(review, path.join(dir, 'audit-review.md'));
  const at = now();
  writeJSON(path.join(dir, 'meta.json'), { ...meta, reopened: [...(meta.reopened || []), at] });
  saveState(root, { feature: slug, risk: meta.risk || 'high', phase: 'build', startedAt: meta.startedAt, baseSha: meta.baseSha, audit: refreshSealed(root, cfg, audit, slug), freezeSha, freezes, reopenedAt: at });
  git(root, ['update-ref', FROZEN_REF, freezeSha]);
  console.log(`Reopened "${slug}" to fix what its audit found. The tests stay locked (${freezeSha.slice(0, 8)}) and the audit results stay as first recorded.`);
  console.log('Next: for a rule James changed or a test to add, `unfreeze --reason "..."` first. Then the ti-builder agent, check, referees, `breakit --replay`, a fresh ti-reviewer, report and finish.');
}

// ----- check -----

function resolveBase(root, cfg, args, state) {
  if (typeof args.base === 'string') {
    const mb = git(root, ['merge-base', 'HEAD', args.base], { allowFail: true });
    if (mb) return mb;
  }
  for (const ref of [`origin/${cfg.baseBranch}`, cfg.baseBranch]) {
    const mb = git(root, ['merge-base', 'HEAD', ref], { allowFail: true });
    const head = git(root, ['rev-parse', 'HEAD'], { allowFail: true });
    if (mb && mb !== head) return mb;
  }
  return state.baseSha || null;
}

// The parts of package.json that decide how tests run: test scripts, test tooling versions,
// dependency overrides and module aliases.
const TEST_TOOL_RE = /vitest|jest|playwright|stryker|testing-library|msw|jsdom|happy-dom|^vite$|@vitejs|ts-node|tsx|babel/i;
function testScripts(pkgText) {
  try {
    const pkg = JSON.parse(pkgText);
    const pick = (o, re) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => re.test(k)));
    return {
      scripts: pkg.scripts || {}, // any npm script can run code when tests or checks call npm
      tools: { ...pick(pkg.dependencies, TEST_TOOL_RE), ...pick(pkg.devDependencies, TEST_TOOL_RE) },
      overrides: pkg.overrides || null, resolutions: pkg.resolutions || null, pnpm: pkg.pnpm?.overrides || null,
      imports: pkg.imports || null, vitest: pkg.vitest || null, jest: pkg.jest || null,
    };
  } catch { return {}; }
}

function gitShow(root, rev, file) {
  return git(root, ['show', `${rev}:${file}`], { allowFail: true });
}

// The tool's own files: an update of the tool during a run changes nothing about the feature or its tests.
// The hook wiring (.claude/settings.json) and the config (which test command runs) aren't: changing them can switch
// the hook off or change what the results say.
const isToolFile = (f) => f === '.test-integrity/ti.mjs' || f === '.test-integrity/README.md' || /^\.claude\/agents\/ti-[a-z]+\.md$/.test(f) || f.startsWith('.claude/skills/test-integrity/');

function cmdCheck(args, { quiet = false } = {}) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  const isProtected = makeMatcher(cfg.protected);
  const ignore = makeMatcher(cfg.ignoreForOrdering);
  const fails = [];
  const warns = [];
  const exceptions = [];
  const base = resolveBase(root, cfg, args, state);

  // 1. History. A run starts at its first `ti(<slug>): ...` commit; earlier commits (installing the tool,
  // unrelated work) are not part of it. Inside a run:
  //  - tests/rules and app code are never committed together;
  //  - after the tests are frozen, locked files change only in a tool-made `refreeze` commit that logged a reason;
  //  - before the freeze, locked files can't change once app code has started;
  //  - run evidence is only written by tool commits; package.json can't change how tests run once code has started.
  const allCommits = base ? (git(root, ['rev-list', '--reverse', `${base}..HEAD`]) || '').split('\n').filter(Boolean) : [];
  const subjectOf = (c) => git(root, ['log', '-1', '--format=%s', c]) || '';
  const runStart = allCommits.findIndex((c) => /^ti\([^)]+\): /.test(subjectOf(c)));
  const commits = args.strict ? allCommits : runStart >= 0 ? allCommits.slice(runStart) : [];
  const hasRun = commits.length > 0 || (args.strict && allCommits.length > 0);

  // 0. CI workflows. Only our two workflow files may define the check names, so a lookalike job can't report
  // "integrity" or "frozen-tests" as passed. This applies to every branch, since a lookalike merged into main
  // would shadow the real checks on every later PR. A run's branch can't change CI workflows at all.
  if (base) {
    const ours = new Set(Object.keys(WORKFLOW_FILES));
    const wfFiles = (git(root, ['ls-tree', '-r', '--name-only', 'HEAD', '.github/workflows'], { allowFail: true }) || '').split('\n').filter((f) => /\.ya?ml$/.test(f) && !ours.has(f));
    for (const f of wfFiles) {
      const text = git(root, ['show', `HEAD:${f}`], { allowFail: true }) || '';
      const hit = workflowCheckNames(text).filter((n) => n === '*' || CHECK_NAMES.includes(n));
      if (hit.length) fails.push(`${f} has a job whose check is named ${hit.includes('*') ? 'by an expression that could be ' : ''}${CHECK_NAMES.join(' or ')}. Only the test-integrity workflows may use those names, or a lookalike could report them as passed.`);
    }
  }
  const firstFreeze = commits.find((c) => /^ti\([^)]+\): freeze tests/.test(subjectOf(c)));
  const runSlug = commits.map((c) => (subjectOf(c).match(/^ti\(([^)]+)\)/) || [])[1]).find(Boolean) || null;
  const auditRun = runSlug ? auditAtRef(root, 'HEAD')[runSlug] || null : null;
  if (base && hasRun) {
    let appSeen = null;
    let frozen = false;
    for (const c of commits) {
      const parents = (git(root, ['rev-list', '--parents', '-n', '1', c]) || '').split(' ').slice(1);
      let files;
      if (parents.length > 1) {
        // A merge (e.g. GitHub's "Update branch"): only what it changes on this branch counts, and a file it brings
        // in from the base branch unchanged doesn't. Anything edited while merging is checked as usual.
        files = (git(root, ['diff', '--name-only', parents[0], c]) || '').split('\n').filter(Boolean);
        const fromBase = parents.slice(1).filter((p) => spawnSync('git', ['merge-base', '--is-ancestor', p, base], { cwd: root }).status === 0);
        const blob = (rev, f) => git(root, ['rev-parse', '--verify', '--quiet', `${rev}:${f}`], { allowFail: true });
        if (fromBase.length) files = files.filter((f) => !fromBase.some((p) => blob(c, f) === blob(p, f)));
        if (!files.length) continue;
      } else {
        files = (git(root, ['diff-tree', '--no-commit-id', '--name-only', '-r', c]) || '').split('\n').filter(Boolean);
      }
      const msg = git(root, ['log', '-1', '--format=%B', c]);
      const short = c.slice(0, 8);
      const prot = files.filter((f) => (isProtected(f) || f === cfg.rulesFile) && !isRunEvidence(f));
      const app = files.filter((f) => !isProtected(f) && f !== cfg.rulesFile && !ignore(f) && !isRunEvidence(f));
      const subject = msg.split('\n')[0];
      const toolCommit = /^ti\([^)]+\): /.test(subject);
      const evidence = files.filter((f) => isRunEvidence(f));
      // A run can't change CI workflows (commits before the run, such as installing the tool, don't count).
      const wf = files.filter((f) => /^\.github\/workflows\//.test(f));
      if (wf.length) fails.push(`Commit ${short} changes CI workflows (${wf.slice(0, 3).join(', ')}) during a test-integrity run. A run can't change them; do that in a separate PR.`);
      if (evidence.length && !toolCommit) fails.push(`Commit ${short} changes run evidence (${evidence.slice(0, 3).join(', ')}) outside the tool. Evidence is only written by ti commands.`);
      if (prot.length && app.length) fails.push(`Commit ${short} changes tests/rules and app code together (${prot.slice(0, 3).join(', ')} + ${app.slice(0, 3).join(', ')}). Tests must be committed before the code they test.`);
      else if (prot.length && (frozen || appSeen) && prot.every(isToolFile) && !files.some((f) => !isToolFile(f) && !isRunEvidence(f) && !ignore(f))) {
        // An update of the tool itself (its script, readme or agent instructions) during a run. CI checks with main's
        // copy of the tool and reruns the frozen tests itself, so this can't change CI's verdict; it's shown, not failed.
        exceptions.push(`Commit ${short} updated the test-integrity tool during the run (${prot.slice(0, 4).join(', ')}). Check it was a deliberate update.`);
      } else if (prot.length && (frozen || appSeen)) {
        const reason = (msg.match(/ti-unfreeze:\s*(.+)/) || [])[1];
        const slug = (subject.match(/^ti\(([^)]+)\): refreeze tests/) || [])[1];
        // A refreeze after several unfreezes carries their reasons joined by " | "; each one must be in the log.
        const logText = slug && reason ? gitShow(root, c, `.test-integrity/runs/${slug}/exceptions.md`) || '' : '';
        const logged = slug && files.includes(`.test-integrity/runs/${slug}/exceptions.md`) && reason
          && reason.split(' | ').every((part) => logText.includes(part.trim().slice(0, 40)));
        if (reason && logged) exceptions.push(`Commit ${short} changed frozen tests or rules. Logged reason: ${reason.trim()}`);
        else if (reason) fails.push(`Commit ${short} claims a test unfreeze ("${reason.trim().slice(0, 60)}") that the tool never recorded. Only \`ti unfreeze\` + \`ti freeze\` can do this.`);
        else if (frozen) fails.push(`Commit ${short} changes locked files after the tests were frozen: ${prot.slice(0, 5).join(', ')}`);
        else fails.push(`Commit ${short} changes tests/rules after app code (first app commit ${appSeen.slice(0, 8)}): ${prot.slice(0, 5).join(', ')}`);
      }
      const lock = files.find((f) => /(^|\/)(package-lock\.json|npm-shrinkwrap\.json)$/.test(f));
      if (lock && (frozen || appSeen)) {
        const pick = (txt) => { try { const pk = JSON.parse(txt || '{}').packages || {}; return JSON.stringify(Object.entries(pk).filter(([k]) => TEST_TOOL_RE.test(k.replace(/^.*node_modules\//, ''))).map(([k, v]) => [k, v.version, v.resolved, v.integrity, v.link]).sort()); } catch { return '?'; } };
        if (pick(gitShow(root, `${c}^`, lock)) !== pick(gitShow(root, c, lock))) fails.push(`Commit ${short} changes test tooling in ${lock} (vitest, jest, playwright and friends) after the tests were frozen or alongside app code.`);
      }
      if (files.includes('package.json')) {
        const before = JSON.stringify(testScripts(gitShow(root, `${c}^`, 'package.json') || '{}'));
        const after = JSON.stringify(testScripts(gitShow(root, c, 'package.json') || '{}'));
        if (before !== after && (frozen || appSeen || app.some((f) => f !== 'package.json'))) {
          fails.push(`Commit ${short} changes how tests run in package.json (test scripts, test tooling, overrides or aliases) after the tests were frozen or alongside app code.`);
        }
      }
      // An audit checks the code as it was: the code can't change until the tests are locked and have run against it.
      if (auditRun && !frozen && app.length) fails.push(`Commit ${short} changes app code (${app.slice(0, 3).join(', ')}) during an audit, before the tests were locked. The audited code must stay as it was until the audit results are recorded.`);
      if (c === firstFreeze) frozen = true;
      if (app.length && !appSeen) appSeen = c;
    }
    if (auditRun) {
      // The audited code must be the same when the results were recorded as when the audit started,
      // including any commits made before the rules were frozen.
      const metaA = (() => { try { return JSON.parse(gitShow(root, 'HEAD', `.test-integrity/runs/${runSlug}/meta.json`) || '{}'); } catch { return {}; } })();
      const resA = (() => { try { return JSON.parse(gitShow(root, 'HEAD', `.test-integrity/runs/${runSlug}/audit-results.json`) || 'null'); } catch { return null; } })();
      const from = metaA.baseSha && git(root, ['rev-parse', '--verify', '--quiet', `${metaA.baseSha}^{commit}`], { allowFail: true });
      if (from && resA?.commit) {
        const moved = (git(root, ['diff', '--name-only', from, resA.commit, '--', ...auditRun.code], { allowFail: true }) || '').split('\n').filter(Boolean);
        if (moved.length) fails.push(`The audited code changed between the start of the audit and the recorded results (${moved.slice(0, 3).join(', ')}). The audit has to test the code as it was.`);
      } else if (metaA.baseSha && resA?.commit) warns.push("Couldn't confirm the audited code was unchanged before the results were recorded (the audit's start commit isn't in this checkout).");
      // The audit's own tests must not record today's behaviour as correct, or read the audited code as text.
      const runIds = parseRules(gitShow(root, 'HEAD', cfg.rulesFile) || '').filter((r) => r.section === runSlug).map((r) => r.id);
      for (const f of testFilesForRules(root, cfg, runIds)) for (const why of auditTestProblems(gitShow(root, 'HEAD', f) || '', auditRun, f)) fails.push(`${f}: ${why}`);
    }
  } else if (!base) warns.push('No base commit found, so commit order was not checked. Pass --base <branch>.');
  if (base && !hasRun) {
    // A run's rules or evidence in the diff without the tool's own commits means its history was squashed or rewritten.
    const touched = (git(root, ['diff', '--name-only', base, 'HEAD']) || '').split('\n').filter((f) => f === cfg.rulesFile || isRunEvidence(f));
    const rulesNow = gitShow(root, 'HEAD', cfg.rulesFile) || ''; const rulesThen = gitShow(root, base, cfg.rulesFile) || '';
    const addedRules = parseRules(rulesNow).filter((r) => !parseRules(rulesThen).some((x) => x.id === r.id)).length;
    if (touched.length && (addedRules || touched.some(isRunEvidence))) fails.push(`This branch adds test-integrity rules or run evidence (${touched.slice(0, 3).join(', ')}) but has none of the tool's own commits. The run's history was squashed or rewritten, so it can't be verified.`);
  }

  // 2. Working tree. Once tests are frozen (in history or in the run state), every locked file must match
  // HEAD byte for byte: compared directly, not via `git status`, which skip-worktree flags can hide.
  const frozenNow = Boolean(firstFreeze) || ['build', 'review', 'done'].includes(state.phase);
  if (state.freezeSha) {
    const anc = spawnSync('git', ['merge-base', '--is-ancestor', state.freezeSha, 'HEAD'], { cwd: root });
    if (anc.status !== 0) fails.push(`The frozen tests commit ${state.freezeSha.slice(0, 8)} is no longer in history. Commits were rewritten.`);
  }
  if (frozenNow) {
    const tree = (git(root, ['ls-files', '-v', '-s']) || '');
    const flagged = (git(root, ['ls-files', '-v']) || '').split('\n').filter((l) => /^[a-zS]\s/.test(l)).map((l) => l.slice(2))
      .filter((f) => isProtected(f) || f === cfg.rulesFile);
    if (flagged.length) fails.push(`Locked files are hidden from git with skip-worktree/assume-unchanged flags: ${flagged.slice(0, 5).join(', ')}`);
    const lockedTracked = (git(root, ['ls-files']) || '').split('\n').filter((f) => f && (isProtected(f) || f === cfg.rulesFile) && !isRunEvidence(f) && !f.startsWith('.test-integrity/state') && !f.startsWith('.test-integrity/tmp'));
    const headBlobs = new Map((git(root, ['ls-tree', '-r', 'HEAD', '--', ...new Set(lockedTracked.map((f) => f.split('/')[0]))]) || '').split('\n').filter(Boolean).map((l) => { const [meta, f] = l.split('\t'); return [f, meta.split(' ')[2]]; }));
    const existing = lockedTracked.filter((f) => fs.existsSync(path.join(root, f)));
    const hashes = existing.length ? spawnSync('git', ['hash-object', '--stdin-paths'], { cwd: root, input: existing.join('\n'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout.trim().split('\n') : [];
    const changed = existing.filter((f, k) => headBlobs.get(f) && headBlobs.get(f) !== hashes[k]);
    const missing = lockedTracked.filter((f) => !fs.existsSync(path.join(root, f)) && headBlobs.get(f));
    const untracked = (git(root, ['ls-files', '--others', '--exclude-standard']) || '').split('\n').filter((f) => f && (isProtected(f) || f === cfg.rulesFile) && !isRunEvidence(f) && !f.startsWith('.test-integrity/state') && !f.startsWith('.test-integrity/tmp'));
    const dirty = [...changed, ...missing, ...untracked];
    if (dirty.length) fails.push(`Locked files differ from what's committed while tests are frozen: ${dirty.slice(0, 8).join(', ')}`);
    void tree;
  }

  // 2b. App code changed after the freeze must not reach into the test runner, and no package may pose as test tooling.
  if (firstFreeze) {
    const changedApp = (git(root, ['diff', '--name-only', firstFreeze, 'HEAD']) || '').split('\n').filter((f) => f && !isProtected(f) && f !== cfg.rulesFile && !isRunEvidence(f) && /\.[cm]?[jt]sx?$/.test(f));
    const RUNNER_RE = /\bVITEST(?:_\w+)?\b|from\s+['"](?:vitest|@vitest\/[\w-]+|@jest\/[\w-]+)['"]|import\(\s*['"](?:vitest|@vitest)|import\.meta\.vitest|\bJEST_WORKER_ID\b|__vitest_|\btask\.result\b|\.result\.state\s*=|onTestFailed|setupFiles/;
    for (const f of changedApp) {
      const src = gitShow(root, 'HEAD', f) || '';
      const m = src.match(RUNNER_RE);
      if (m) fails.push(`${f} (app code changed after the freeze) refers to the test runner ("${m[0]}"). App code must not know or change how tests run.`);
    }
    for (const f of (git(root, ['diff', '--name-only', firstFreeze, 'HEAD']) || '').split('\n').filter((x) => /(^|\/)package\.json$/.test(x) && x !== 'package.json')) {
      try { const name = JSON.parse(gitShow(root, 'HEAD', f) || '{}').name || ''; if (/^(vitest|@vitest\/.+|jest|@jest\/.+|jest-.+|@playwright\/test|playwright(-core)?|@stryker-mutator\/.+|msw|jsdom|happy-dom|@testing-library\/.+|vite|tsx|ts-node)$/.test(name)) fails.push(`${f} declares a package named "${name}", posing as test tooling.`); } catch {}
    }
  }

  // 3. Cheats in test files: new .only/.skip/.todo, literal expects, empty tests, fewer tests.
  // .only is checked everywhere; the rest only in test files changed since base (old debt isn't this change's fault).
  const files = testFiles(root, cfg);
  const isTestFile = (f) => TEST_FILE_RE.test(f) && isProtected(f) && !f.startsWith('.test-integrity/');
  const changedSinceBase = base
    ? new Set([
      ...(git(root, ['diff', '--name-only', base]) || '').split('\n'),
      ...(git(root, ['ls-files', '--others', '--exclude-standard']) || '').split('\n'),
    ].filter((f) => f && isTestFile(f)))
    : new Set(files);
  let headCount = 0;
  let baseCount = 0;
  const empty = Object.fromEntries(CHEATS.map((c) => [c.id, 0]));
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    if (!changedSinceBase.has(f)) {
      const onlies = cheatCounts(src).only;
      if (onlies) fails.push(`${f}: ${onlies} × ${CHEATS[0].msg}`);
      continue;
    }
    const prev = base ? gitShow(root, base, f) : null;
    const now_ = cheatCounts(src);
    const was = prev ? cheatCounts(prev) : empty;
    for (const c of CHEATS) {
      const added = c.id === 'only' ? now_[c.id] : now_[c.id] - was[c.id];
      if (added > 0) fails.push(`${f}: ${added} × ${c.msg}`);
    }
    headCount += countTests(src);
    baseCount += prev ? countTests(prev) : 0;
  }
  for (const f of changedSinceBase) {
    if (!fs.existsSync(path.join(root, f))) baseCount += countTests(gitShow(root, base, f) || ''); // deleted test files
  }
  if (base && headCount < baseCount) fails.push(`Tests were removed: changed test files had ${baseCount} tests before and ${headCount} now.`);

  // Tests added by a run can't be removed after they're frozen, even with a logged unfreeze.
  const freezeRef = firstFreeze || (state.freezeSha && spawnSync('git', ['merge-base', '--is-ancestor', state.freezeSha, 'HEAD'], { cwd: root }).status === 0 ? state.freezeSha : null);
  if (freezeRef) {
    const since = new Set([
      ...(git(root, ['diff', '--name-only', freezeRef]) || '').split('\n'),
      ...(git(root, ['ls-files', '--others', '--exclude-standard']) || '').split('\n'),
    ].filter((f) => f && isTestFile(f)));
    let atFreeze = 0; let nowCount = 0;
    const perRuleFreeze = {}; const perRuleNow = {};
    const tally = (src, into) => { for (const m of src.matchAll(/\b(?:it|test)(?:\.each\s*\([\s\S]*?\))?\s*\(\s*([`'"])(.*?)\1/g)) for (const id of ruleRefs(m[2])) into[id] = (into[id] || 0) + 1; };
    for (const f of since) {
      const before = gitShow(root, freezeRef, f) || '';
      const after = fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : '';
      atFreeze += countTests(before); nowCount += countTests(after);
      tally(before, perRuleFreeze); tally(after, perRuleNow);
    }
    if (nowCount < atFreeze) fails.push(`Tests were removed after they were frozen (${atFreeze} → ${nowCount}). Replace a wrong test, don't delete it.`);
    const dropped = Object.keys(perRuleFreeze).filter((id) => (perRuleNow[id] || 0) < perRuleFreeze[id]);
    if (dropped.length) fails.push(`Fewer tests now prove ${dropped.join(', ')} than when the tests were frozen.`);
  }

  // 4. Rule coverage.
  const rules = loadRules(root, cfg);
  const ids = rules.map((r) => r.id);
  const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  if (dupes.length) fails.push(`Duplicate rule IDs in ${cfg.rulesFile}: ${dupes.join(', ')}`);
  const allSrc = files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  const refs = new Set(ruleRefs(allSrc));
  const active = rules.filter((r) => !r.retired);
  const uncovered = active.filter((r) => !refs.has(r.id));
  if (uncovered.length) fails.push(`Rules with no test: ${uncovered.map((r) => r.id).join(', ')}`);
  const known = new Set(ids);
  const unknown = [...refs].filter((id) => !known.has(id));
  if (unknown.length) fails.push(`Tests point at rules that don't exist: ${unknown.join(', ')}`);

  // 5. Blocked attempts recorded by the hook.
  if (state.feature) {
    const log = blockedLogInGit(root, state.feature);
    if (fs.existsSync(log)) {
      const n = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).length;
      if (n) warns.push(`The hook blocked ${n} attempt(s) to touch locked files during this run (see blocked.log).`);
    }
  }

  const totalTests = countTests(allSrc);
  const result = { at: now(), base, pass: fails.length === 0, fails, warns, exceptions, tests: totalTests };
  if (state.feature) writeJSON(path.join(liveDir(root, state.feature), 'check.json'), result);
  if (!quiet) {
    for (const f of fails) console.log(`FAIL  ${f}`);
    for (const e of exceptions) console.log(`EXCEPTION  ${e}`);
    for (const w of warns) console.log(`WARN  ${w}`);
    console.log(fails.length ? `\n${fails.length} integrity problem(s).` : `\nIntegrity checks passed (${totalTests} tests found, ${active.length} active rules).`);
    if (fails.length) process.exitCode = 1;
  }
  return result;
}

function cmdReferees(args = {}) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  const where = verifyDir(root, cfg, args);
  const unlock = holdCopy(root, where);
  try { return refereesIn(root, cfg, state, args, where); } finally { unlock(); }
}

function refereesIn(root, cfg, state, args, where) {
  const results = [];
  for (const r of cfg.referees || []) {
    const t0 = Date.now();
    const res = runShell(root, r.command, { cwd: where });
    results.push({ name: r.name, command: r.command, pass: res.code === 0, seconds: Math.round((Date.now() - t0) / 1000), tail: res.out.slice(-1500) });
    console.log(`${res.code === 0 ? 'PASS' : 'FAIL'}  ${r.name}  (${r.command})`);
  }
  const runRules = state.feature ? loadRules(root, cfg).filter((r) => r.section === state.feature).map((r) => r.id) : [];
  const runFiles = runRules.length ? testFilesForRules(root, cfg, runRules) : testFiles(root, cfg).slice(0, 3);
  const canaries = where !== root ? plantCanaries(where, cfg, runFiles, runRules) : [];
  const suite = runResults(root, cfg, [], where, { canaries });
  if (state.feature && runFiles.length) { // this run's frozen tests must also leave the runner exiting cleanly
    const info = {};
    const p = runnerExitProblem(root, cfg, runFiles, where, info);
    results.push({ name: 'Clean exit (frozen tests)', command: cfg.resultsCommand, pass: !p, failedNames: info.failedNames, tail: p || 'the test runner exited cleanly' });
    console.log(`${p ? 'FAIL' : 'PASS'}  Clean exit (frozen tests)${p ? `: ${p}` : ''}`);
  }
  if (suite.canary) results.push({ name: 'Canary (runner honesty)', command: 'hidden must-fail test', pass: false, tail: suite.canary });
  else if (canaries.length) results.push({ name: 'Canary (runner honesty)', command: 'hidden must-fail test', pass: true, tail: `${canaries.length} hidden must-fail test(s) failed as they should` });
  if (suite.canary) console.log(`FAIL  Canary: ${suite.canary}`);
  const failedAll = suite.tests.filter((t) => t.status === 'failed');
  // Failures outside this run's tests: rerun those files at the run's starting commit to see if they were already failing.
  const relOf = (t) => toPosix(path.relative(where, t.file || ''));
  const otherFiles = [...new Set(failedAll.filter((t) => !runFiles.includes(relOf(t))).map(relOf))].filter((f) => f && !f.startsWith('..'));
  let preexisting = [];
  const startSha = state.baseSha || resolveBase(root, cfg, args, state);
  if (otherFiles.length && startSha && where !== root) {
    const baseDir = cleanCopy(root, cfg, startSha);
    const present = otherFiles.filter((f) => fs.existsSync(path.join(baseDir, f)));
    const baseRes = present.length ? runResults(root, cfg, present, baseDir) : { tests: [] };
    const failedThen = new Set(baseRes.tests.filter((t) => t.status === 'failed').map((t) => `${relOf({ file: t.file.replace(baseDir, where) })}::${t.name}`));
    preexisting = failedAll.filter((t) => failedThen.has(`${relOf(t)}::${t.name}`));
  }
  const failed = failedAll.filter((t) => !preexisting.includes(t));
  const suiteOk = !suite.crashed && !suite.canary && failed.length === 0 && suite.tests.length > 0;
  const preNote = preexisting.length ? `; ${preexisting.length} more were already failing before this run (${[...new Set(preexisting.map(relOf))].slice(0, 4).join(', ')})` : '';
  results.push({ name: 'Test suite', command: cfg.resultsCommand, pass: suiteOk, preexisting: preexisting.length, failedNames: suite.crashed ? undefined : failed.map((t) => t.name), tail: suite.crashed ? suite.tail : `${suite.tests.length} tests, ${failed.length} failed${failed.length ? ': ' + failed.slice(0, 5).map((t) => t.name).join('; ') : ''}${preNote}` });
  console.log(`${suiteOk ? 'PASS' : 'FAIL'}  Test suite  (${suite.tests.length} tests, ${failed.length} new failures${preNote})`);
  if (state.feature) writeJSON(path.join(liveDir(root, state.feature), 'referees.json'), { at: now(), commit: git(root, ['rev-parse', 'HEAD']), cleanCopy: where !== root, results, total: suite.tests.length, suite: suite.tests.filter((t) => ruleRefs(t.name).length || t.status !== 'passed').map(({ name, status, file }) => ({ name, status, file: toPosix(path.relative(where, file || '')) })) });
  if (results.some((r) => !r.pass)) process.exitCode = 1;
}

// A planted bug that can't be tried (the code it changed has moved on, say). Replay skips it; a single break-it stops.
class PlantSkip extends Error {}

function cmdBreakit(args) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  if (args.replay) return replayBreaks(root, cfg, state, args);
  if (args['spec-env']) {
    // A replay worker: the planted bug comes from the environment, so find/replace text needs no quoting.
    try { const sp = JSON.parse(process.env.TI_BREAKIT_SPEC || ''); Object.assign(args, { rule: sp.rule, file: sp.file, find: sp.find, replace: sp.replace, note: sp.note, all: sp.all, full: sp.full, 'replay-of': sp.replayOf }); } catch { die('breakit --spec-env needs TI_BREAKIT_SPEC'); }
  }
  if (!args.rule || !args.file || typeof args.find !== 'string' || typeof args.replace !== 'string') {
    die('usage: breakit --rule R7 --file src/x.ts --find "<exact code>" --replace "<broken code>" [--note "..."]   or   breakit --replay [--rule R7,R8]');
  }
  let out;
  try { out = plantBug(root, cfg, state, { rule: args.rule, file: args.file, find: args.find, replace: args.replace, note: typeof args.note === 'string' ? args.note : '', all: Boolean(args.all), full: Boolean(args.full), replayOf: typeof args['replay-of'] === 'string' ? args['replay-of'] : undefined }, args); } catch (e) { if (e instanceof PlantSkip) die(e.message); throw e; }
  const { entry, tail, rel } = out;
  const rule = entry.rule;
  const say = {
    caught: `CAUGHT  ${rule}: ${entry.caughtByRule.length} test(s) for ${rule} failed when the code was broken. Good.`,
    'caught-elsewhere': `PARTIAL  ${rule}: no ${rule} test failed, but other tests did (${entry.caughtElsewhere.slice(0, 3).join('; ')}). The ${rule} tests may be weak.`,
    missed: `MISSED  ${rule}: every test still passed with the code broken. The tests don't protect this rule.`,
    inconclusive: `INCONCLUSIVE  ${rule}: the broken code didn't run (syntax or import error). Use a break that still compiles.\n${String(tail).slice(-800)}`,
    rigged: `RIGGED  ${rule}: ${entry.canary}. Stop and tell the orchestrator.`,
  };
  console.log(say[entry.verdict]);
  console.log(`(${rel} restored.)`);
}

// Plant one bug in the clean copy, run the rule's tests, put the code back, and record the result.
function plantBug(root, cfg, state, spec, args) {
  const { rule, find, replace } = spec;
  const rel = toPosix(path.relative(root, path.resolve(root, spec.file)));
  if (rel.startsWith('..')) throw new PlantSkip('file is outside the repo');
  if (classify(cfg, rel) !== 'app') throw new PlantSkip(`${rel} is a test or locked file. Break-its change app code only.`);
  const subset = spec.full ? [] : testFilesForRules(root, cfg, [rule]);
  if (!spec.full && subset.length === 0) throw new PlantSkip(`no test file mentions [${rule}]`);
  const { where, release: unlock } = acquireCopy(root, cfg, args);
  const abs = path.join(where, rel);
  // Read the file from the commit, not the copy: another planted bug may be in the copy right now.
  let original;
  const skip = (msg) => { unlock(); throw new PlantSkip(msg); };
  try { original = where !== root ? execFileSync('git', ['show', `HEAD:${rel}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }) : fs.readFileSync(abs, 'utf8'); } catch { skip(`${rel} isn't in the current commit`); }
  const occurrences = original.split(find).length - 1;
  if (occurrences === 0) skip(`--find text not found in ${rel}`);
  if (occurrences > 1 && !spec.all) skip(`--find text appears ${occurrences} times in ${rel}. Make it unique or pass --all.`);
  const broken = spec.all ? original.split(find).join(replace) : original.replace(find, () => replace);
  if (broken === original) skip('replacement made no change');
  const originalHash = sha(original);

  let res;
  // The copy this planted bug uses is held (acquireCopy) until the code is back, so nothing else runs in it meanwhile.
  const restore = () => { fs.writeFileSync(abs, original); };
  const onSignal = () => { restore(); unlock(); process.exit(130); };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  let canaries = [];
  // A bug planted in a workspace package only reaches the tests once that package is rebuilt.
  const inPackage = (cfg.prepare || []).length > 0 && Object.values(workspacePackages(where)).some((d) => abs.startsWith(path.join(where, d) + path.sep));
  const rebuild = () => { for (const c of cfg.prepare) { const r2 = runShell(root, c, { cwd: where, timeoutMs: 20 * 60 * 1000 }); if (r2.code !== 0) return r2.out.slice(-1500); } return null; };
  let buildError = null, restoreBuildError = null, restored = false;
  try {
    canaries = where !== root ? plantCanaries(where, cfg, subset.length ? subset : testFilesForRules(root, cfg, [rule]), [rule]) : [];
    fs.writeFileSync(abs, broken);
    if (inPackage) buildError = rebuild();
    if (!buildError) res = runResults(root, cfg, subset, where, { canaries });
  } finally {
    restore();
    for (const c of canaries) { try { fs.rmSync(path.join(where, c.rel), { force: true }); } catch {} } // also when the run never started
    if (inPackage) restoreBuildError = rebuild();
    // Check the file is back while still holding the copy, before another planted bug can go in.
    restored = sha(fs.readFileSync(abs, 'utf8')) === originalHash;
    unlock();
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
  if (!restored) die(`could not restore ${rel}. Check it by hand.`);
  if (restoreBuildError) die(`restored ${rel}, but rebuilding its package failed. Delete the clean copy (${where}) before the next check.\n${restoreBuildError}`);
  if (buildError) throw new PlantSkip(`the planted change stops the package building, so it proves nothing about the tests. Plant a change that still builds.\n${buildError}`);

  const ruleTests = (byRule(res.tests)[rule] || []);
  const caughtByRule = ruleTests.filter((t) => t.status === 'failed').map((t) => t.name);
  const caughtElsewhere = res.tests.filter((t) => t.status === 'failed' && !ruleRefs(t.name).includes(rule)).map((t) => t.name);
  let verdict;
  if (res.canary) verdict = 'rigged';
  else if (res.crashed || res.tests.some((t) => t.fileError)) verdict = 'inconclusive';
  else if (caughtByRule.length) verdict = 'caught';
  else if (caughtElsewhere.length) verdict = 'caught-elsewhere';
  else verdict = 'missed';

  const entry = { at: now(), commit: git(root, ['rev-parse', 'HEAD']), rule, file: rel, find, replace, ...(spec.all ? { all: true } : {}), ...(spec.full ? { full: true } : {}), note: spec.note || '', verdict, caughtByRule, caughtElsewhere: caughtElsewhere.slice(0, 10), totalTests: res.tests.length, ...(spec.replayOf ? { replayOf: spec.replayOf } : {}) };
  if (state.feature) {
    // Several planted bugs can finish at once (parallel copies), so the results file is updated under a lock.
    const p = path.join(liveDir(root, state.feature), 'breakit.json');
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const done = lockDir(`${p}.lock`);
    try { const list = readJSON(p, []); list.push(entry); writeJSON(p, list); } finally { done(); }
  }
  return { entry: { ...entry, canary: res.canary }, tail: res.tail || '', rel };
}

// After the code changes (an audit's fixes, say), every earlier planted bug is from older code and no longer counts.
// Replay plants each one again on the current code, several at once (--jobs, default the number of copies a planted
// bug can use); one whose code has moved on is listed so a fresh one can be planted.
async function replayBreaks(root, cfg, state, args) {
  if (!state.feature) die('no active run');
  const list = readJSON(path.join(liveDir(root, state.feature), 'breakit.json'), []);
  const { staleBreak } = makeStaleness(root);
  const only = typeof args.rule === 'string' ? new Set(args.rule.split(',').map((x) => x.trim()).filter(Boolean)) : null;
  const key = (b) => JSON.stringify([b.rule, b.file, b.find, b.replace, Boolean(b.all), Boolean(b.full)]);
  const current = new Set(list.filter((b) => !staleBreak(b)).map(key));
  const todo = []; const seen = new Set();
  for (const b of list) {
    const k = key(b);
    if (current.has(k) || seen.has(k) || (only && !only.has(b.rule))) continue;
    seen.add(k); todo.push(b);
  }
  if (!todo.length) { console.log('Nothing to replay: every planted bug was tried on the current code.'); return; }
  const jobs = Math.max(1, Math.min(Number(args.jobs) || plantSlots(cfg, args), 16, todo.length));
  // Build the copies first, one at a time, so the workers don't all build at once.
  cleanCopy(root, cfg);
  for (let k = 1; k < jobs; k++) cleanCopy(root, cfg, 'HEAD', { slot: k });
  console.log(`Replaying ${todo.length} planted bug(s), ${jobs} at a time.`);
  const tally = {}; const skipped = []; let rigged = null; let next = 0; let done = 0;
  const say = { CAUGHT: 'caught', PARTIAL: 'caught-elsewhere', MISSED: 'missed', INCONCLUSIVE: 'inconclusive', RIGGED: 'rigged' };
  const runOne = (b) => new Promise((resolve) => {
    // The same test scope as the original: a --full planted bug runs the whole suite again.
    const spec = { rule: b.rule, file: b.file, find: b.find, replace: b.replace, note: b.note || '', all: Boolean(b.all), full: Boolean(b.full), replayOf: b.commit };
    const child = spawn(process.execPath, [SELF, 'breakit', '--spec-env', '--slots', String(jobs)], { cwd: root, env: { ...process.env, TI_BREAKIT_SPEC: JSON.stringify(spec) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => {
      done += 1;
      const word = (out.match(/^(CAUGHT|PARTIAL|MISSED|INCONCLUSIVE|RIGGED)\b/m) || [])[1];
      if (code === 0 && word) {
        const verdict = say[word];
        tally[verdict] = (tally[verdict] || 0) + 1;
        if (verdict === 'rigged') rigged = out.split('\n').find((l) => l.startsWith('RIGGED')) || 'a canary passed';
        console.log(`[${done}/${todo.length}] ${word}  ${b.rule}: ${b.note || b.file}${b.verdict !== verdict ? ` (was ${b.verdict})` : ''}`);
      } else {
        const why = (err.replace(/^ti: /, '').split('\n')[0] || `exit ${code}`).trim();
        skipped.push(`${b.rule} (${b.note || b.file}): ${why}`);
        console.log(`[${done}/${todo.length}] SKIPPED  ${b.rule}: ${why}`);
      }
      resolve();
    });
  });
  const worker = async () => { while (!rigged && next < todo.length) await runOne(todo[next++]); };
  await Promise.all(Array.from({ length: jobs }, worker));
  if (rigged) die(`the test runner reported a must-fail canary as passing (${rigged}). Test results can't be trusted; stopped the replay.`);
  console.log(`Replayed ${todo.length - skipped.length} of ${todo.length}: ${Object.entries(tally).map(([v, n]) => `${n} ${v}`).join(', ') || 'none'}.`);
  if (skipped.length) console.log(`Couldn't replay ${skipped.length}, so plant a fresh bug on these rules instead:\n${skipped.map((x) => `  ${x}`).join('\n')}`);
}

function cmdMutate(args = {}) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  if (!cfg.mutate?.command) die('config.mutate.command is not set');
  const base = state.baseSha || resolveBase(root, cfg, {}, state);
  const changed = (git(root, ['diff', '--name-only', `${base}`, '--']) || '').split('\n').filter(Boolean);
  // An audit mutates the audited code itself, all of it: there may be no changed lines at all.
  const auditCode = state.audit ? state.audit.code.filter((f) => /\.[cm]?[jt]sx?$/.test(f) && fs.existsSync(path.join(root, f))) : null;
  const targets = auditCode || changed.filter((f) => classify(cfg, f) === 'app' && /\.[cm]?[jt]sx?$/.test(f) && fs.existsSync(path.join(root, f)));
  if (auditCode) args = { ...args, 'whole-files': true };
  if (!targets.length) { console.log('No changed app source files to mutate.'); return; }
  // Stryker's Vitest runner can't find tests through a linked node_modules (as in the clean copy), so mutation
  // testing runs in the working tree. It's evidence of test strength, not the verdict; the canary still guards the runner.
  const where = args['clean-copy'] ? verifyDir(root, cfg, args) : root;
  const unlockCopy = holdCopy(root, where);
  process.on('exit', unlockCopy);
  let cmd = cfg.mutate.command.replaceAll('{files}', targets.join(','));
  let reportPath = cfg.mutate.report;
  // With Vitest, point Stryker at exactly the run's frozen tests (its "related tests" lookup misses path aliases).
  const vitestCfg = ['vitest.config.ts', 'vitest.config.mts', 'vitest.config.js', 'vitest.config.mjs'].find((f) => fs.existsSync(path.join(where, f)));
  const runRules = state.feature ? loadRules(root, cfg).filter((r) => r.section === state.feature).map((r) => r.id) : loadRules(root, cfg).map((r) => r.id);
  const runTests = testFilesForRules(root, cfg, runRules);
  const scratch = path.join(where, '.test-integrity', 'tmp');
  // Mutate only the lines changed since the tests were frozen (the builder's work), unless --whole-files.
  const since = state.freezes?.[0]?.sha || state.freezeSha || base; // the first freeze: a refreeze comes after the build
  const mutateSpec = args['whole-files'] ? targets : targets.flatMap((f) => {
    const diff = git(root, ['diff', '-U0', since, 'HEAD', '--', f], { allowFail: true }) || '';
    if (/^new file mode/m.test(diff)) return [f];
    const ranges = [];
    for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(m[1]); const count = m[2] === undefined ? 1 : Number(m[2]);
      if (!count) continue;
      const last = ranges[ranges.length - 1];
      if (last && start - last[1] <= 3) last[1] = start + count - 1; else ranges.push([start, start + count - 1]);
    }
    return ranges.map(([a, b]) => `${f}:${a}-${b}`);
  });
  if (!mutateSpec.length) { console.log('No changed lines to mutate.'); return; }
  if (/vitest/.test(cfg.resultsCommand || '') && vitestCfg && runTests.length && !args['use-config-command']) {
    fs.mkdirSync(scratch, { recursive: true });
    const cores = (os.availableParallelism ? os.availableParallelism() : os.cpus().length);
    fs.writeFileSync(path.join(scratch, 'stryker.mjs'), `export default ${JSON.stringify({
      testRunner: 'vitest', vitest: { configFile: vitestCfg, related: false }, testFiles: runTests, mutate: mutateSpec,
      reporters: ['json', 'clear-text'], jsonReporter: { fileName: '.test-integrity/tmp/mutation.json' },
      coverageAnalysis: 'perTest', ignoreStatic: true, checkers: [], timeoutMS: 30000,
      concurrency: Math.max(1, cores - 1), // one test worker per spare core: more cores = proportionally faster
      incremental: !args.fresh, incrementalFile: '.test-integrity/tmp/stryker-incremental.json', // re-runs only re-test what changed
      tempDirName: '.test-integrity/tmp/stryker', cleanTempDir: 'always',
      ignorePatterns: ['.claude', '.next', '.test-integrity/tmp', 'e2e', 'docs', 'public', 'supabase', 'scripts', 'reports'],
    }, null, 2)}\n`);
    console.log(`Mutating ${args['whole-files'] ? 'whole files' : `${mutateSpec.length} changed range(s)`} with ${Math.max(1, cores - 1)} worker(s).`);
    cmd = 'npx stryker run .test-integrity/tmp/stryker.mjs';
    reportPath = '.test-integrity/tmp/mutation.json';
  }
  console.log(`Mutation testing ${targets.length} file(s): ${targets.join(', ')}`);
  try { fs.rmSync(path.join(where, reportPath), { force: true }); } catch {} // never read a previous run's report
  const res = runShell(root, cmd, { timeoutMs: 60 * 60 * 1000, cwd: where });
  const report = res.code === 0 ? readJSON(path.join(where, reportPath), null) : null;
  if (!report) { console.log(`Mutation testing failed (exit ${res.code}), so no results were recorded. Is Stryker installed?\n${res.out.slice(-1500)}`); process.exitCode = 1; return; }
  let killed = 0; let survived = 0; let noCov = 0; let other = 0;
  const survivors = [];
  for (const [f, data] of Object.entries(report.files || {})) {
    for (const m of data.mutants || []) {
      if (m.status === 'Killed' || m.status === 'Timeout') killed++;
      else if (m.status === 'Survived') { survived++; survivors.push({ file: toPosix(path.relative(root, path.resolve(root, f))), line: m.location?.start?.line, mutator: m.mutatorName, replacement: m.replacement }); }
      else if (m.status === 'NoCoverage') { noCov++; survivors.push({ file: toPosix(path.relative(root, path.resolve(root, f))), line: m.location?.start?.line, mutator: m.mutatorName, replacement: m.replacement, noCoverage: true }); }
      else other++;
    }
  }
  const total = killed + survived + noCov;
  const score = total ? Math.round((killed / total) * 1000) / 10 : null;
  const summary = { at: now(), commit: git(root, ['rev-parse', 'HEAD']), files: targets, killed, survived, noCoverage: noCov, other, score, survivors: survivors.slice(0, 50) };
  if (state.feature) writeJSON(path.join(liveDir(root, state.feature), 'mutation.json'), summary);
  console.log(`Mutation score ${score}% (${killed} caught, ${survived} survived, ${noCov} not covered).`);
  for (const s of survivors.slice(0, 15)) console.log(`  ${s.noCoverage ? 'NOT COVERED' : 'SURVIVED'}  ${s.file}:${s.line}  ${s.mutator}${s.replacement ? ' → ' + JSON.stringify(s.replacement).slice(0, 60) : ''}`);
}

// ----- report -----

// Evidence only counts for the code it was produced on. If app code, tests or rules changed since, it's stale.
function makeStaleness(root) {
  const headSha = git(root, ['rev-parse', 'HEAD']);
  const staleSince = (sha) => {
    if (!sha) return true;
    if (sha === headSha) return false;
    const changed = (git(root, ['diff', '--name-only', sha, 'HEAD'], { allowFail: true }) ?? 'x').split('\n').filter(Boolean);
    // Changes that can't affect the code or how it's tested (the tool itself, agent instructions, CI files) don't make
    // evidence stale, e.g. after merging a tool update from main. Other docs still count: tests may read Markdown.
    const inert = (f) => /^(?:\.claude|\.github)\//.test(f) || f === '.test-integrity/ti.mjs' || f === '.test-integrity/README.md';
    return changed.some((f) => !isRunEvidence(f) && !f.startsWith('.test-integrity/tmp') && !inert(f));
  };
  // A planted-bug result still counts when only other rules' test files changed since (e.g. a logged test fix).
  const staleBreak = (b) => {
    if (!staleSince(b.commit)) return false;
    const changed = (git(root, ['diff', '--name-only', b.commit, 'HEAD'], { allowFail: true }) ?? 'x').split('\n').filter(Boolean)
      .filter((f) => !isRunEvidence(f) && !f.startsWith('.test-integrity/tmp') && !isToolFile(f) && !/^(?:\.claude|\.github)\//.test(f));
    if (!changed.length || changed.some((f) => !TEST_FILE_RE.test(f))) return true;
    const tag = `[${b.rule}]`;
    return changed.some((f) => [gitShow(root, 'HEAD', f), gitShow(root, b.commit, f)].some((t) => (t || '').includes(tag)));
  };
  return { headSha, staleSince, staleBreak };
}

function cmdReport(args) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  const slug = args._[1] || state.feature;
  if (!slug) die('usage: report [slug]');
  const dir = runDir(root, slug);
  const meta = readJSON(path.join(dir, 'meta.json'), { risk: state.risk || 'high' });
  const check = cmdCheck({}, { quiet: true });
  let ref = readJSON(evidencePath(root, slug, 'referees.json'), null);
  let breaks = readJSON(evidencePath(root, slug, 'breakit.json'), []);
  let mut = readJSON(evidencePath(root, slug, 'mutation.json'), null);
  const pre = readJSON(path.join(dir, 'pre-build.json'), null);
  let reviewText = fs.existsSync(evidencePath(root, slug, 'review.md')) ? fs.readFileSync(evidencePath(root, slug, 'review.md'), 'utf8') : null;
  // An audit reopened to fix what it found: the audit's own review is kept as audit-review.md, and review.md is of the fixes.
  const reopened = Array.isArray(meta.reopened) && meta.reopened.length > 0;
  const auditReviewText = reopened && fs.existsSync(path.join(dir, 'audit-review.md')) ? fs.readFileSync(path.join(dir, 'audit-review.md'), 'utf8') : null;
  const exceptionsText = fs.existsSync(path.join(dir, 'exceptions.md')) ? fs.readFileSync(path.join(dir, 'exceptions.md'), 'utf8').trim() : '';
  const blockedPath = evidencePath(root, slug, 'blocked.log');
  const blockedAll = fs.existsSync(blockedPath) ? fs.readFileSync(blockedPath, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } }) : [];
  const blocked = blockedAll.filter((b) => b.role === 'build');
  const blockedOthers = blockedAll.length - blocked.length;

  // Evidence only counts for the code it was produced on (see makeStaleness).
  const { staleSince, staleBreak } = makeStaleness(root);
  const staleNotes = []; // must-fix: the outside checks are required evidence
  const staleGaps = [];  // old optional evidence is ignored; it's only worth a note when nothing current replaced it
  if (ref && staleSince(ref.commit)) { staleNotes.push(`The outside checks ran on older code (${String(ref.commit || 'unknown').slice(0, 8)}) and the code has changed since. Run \`ti referees\` again.`); ref = null; }
  const staleBreaks = breaks.filter(staleBreak);
  if (staleBreaks.length && staleBreaks.length === breaks.length) staleGaps.push(`All ${staleBreaks.length} planted-bug result(s) are from older code and don't count. Run the break-its again.`);
  else if (staleBreaks.length) {
    // Rules planted again since then have current results; only the others need a rerun.
    const fresh = new Set(breaks.filter((b) => !staleBreak(b)).map((b) => b.rule));
    const redo = [...new Set(staleBreaks.map((b) => b.rule))].filter((r) => !fresh.has(r));
    if (redo.length) staleGaps.push(`Planted-bug results for ${redo.join(', ')} are from before their tests or code changed, so they don't count. Run those again.`);
  }
  breaks = breaks.filter((b) => !staleBreak(b));
  if (mut && staleSince(mut.commit)) { staleGaps.push('The mutation results are from older code and are ignored. Run `ti mutate` again.'); mut = null; }
  // The cold review only counts for the commit it names on its first line.
  let reviewStale = null;
  if (reviewText) {
    const m = reviewText.match(/Reviewed commit:\s*`?([0-9a-f]{7,40})/i);
    const reviewed = m ? git(root, ['rev-parse', '--verify', '--quiet', `${m[1]}^{commit}`], { allowFail: true }) : null;
    if (!reviewed || staleSince(reviewed)) {
      reviewStale = m ? `The cold review was of older code (${m[1].slice(0, 8)}), and the code has changed since. Run the reviewer again.` : "The cold review doesn't say which commit it reviewed, so it can't vouch for the current code. Run the reviewer again.";
      reviewText = null;
    }
  }

  const rules = loadRules(root, cfg).filter((r) => r.section === slug && !r.retired);
  const suite = ref?.suite || [];
  const map = byRule(suite);
  const high = new Set(cfg.highRiskTags);
  const problems = [];   // something is broken: NOT READY
  const weak = [];       // tests that didn't catch a planted bug
  const untried = [];    // high-risk rules never broken on purpose
  const inconclusive = []; // rules with a break-it that couldn't run (e.g. the planted change broke loading)
  const preTrue = [];    // rules already true before the build, never proven by a break-it
  const gaps = [];       // other things not proven
  gaps.push(...staleGaps);

  // Audit runs: what the locked tests found when first run against the code as it was, and the judge's verdicts.
  const auditRes = readJSON(evidencePath(root, slug, 'audit-results.json'), null);
  const auditFindings = { bugs: [], ruleWrong: [], testWrong: [], unjudged: [], judged: new Set() };
  if (auditRes) {
    const vPath = evidencePath(root, slug, 'verdicts.md');
    const vlines = fs.existsSync(vPath) ? fs.readFileSync(vPath, 'utf8').split('\n') : [];
    for (const id of auditRes.failing) {
      const v = vlines.find((l) => new RegExp(`\\b${id}\\b`).test(l) && /\[(?:bug|rule-wrong|test-wrong)\]/i.test(l));
      if (!v) { auditFindings.unjudged.push(id); continue; }
      const kind = v.match(/\[(bug|rule-wrong|test-wrong)\]/i)[1].toLowerCase();
      ({ bug: auditFindings.bugs, 'rule-wrong': auditFindings.ruleWrong, 'test-wrong': auditFindings.testWrong })[kind].push(v.replace(/^\s*-\s*/, ''));
      if (kind !== 'test-wrong') auditFindings.judged.add(id);
    }
    if (auditFindings.unjudged.length) problems.push(`These rules failed against the existing code and have no judge verdict yet: ${auditFindings.unjudged.join(', ')}.`);
    if (!reopened) for (const t of auditFindings.ruleWrong) gaps.push(`The judge thinks this rule may be wrong. James decides; until then it counts as a bug: ${t}`);
    // A "the test is wrong" verdict only counts once the test was fixed through a logged unfreeze.
    for (const t of auditFindings.testWrong) {
      const id = (t.match(/\bR\d+\b/) || [])[0];
      if (!check.exceptions.some((e) => e.includes(id))) problems.push(`The judge says the test for ${id} is wrong, but it was never fixed through \`ti unfreeze\` (with ${id} in the reason) and a refreeze. Until it is, ${id} counts as failing.`);
    }
  }

  const rows = rules.map((r) => {
    const ts = map[r.id] || [];
    const failing = ts.filter((t) => t.status === 'failed').length;
    const passing = ts.filter((t) => t.status === 'passed').length;
    const skippedN = ts.filter((t) => t.status === 'skipped').length;
    const allB = breaks.filter((x) => x.rule === r.id);
    const b = allB.filter((x) => x.verdict !== 'inconclusive'); // an inconclusive break-it proves nothing
    if (allB.length > b.length) inconclusive.push(r.id);
    const bCaught = b.filter((x) => x.verdict === 'caught').length;
    const bMissed = b.filter((x) => x.verdict === 'missed' || x.verdict === 'caught-elsewhere').length;
    const isHigh = r.tags.some((t) => high.has(t));
    const status = !ref ? 'not run' : ts.length === 0 ? 'no tests ran' : failing ? `${failing}/${ts.length} failing` : skippedN ? `${passing} passing, ${skippedN} skipped` : `${passing} passing`;
    const breakCol = b.length ? `${bCaught}/${b.length} caught` : allB.length ? 'inconclusive' : isHigh && meta.risk === 'high' ? 'not tried' : '-';
    const auditBug = !reopened && auditFindings.judged.has(r.id);
    if (ref && (passing === 0 || failing) && !auditBug) problems.push(`${r.id} isn't passing: ${r.text}`);
    else if (ref && skippedN) problems.push(`${r.id}: ${skippedN} frozen test(s) were skipped. Frozen tests must run, and CI rejects skipped ones.`);
    if (b.some((x) => x.verdict === 'rigged')) problems.push(`${r.id}: the test runner reported a must-fail canary as passing during break-its. Test results can't be trusted.`);
    if (bMissed) weak.push(`${r.id}: ${bMissed} planted bug(s) got past its tests (${b.filter((x) => x.verdict !== 'caught').map((x) => x.note || 'unnamed').slice(0, 2).join('; ')}).`);
    if (!b.length && isHigh && meta.risk === 'high' && !auditBug) untried.push(r.id);
    if (pre?.alreadyPassing?.includes(r.id) && !bCaught) preTrue.push(r.id);
    return `| ${r.id} | ${r.text.replace(/\|/g, '\\|')} | ${r.tags.join(', ') || '-'} | ${status} | ${breakCol} |`;
  });

  for (const n of staleNotes) problems.push(`Stale evidence: ${n}`);
  if (!check.pass) for (const f of check.fails) problems.push(`Integrity: ${f}`);
  if (!ref) gaps.push('Outside checks (typecheck, lint, full suite, canaries) were not run. Run `ti referees`.');
  else {
    // In an audit, the frozen tests for rules judged a bug (or a rule James must decide) are meant to fail: they're
    // the findings. Only failures beyond those are a problem.
    const isFinding = (n) => { const ids = ruleRefs(n); return ids.length > 0 && ids.every((id) => auditFindings.judged.has(id)); };
    for (const r of ref.results.filter((x) => !x.pass)) {
      const names = Array.isArray(r.failedNames) ? r.failedNames : null;
      if (auditRes && !reopened && names && names.length && names.every(isFinding)) gaps.push(`${r.name}: its ${names.length} failing test(s) are the audit's findings (${[...new Set(names.flatMap(ruleRefs))].join(', ')}), and keep failing until the code is fixed.`);
      else problems.push(`${r.name} failed: ${String(r.tail).slice(0, 200)}`);
    }
    const preF = ref.results.find((x) => x.preexisting);
    if (preF) gaps.push(`${preF.preexisting} test(s) elsewhere in the repo were already failing before this run. Not caused by this change.`);
  }
  const blocking = reviewText ? reviewText.split('\n').filter((l) => /\[blocking\]/i.test(l)) : [];
  // In an audit, a bug the reviewers find in the code beyond the failing rules is a finding, written as [bug].
  const tagged = (text, tag) => (text ? text.split('\n').filter((l) => new RegExp(`^\\s*-\\s*\\[${tag}\\]`, 'i').test(l)).map((l) => l.replace(new RegExp(`^\\s*-\\s*\\[${tag}\\]\\s*`, 'i'), '')) : []);
  const reviewBugs = tagged(reopened ? auditReviewText : reviewText, 'bug');
  // After a reopen the fresh review is of the fixes: a bug it finds is a problem with them, and it confirms each fix.
  const fixBugs = reopened ? tagged(reviewText, 'bug') : [];
  const confirmedFixes = reopened ? tagged(reviewText, 'fixed') : [];
  for (const b of fixBugs) problems.push(`Reviewer: ${b}`);
  if (reopened && reviewText && reviewBugs.length > confirmedFixes.length) gaps.push(`The audit's reviewers found ${reviewBugs.length} bug(s) the tests didn't, and the review of the fixes confirms ${confirmedFixes.length} fixed. Check the rest.`);
  const reviewNotes = reviewText ? reviewText.split('\n').filter((l) => /^\s*-\s*\[note\]/i.test(l)) : [];
  if (reviewStale) gaps.push(reviewStale);
  else if (!reviewText && meta.risk === 'high') gaps.push('No cold review was written.');
  for (const b of blocking) problems.push(`Reviewer: ${b.replace(/^\s*-\s*\[blocking\]\s*/i, '')}`);
  if (inconclusive.length) gaps.push(`Some planted bugs stopped the code loading, so they prove nothing about the tests. Try a subtler break on: ${[...new Set(inconclusive)].join(', ')}.`);
  if (untried.length) gaps.push(`High-risk rules never broken on purpose, so it's unproven their tests bite: ${untried.join(', ')}.`);
  if (meta.audit || state.audit) {
    // In an audit every passing rule was "true before the build"; only say so once, for rules not already listed above.
    const weakIds = new Set(weak.map((w) => w.split(':')[0]));
    const rest = preTrue.filter((id) => !untried.includes(id) && !weakIds.has(id));
    if (rest.length) gaps.push(`Rules the existing code passes whose tests were never broken on purpose, so it's unproven they'd catch a bug: ${rest.join(', ')}.`);
  } else if (preTrue.length) gaps.push(`Rules that were already true before the build (usually existing behaviour), whose tests were never proven to bite: ${preTrue.join(', ')}.`);
  const toolUpdates = check.exceptions.filter((e) => /updated the test-integrity tool/.test(e)).map((e) => (e.match(/^Commit (\S+)/) || [])[1]);
  if (toolUpdates.length) gaps.push(`The test-integrity tool itself was updated during the run (${toolUpdates.length} commit(s): ${toolUpdates.join(', ')}; tool files only). Check those were deliberate updates.`);
  for (const e of check.exceptions.filter((x) => !/updated the test-integrity tool/.test(x))) gaps.push(`Tests were changed after the freeze (logged): ${e.replace(/^Commit \S+ changed frozen tests or rules\. Logged reason: /, '')}`);
  if (blocked.length) gaps.push(`The hook blocked the builder ${blocked.length} time(s) from changing locked files. Check whether it was trying to work around the tests: ${blocked.slice(0, 3).map((b) => String(b.target).slice(0, 60)).join('; ')}`);
  if (mut && mut.survived + (mut.noCoverage || 0) > 0) gaps.push(`${mut.survived + (mut.noCoverage || 0)} automatic code mutation(s) got past the tests: ${mut.survived} survived and ${mut.noCoverage || 0} weren't covered by any test (score ${mut.score}%).`);

  // A reopened audit is a build that fixes the findings, so it gets a build's verdict.
  const verdict = auditRes && !reopened
    ? (problems.length ? 'AUDIT NOT COMPLETE' : weak.length || gaps.length ? 'AUDIT COMPLETE, WITH GAPS' : 'AUDIT COMPLETE')
    : problems.length ? 'NOT READY' : weak.length || gaps.length ? 'READY, WITH GAPS' : 'READY';
  // Where each rule the audit found broken stands now.
  const nowFixed = (line) => { const id = (line.match(/\bR\d+\b/) || [])[0]; const ts = (id && map[id]) || []; return ref && ts.length > 0 && !ts.some((t) => t.status !== 'passed'); };
  const auditBroken = auditRes ? [...auditFindings.bugs, ...auditFindings.ruleWrong] : [];
  const passingRules = rules.filter((r) => (map[r.id] || []).length && !(map[r.id] || []).some((t) => t.status === 'failed')).length;
  const caughtAll = breaks.filter((x) => x.verdict === 'caught').length;
  const summary = [
    auditRes ? `Audit: ${auditRes.failing.length} of ${auditRes.perRule.length} rules failed against the existing code (${auditFindings.bugs.length} judged a bug)${reviewBugs.length ? `, and the reviewers found ${reviewBugs.length} more bug(s)` : ''}.` : '',
    reopened && auditBroken.length ? `Reopened to fix them: ${auditBroken.filter(nowFixed).length} of the ${auditBroken.length} failing rule(s) now pass${!reviewBugs.length ? '' : reviewText ? `, and the review of the fixes confirms ${confirmedFixes.length} of the reviewers' ${reviewBugs.length} fixed` : `, and the reviewers' ${reviewBugs.length} wait on a review of the fixes`}.` : '',
    ref ? `${passingRules} of ${rules.length} rules pass.` : 'Tests not run yet.',
    breaks.length ? `${caughtAll} of ${breaks.length} planted bugs were caught.` : 'No bugs were planted.',
    reviewText ? (blocking.length ? `The reviewer found ${blocking.length} blocking problem(s).` : 'The reviewer found no blocking problems.') : '',
    weak.length ? `${weak.length} rule(s) have tests too weak to catch some future bugs.` : '',
  ].filter(Boolean).join(' ');
  const lines = [];
  lines.push(`# Test integrity report: ${slug}`);
  lines.push('');
  lines.push(`**Verdict: ${verdict}**  ·  risk ${meta.risk}  ·  ${now().slice(0, 16).replace('T', ' ')} UTC`);
  lines.push('');
  lines.push(summary);
  lines.push('');
  if (problems.length) { lines.push('## Must fix'); problems.forEach((p) => lines.push(`- ${p}`)); lines.push(''); }
  if (auditRes) {
    lines.push('## Audit: the existing code against the locked tests');
    lines.push(`The tests were written without seeing the code and locked before they ran. On their first run against the code as it was (${String(auditRes.commit).slice(0, 8)}), ${auditRes.passing.length} of ${auditRes.perRule.length} rules passed.`);
    if (reopened) lines.push(`It was reopened on ${String(meta.reopened[meta.reopened.length - 1]).slice(0, 10)} to fix what it found. The findings below are as first recorded, each with where it stands now.`);
    const sect = (title, xs) => { if (xs.length) { lines.push('', `**${title}**`); xs.forEach((x) => lines.push(`- ${x}`)); } };
    const standing = (x) => (!reopened ? x : `${x} **Now: ${!ref ? 'not checked yet (run `ti referees`)' : nowFixed(x) ? 'fixed, its tests pass' : 'still failing'}.**`);
    sect('Bugs found', auditFindings.bugs.map(standing));
    sect("More bugs the reviewers found (the rule's tests pass, but the code is wrong for a case they don't try)", reviewBugs);
    if (reopened) sect('Fixes the review of the fixes confirmed', confirmedFixes);
    sect(reopened ? 'Rules the judge thought may be wrong (James decided; a changed rule is logged under Integrity)' : 'Rules the judge thinks may be wrong (James decides; until then they count as bugs)', auditFindings.ruleWrong.map(standing));
    sect('Tests the judge found wrong (fixed through a logged unfreeze)', auditFindings.testWrong);
    sect('Failing, not judged yet', auditFindings.unjudged);
    lines.push('');
  }
  if (reviewNotes.length) { lines.push('## Reviewer notes for James'); reviewNotes.forEach((n) => lines.push(n.replace(/^\s*-\s*\[note\]\s*/i, '- '))); lines.push(''); }
  if (weak.length) { lines.push('## Tests too weak to catch some bugs'); lines.push('The code handles these today, but a future change could break them without a test failing.'); weak.forEach((w) => lines.push(`- ${w}`)); lines.push(''); }
  if (gaps.length) { lines.push('## Not proven'); gaps.forEach((g) => lines.push(`- ${g}`)); lines.push(''); }
  lines.push('## Rules');
  lines.push('');
  lines.push('| Rule | What must be true | Tags | Tests now | Broke it on purpose |');
  lines.push('|---|---|---|---|---|');
  lines.push(...rows);
  lines.push('');
  const qs = (() => {
    const p = path.join(root, cfg.rulesFile);
    if (!fs.existsSync(p)) return [];
    const text = fs.readFileSync(p, 'utf8');
    const start = text.indexOf(`## ${slug}`);
    if (start < 0) return [];
    const rest = text.slice(start + 3);
    const end = rest.search(/\n##\s+(?!#)/);
    const sect = end < 0 ? rest : rest.slice(0, end);
    const qi = sect.search(/###\s+Questions/i);
    if (qi < 0) return [];
    return sect.slice(qi).split('\n').slice(1).filter((l) => /^\s*-\s+/.test(l) && !/\(none\)/i.test(l));
  })();
  if (qs.length) { lines.push('## Questions the agents answered with a default'); lines.push(...qs.map((q) => q.trim())); lines.push(''); }
  if (breaks.length) {
    lines.push('## Bugs planted on purpose');
    for (const b of breaks) lines.push(`- **${b.verdict.toUpperCase()}** ${b.rule}: ${b.note || 'change in ' + b.file} (\`${b.file}\`)`);
    lines.push('');
  }
  lines.push('## Outside checks');
  if (ref) for (const r of ref.results) lines.push(`- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.name === 'Test suite' ? ': ' + r.tail : ''}`);
  else lines.push('- Not run.');
  if (mut) lines.push(`- Mutation testing: ${mut.score}% caught (${mut.killed} caught, ${mut.survived} survived, ${mut.noCoverage} not covered)`);
  lines.push('');
  lines.push('## Integrity');
  lines.push(check.pass ? '- No test tampering found in git history or test files.' : '- Problems found (listed under Must fix).');
  for (const e of check.exceptions) lines.push(`- Exception: ${e}`);
  if (exceptionsText) lines.push(...exceptionsText.split('\n').map((l) => l.replace(/^- /, '- Unfreeze: ')));
  if (blocked.length || blockedOthers) lines.push(`- The hook blocked the builder ${blocked.length} time(s) and other agents ${blockedOthers} time(s).`);
  lines.push('');
  if (reviewText) { lines.push('## Cold review (full)'); lines.push(reviewText.trim().replace(/^# .*\n/, '')); lines.push(''); }
  lines.push('_Agents wrote the rules, tests and code here; the tool checks they kept to their roles. A determined agent with a shell can still get around a hook, which is why the same checks run in CI on git history._');
  const out = lines.join('\n') + '\n';
  fs.mkdirSync(liveDir(root, slug), { recursive: true });
  fs.writeFileSync(path.join(liveDir(root, slug), 'REPORT.md'), out);
  console.log(out);
  console.log('Saved. `ti finish` commits it with the rest of the evidence.');
}



// Decide how much of the workflow a change needs, from the request text and the files it will touch.
const RISK_WORDS = {
  money: /\b(invoic\w*|pay(ment|ments|s|ing|out)?|stripe|xero|refund\w*|credit note|charg\w+|pric(e|es|ing)|billing|subscription\w*|deposit\w*|gst|tax|quote\w*|balance|discount\w*|checkout|amount\w*)\b|\$\d/i,
  privacy: /\b(client data|personal|privacy|portal|share\w*|access|visible|who can see|export\w*|pii|other client)\b/i,
  security: /\b(auth\w*|log ?in|sign ?in|password\w*|token\w*|permission\w*|role\w*|admin\w*|rls|policy|policies|secret\w*|api key|session\w*|webhook\w*|signature)\b/i,
  data: /\b(delet\w*|remov\w*|archiv\w*|purg\w*|migrat\w*|drop|overwrit\w*|bulk|import\w*|sync\w*|backfill\w*|schema|database|table|column)\b/i,
  clients: /\b(email\w*|sms|reminder\w*|notif\w*|send\w* to (the )?client\w*|cron|schedul\w*|automat\w*)\b/i,
};
const SKIP_WORDS = /\b(copy|wording|text|typo\w*|spelling|styl\w*|css|colou?r\w*|spacing|padding|margin|font\w*|layout|seo|meta (title|description)|alt text|icon\w*|image\w*|readme|docs?|comment\w*)\b/i;
const RISKY_PATH = /(invoice|payment|billing|stripe|xero|checkout|subscription|refund|webhook|auth|login|session|permission|role|rls|portal|token|secret|supabase\/migrations|email|reminder|notification|cron|delete|admin|middleware|proxy\.ts)/i;
const SAFE_PATH = /\.(css|scss|md|mdx|txt|svg|png|jpe?g|webp|ico)$|(^|\/)(public|content|marketing|docs)\//i;

function triage(text, files) {
  const reasons = [];
  for (const [k, re] of Object.entries(RISK_WORDS)) { const m = text.match(re); if (m) reasons.push(`${k}: "${m[0]}"`); }
  const riskyFiles = files.filter((f) => RISKY_PATH.test(f));
  if (riskyFiles.length) reasons.push(`files: ${riskyFiles.slice(0, 4).join(', ')}`);
  const allSafeFiles = files.length > 0 && files.every((f) => SAFE_PATH.test(f));
  const cosmetic = SKIP_WORDS.test(text);
  let risk;
  if (reasons.length && cosmetic && !riskyFiles.length) risk = 'low'; // e.g. "fix a typo on the pricing page"
  else if (reasons.length) risk = 'high';
  else if ((cosmetic && (!files.length || allSafeFiles)) || allSafeFiles) risk = 'skip';
  else risk = 'low';
  const why = risk === 'high' ? reasons : risk === 'skip' ? ['cosmetic or content-only change']
    : reasons.length ? [`cosmetic change in a sensitive area (${reasons.join('; ')}), so the light workflow`] : ['ordinary feature, no money, data, security or client-messaging signals'];
  return { risk, why };
}

// Make the two checks required on the default branch, so a red check blocks the merge. Uses the gh CLI, which
// needs admin rights on the repo. Only results from GitHub Actions count, and existing required checks are kept.
function cmdProtect(args) {
  const root = requireRoot();
  const gh = (a, input) => spawnSync('gh', a, { cwd: root, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
  // REST only (no gh GraphQL), so this also works where GraphQL isn't available.
  const url = git(root, ['remote', 'get-url', 'origin'], { allowFail: true }) || '';
  const repo = typeof args.repo === 'string' ? args.repo : (url.match(/github\.com[:/]+([^/]+\/[^/]+?)(?:\.git)?\/?$/) || [])[1];
  if (!repo) die(`Couldn't tell which GitHub repo this is from the origin remote (${url || 'none'}). Pass --repo owner/name.`);
  const info = gh(['api', `repos/${repo}`, '--jq', '.default_branch']);
  if (info.error || info.status !== 0) die(`Couldn't read ${repo} on GitHub with the gh CLI (is it installed and logged in?).\n${(info.stderr || info.error?.message || '').trim()}`);
  const defaultBranch = info.stdout.trim();
  const branch = typeof args.branch === 'string' ? args.branch : defaultBranch;
  // The checks must already run on that branch's PRs, or every PR would wait forever for them.
  for (const f of Object.keys(WORKFLOW_FILES)) {
    if (gh(['api', `repos/${repo}/contents/${f}?ref=${branch}`, '--jq', '.path']).status !== 0) die(`${f} isn't on ${branch} yet. Merge the install PR first, then run this again.`);
  }
  const ACTIONS_APP_ID = 15368; // GitHub Actions: a status posted by anything else can't satisfy the checks
  // A repository ruleset may already require them (GitHub's newer way to protect branches).
  const rules = gh(['api', `repos/${repo}/rules/branches/${branch}`]);
  if (rules.status === 0) {
    let byRuleset = [];
    try { byRuleset = JSON.parse(rules.stdout).filter((r) => r.type === 'required_status_checks').flatMap((r) => r.parameters?.required_status_checks || []); } catch {}
    const covered = CHECK_NAMES.filter((n) => byRuleset.some((c) => c.context === n && c.integration_id === ACTIONS_APP_ID));
    if (covered.length === CHECK_NAMES.length) { console.log(`${repo}: ${branch} already requires ${CHECK_NAMES.join(' and ')} (from GitHub Actions only, through a ruleset). Nothing to change.`); return; }
  }
  const want = CHECK_NAMES.map((context) => ({ context, app_id: ACTIONS_APP_ID }));
  const cur = gh(['api', `repos/${repo}/branches/${branch}/protection`]);
  let res;
  if (cur.status === 0) {
    const p = JSON.parse(cur.stdout);
    if (!p.required_status_checks) die(`${branch} is protected but has no required checks section, so this can't add them safely. In GitHub: Settings → Branches → ${branch} → tick "Require status checks" and add ${CHECK_NAMES.join(' and ')}.`);
    const have = (p.required_status_checks.checks || []).filter((c) => CHECK_NAMES.includes(c.context) && c.app_id === ACTIONS_APP_ID).map((c) => c.context);
    if (CHECK_NAMES.every((n) => have.includes(n))) { console.log(`${repo}: ${branch} already requires ${CHECK_NAMES.join(' and ')} (from GitHub Actions only). Nothing to change.`); return; }
    const keep = (p.required_status_checks.checks || []).filter((c) => !CHECK_NAMES.includes(c.context)).map((c) => ({ context: c.context, ...(c.app_id ? { app_id: c.app_id } : {}) }));
    res = gh(['api', '-X', 'PATCH', `repos/${repo}/branches/${branch}/protection/required_status_checks`, '--input', '-'], JSON.stringify({ strict: p.required_status_checks.strict, checks: [...keep, ...want] }));
  } else if (/not protected/i.test(cur.stdout + cur.stderr)) {
    res = gh(['api', '-X', 'PUT', `repos/${repo}/branches/${branch}/protection`, '--input', '-'], JSON.stringify({ required_status_checks: { strict: true, checks: want }, enforce_admins: false, required_pull_request_reviews: null, restrictions: null }));
  } else res = cur;
  if (res.status !== 0) {
    const out = res.stdout + res.stderr;
    // Cloud sessions reach GitHub through a proxy that refuses changes to repo settings.
    if (/not permitted through this proxy/i.test(out)) die(`This session can't change GitHub settings (its GitHub connection is read-only for settings). Do it in the browser instead: GitHub → ${repo} → Settings → Branches → ${branch} → "Require status checks to pass" → add ${CHECK_NAMES.join(' and ')} with GitHub Actions as the source → Save.`);
    die(`GitHub refused to change ${branch}'s settings${/403|admin|Resource not accessible/i.test(out) ? ' (this login needs admin rights on the repo)' : ''}.\n${out.trim().slice(0, 400)}`);
  }
  const after = JSON.parse(gh(['api', `repos/${repo}/branches/${branch}/protection/required_status_checks`]).stdout || '{}');
  const now = (after.checks || []).filter((c) => CHECK_NAMES.includes(c.context) && c.app_id === ACTIONS_APP_ID).map((c) => c.context);
  if (now.length !== CHECK_NAMES.length) die(`Asked GitHub to require ${CHECK_NAMES.join(' and ')}, but ${branch} now requires: ${(after.checks || []).map((c) => c.context).join(', ') || 'nothing'}.`);
  console.log(`${repo}: ${branch} now requires ${CHECK_NAMES.join(' and ')} (from GitHub Actions only). A red check blocks the merge.`);
}

function cmdTriage(args) {
  let text = typeof args['brief-text'] === 'string' ? args['brief-text'] : '';
  if (typeof args.brief === 'string') text += '\n' + fs.readFileSync(path.resolve(args.brief), 'utf8');
  text += ' ' + args._.slice(1).join(' ');
  const files = typeof args.files === 'string' ? args.files.split(',').map((f) => f.trim()).filter(Boolean) : [];
  const t = triage(text, files);
  if (args.json) { console.log(JSON.stringify(t)); return; }
  console.log(`${t.risk.toUpperCase()}: ${t.why.join('; ')}`);
  console.log({ high: 'Run the full workflow (rules + gaps + tests + build + review).', low: 'Run the light workflow (rules + tests + build + check + report).', skip: 'Skip test-integrity; normal checks are enough.' }[t.risk]);
}

// CI / final verification: run every frozen test of the runs on this branch, with canaries, on this checkout
// (in CI that's a fresh clone + npm ci). Fails if any frozen test fails or a canary passes.
function cmdVerify(args) {
  const root = requireRoot();
  const cfg = loadConfig(root);
  const state = loadState(root);
  const base = resolveBase(root, cfg, args, state);
  const runsRoot = path.join(root, '.test-integrity', 'runs');
  let slugs = fs.existsSync(runsRoot) ? fs.readdirSync(runsRoot).filter((d) => fs.existsSync(path.join(runsRoot, d, 'meta.json'))) : [];
  if (base && !args.all) {
    const touched = new Set((git(root, ['diff', '--name-only', base, 'HEAD']) || '').split('\n').filter((f) => f.startsWith('.test-integrity/runs/')).map((f) => f.split('/')[2]));
    slugs = slugs.filter((sl) => touched.has(sl) || sl === state.feature);
  }
  if (!slugs.length) { console.log('No test-integrity runs on this branch. Nothing to verify.'); return; }
  const rules = loadRules(root, cfg).filter((r) => slugs.includes(r.section) && !r.retired).map((r) => r.id);
  const files = testFilesForRules(root, cfg, rules);
  if (!files.length) die(`no test files found for runs ${slugs.join(', ')}`);
  const where = args['in-place'] || process.env.CI ? root : cleanCopy(root, cfg);
  const unlockCopy = holdCopy(root, where);
  process.on('exit', unlockCopy);
  if (where === root) for (const c of cfg.prepare || []) { // a fresh CI checkout needs the same preparation
    const r2 = runShell(root, c, { timeoutMs: 20 * 60 * 1000 });
    if (r2.code !== 0) die(`prepare step failed: ${c}\n${r2.out.slice(-1500)}`);
  }
  const canaries = plantCanaries(where, cfg, files, rules);
  const res = runResults(root, cfg, files, where, { canaries });
  if (res.crashed) die(`the test run produced no results:\n${res.tail}`);
  const failed = res.tests.filter((t) => t.status === 'failed');
  const skipped = res.tests.filter((t) => t.status === 'skipped');
  const byR = byRule(res.tests);
  const unproven = rules.filter((id) => !(byR[id] || []).some((t) => t.status === 'passed'));
  console.log(`Runs: ${slugs.join(', ')}. ${res.tests.length} frozen tests in ${files.length} file(s), ${failed.length} failed, ${skipped.length} skipped. Canaries: ${canaries.length}.`);
  let bad = false;
  if (res.canary) { console.log(`FAIL  ${res.canary}`); bad = true; }
  for (const t of failed.slice(0, 20)) console.log(`FAIL  ${t.name}`);
  if (skipped.length) { console.log(`FAIL  ${skipped.length} frozen test(s) were skipped`); bad = true; }
  if (unproven.length) { console.log(`FAIL  rules with no passing test: ${unproven.slice(0, 20).join(', ')}`); bad = true; }
  if (failed.length) bad = true;
  if (!bad) { const p = runnerExitProblem(root, cfg, files, where); if (p) { console.log(`FAIL  ${p}`); bad = true; } }
  if (bad) process.exitCode = 1; else console.log('All frozen tests pass and the runner is honest.');
}

function cmdFinish() {
  const root = requireRoot();
  const state = loadState(root);
  if (!state.feature) die('no active run');
  const dir = path.relative(root, runDir(root, state.feature));
  const live = liveDir(root, state.feature);
  if (fs.existsSync(live)) for (const f of fs.readdirSync(live)) fs.copyFileSync(path.join(live, f), path.join(root, dir, f));
  commitPaths(root, [dir], `ti(${state.feature}): evidence and report`);
  saveState(root, { phase: 'open', last: state.feature });
  git(root, ['update-ref', '-d', FROZEN_REF], { allowFail: true });
  console.log(`Finished "${state.feature}". Evidence committed in ${dir}.`);
}

function cmdStatus() {
  const root = requireRoot();
  const s = loadState(root);
  console.log(JSON.stringify(s, null, 2));
}

// ---------- hook ----------


// ---- path helpers for the hook ----
function kindOfRel(cfg, r) {
  const f = fold(r);
  if (f.startsWith('.test-integrity/runs/')) return 'runs';
  if (f.startsWith('.test-integrity/tmp/')) return 'tmp';
  if (f === 'node_modules' || f.startsWith('node_modules/') || f.includes('/node_modules/')) return 'deps';
  if (f === '.git' || f.startsWith('.git/')) return 'protected';
  return classify(cfg, r);
}

function realish(abs) {
  // realpath of the path, or of its nearest existing parent plus the rest.
  let cur = abs; const tail = [];
  for (let i = 0; i < 64; i++) {
    try { return path.join(fs.realpathSync(cur), ...tail.reverse()); } catch {}
    const up = path.dirname(cur);
    if (up === cur) return abs;
    tail.push(path.basename(cur)); cur = up;
  }
  return abs;
}

// [relative path as written, relative path it really points to]; null = outside the repo.
const GIT_DIRS = new Map(); // checkout -> its absolute .git dirs (worktrees share one common dir outside the worktree)
function gitDirs(root) {
  if (GIT_DIRS.has(root)) return GIT_DIRS.get(root);
  const out = [path.join(root, '.git')];
  for (const flag of ['--git-dir', '--git-common-dir']) {
    const d = git(root, ['rev-parse', flag], { allowFail: true });
    if (d) { const abs = path.resolve(root, d); out.push(abs); try { out.push(fs.realpathSync(abs)); } catch {} }
  }
  GIT_DIRS.set(root, [...new Set(out)]);
  return GIT_DIRS.get(root);
}

// ----- audit blindness (hook) -----
// In an audit the rules and test writers decide what "right" means, so they must not see the code being audited.
// They get its interface sheet instead and try their tests against stubs (ti audit-try).
const AUDIT_HELP = 'In an audit you work from the brief, the docs and the interface sheet (.test-integrity/tmp/interface/), not the code itself. To try tests, run `node .test-integrity/ti.mjs audit-try <files>`.';
// Build output, coverage reports and caches hold compiled copies of the audited code.
const BUILD_OUTPUT_RE = /(?:^|\/)(?:\.next|\.vercel|\.turbo|\.output|coverage|dist|build|out|storybook-static|\.svelte-kit|\.nuxt)(?:\/|$)|(?:^|\/)node_modules\/\.(?:vite|cache|vitest)(?:\/|$)/;

function auditPathTouch(root, base, p0, audit, { recursive = false } = {}) {
  let p = String(p0).replace(/^~(?=\/|$)/, process.env.HOME || '~');
  // A pattern (* ? [ {) could match the audited files: judge it by the folder it starts from.
  const g = p.search(/[*?[{]/);
  if (g >= 0) {
    const head = p.slice(0, g);
    const dirPart = head.includes('/') ? head.slice(0, head.lastIndexOf('/')) || '/' : '.';
    const pattern = p.slice(dirPart === '.' && !head.includes('/') ? 0 : dirPart.length + 1);
    // A pattern for names in one folder (no "/" or "**" after the folder) only reaches that folder's own files.
    if (!recursive && !/[/{]|\*\*/.test(pattern)) {
      const dirRel = resolveBoth(root, base, dirPart)[0];
      const lowP = (x) => String(x).normalize('NFC').toLowerCase();
      const m = makeMatcher([lowP(pattern)]);
      const inDir = [...audit.code, ...audit.tests].filter((f) => dirRel !== null && lowP(path.posix.dirname(f)) === lowP(dirRel === '' ? '.' : dirRel));
      if (inDir.some((f) => m(lowP(path.posix.basename(f))))) return `${p0} matches the code being audited`;
      const why = auditPathTouch(root, base, dirPart, audit);
      if (why) return why;
      // Copies elsewhere (another checkout's folder with the same name) are judged by the folder.
      if (dirRel === null && [...audit.code, ...audit.tests].some((f) => toPosix(path.resolve(base, dirPart)).toLowerCase().endsWith('/' + path.posix.dirname(f).toLowerCase()))) return `${p0} could match a copy of the code being audited`;
      return null;
    }
    p = dirPart; recursive = true;
  }
  // Compare without case or Unicode form: on a Mac, lib/Reminders/x.ts opens lib/reminders/x.ts.
  const low = (x) => String(x).normalize('NFC').toLowerCase();
  const all = [...audit.code, ...audit.tests].map(low);
  const sealedSet = new Set(all);
  const isSealed = (r) => !!r && sealedSet.has(low(r));
  const abs = path.resolve(base, p);
  const absP = low(toPosix(abs));
  const realP = low(toPosix(realish(abs)));
  // A copy of an audited file anywhere (other checkouts, the clean copies in /tmp) counts as the file.
  if (all.some((f) => [absP, realP].some((x) => x === f || x.endsWith('/' + f)))) return `${p0} is (a copy of) the code being audited`;
  // The tool's copies and the reviewers' scratch work (copies, probes, planted bugs) live in ti-* temp folders.
  const tmpTi = low(toPosix(path.join(realish(os.tmpdir()), 'ti-')));
  if ([absP, realP].some((x) => x.startsWith(tmpTi))) return `${p0} is the tool's or a reviewer's working folder, which holds copies of the code`;
  // Caches and build output hold compiled copies of the code. Third-party packages in node_modules are fine.
  for (const x of [absP, realP]) {
    if (/(?:^|\/)node_modules\/\.(?:vite|cache|vitest)(?:\/|$)/.test(x)) return `${p0} is a build cache, which holds compiled copies of the audited code`;
    if (!x.includes('/node_modules/') && BUILD_OUTPUT_RE.test(x + '/')) return `${p0} holds build output, which contains compiled copies of the audited code`;
  }
  const rels = resolveBoth(root, base, p).map((r) => (r === null ? null : low(r)));
  let isDirectory = false; try { isDirectory = fs.statSync(abs).isDirectory(); } catch {}
  for (const r of rels) {
    if (r === null) {
      if (recursive && isDirectory) return `searching ${p0} (outside the repo) could reach copies of the audited code`;
      continue;
    }
    if (isSealed(r)) return `${p0} is the code being audited`;
    // Run evidence (this run's too, once the judge has written it) holds verdicts, planted bugs and mutants: pieces
    // of the real code. Only the briefs are for everyone.
    if (/^\.test-integrity\/runs\/[^/]+\/./.test(r) && !/^\.test-integrity\/runs\/[^/]+\/brief\.md$/.test(r)) return `${p0} is run evidence, which can include pieces of the code`;
    if (/^\.git(?:\/|$)/.test(r)) return `${p0} is inside git's own folder, which holds every version of the code and the run's records`;
    if (isDirectory && recursive && (all.some((f) => r === '' || r === '.' || f.startsWith(r.replace(/\/+$/, '') + '/')) || r === '' || r === '.' || r === '.git' || r === '.test-integrity' || r === '.test-integrity/runs')) return `${p0} contains the code being audited`;
  }
  if (isDirectory && recursive && [...audit.code, ...audit.tests].some((f) => fs.existsSync(path.join(abs, f)))) return `${p0} contains a copy of the code being audited`;
  return null;
}

function auditBlindVerdict(payload, root, cwd, audit, role) {
  const tool = payload.tool_name;
  const input = payload.tool_input || {};
  // Rules say what the code should do, so they come from the brief and docs, not from the code's shape.
  // The interface sheet (names and types) is for the test writer only.
  if (role === 'rules' && (tool === 'Read' || tool === 'Grep' || tool === 'NotebookRead')) {
    const p = input.file_path || input.notebook_path || input.path || cwd;
    const r0 = resolveBoth(root, cwd, String(p).replace(/[*?[{].*$/, '') || '.')[0];
    const r = r0 === null ? null : r0.normalize('NFC').toLowerCase();
    const recursive = tool === 'Grep';
    if (r !== null && (r.startsWith('.test-integrity/tmp/interface') || (recursive && ['.test-integrity', '.test-integrity/tmp'].includes(r.replace(/\/$/, ''))))) return 'the rules come from what the code should do (the brief, docs and James), not from its shape. The interface sheet is for the test writer.';
  }
  if (tool === 'Read' || tool === 'NotebookRead') {
    const p = input.file_path || input.notebook_path;
    const why = p && auditPathTouch(root, cwd, p, audit);
    return why ? `you can't read that: ${why}.` : null;
  }
  if (tool === 'Grep') {
    const p = input.path || cwd;
    const why = auditPathTouch(root, cwd, p, audit, { recursive: true });
    if (!why) return null;
    // A glob that leaves every audited file out is fine, in a folder inside the repo.
    const glob = typeof input.glob === 'string' ? input.glob : '';
    const r = resolveBoth(root, cwd, p)[0];
    // Only a plain include pattern counts: "!x" excludes (so it includes everything else), and braces or commas
    // could list more than one pattern.
    if (glob && !/[!{},\\]/.test(glob) && r !== null && !/[*?[{]/.test(p) && !/^\.git(?:\/|$)|^\.test-integrity\/runs(?:\/|$)/.test(r) && !BUILD_OUTPUT_RE.test(r + '/') && !(r === '' || r === '.')) {
      const low = (x) => x.normalize('NFC').toLowerCase();
      const m = makeMatcher([low(glob), `**/${low(glob)}`]);
      const d = low(r.replace(/\/$/, ''));
      const under = [...audit.code, ...audit.tests].map(low).filter((f) => f.startsWith(d + '/'));
      if (under.length && !under.some((f) => m(f.slice(d.length + 1)) || m(f) || m(f.split('/').pop()))) return null;
    }
    return `searching there would show the audited code: ${why}. Search a folder without it, or give a glob that leaves it out.`;
  }
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool) && role === 'tests') {
    const p = input.file_path || input.notebook_path || input.path || '';
    const rel = resolveBoth(root, cwd, p);
    // In an audit the test writer only writes test files: no configs, setup files, helpers or scratch files.
    if (rel.some((r) => r === null || !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(r) || /^(?:\.test-integrity|\.claude|\.github|node_modules)\//.test(r))) return `in an audit the test writer can only write test files (*.test.* or *.spec.*) inside the repo, not ${p}.`;
    const text = [input.content, input.new_string, input.new_source, ...(input.edits || []).map((e) => e.new_string)].filter((x) => typeof x === 'string').join('\n');
    const probs = text ? auditTestProblems(text, audit, rel[0]) : [];
    return probs.length ? `in an audit a test can't do that: ${probs[0]}` : null;
  }
  if (tool === 'Bash') return auditBashVerdict(String(input.command || ''), root, cwd, audit, role);
  return null;
}

// Would the shell run a substitution here? Reads quotes the way the shell does: nothing runs inside single
// quotes, a backslash escapes the next character outside them, and backticks or $( run inside double quotes.
function liveSubstitution(cmd) {
  let q = null;
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q === "'") { if (c === "'") q = null; continue; }
    if (c === '\\') { i++; continue; }
    if (q === '"') { if (c === '"') { q = null; continue; } }
    else if (c === "'" || c === '"') { q = c; continue; }
    if (c === '`' || ((c === '$' || c === '<' || c === '>') && cmd[i + 1] === '(')) return true;
  }
  return false;
}

// Blind roles get a few shell commands: listing names, git history without code, and the tool itself.
// Reading files goes through the Read and Grep tools, which check what they would show.
function auditBashVerdict(cmd, root, cwd, audit, role = 'tests') {
  if (liveSubstitution(cmd)) return 'command substitution can read anything. Use plain commands.';
  const unquoted = cmd.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, '');
  if (/\\/.test(unquoted)) return 'backslashes outside quotes can hide a path. Use plain commands.';
  if (/\$/.test(unquoted) || /"[^"]*\$/.test(cmd)) return 'variables can point anywhere. Spell paths out.';
  if (/(?:^|[^<])<(?!<)/.test(unquoted)) return 'reading files with < goes around the Read tool. Use Read.';
  if (/>/.test(unquoted.replace(/\d?>&\d|&?\d?>\s*\/dev\/null/g, ''))) return 'writing files from the shell isn\'t available in an audit. Use the Write tool for test files.';
  let here = cwd; let prev = cwd; const stack = [];
  const tool = path.join(root, '.test-integrity', 'ti.mjs');
  for (const seg of splitSegments(cmd)) {
    const toks = shellTokens(seg);
    if (toks.some((t) => /^\w+=/.test(t) && toks.indexOf(t) === 0)) return 'setting environment variables isn\'t available in an audit.';
    const [prog0, ...rest] = toks;
    const prog = prog0 || '';
    if (!prog) continue;
    const operands = rest.filter((t) => !t.startsWith('-'));
    const touch = (t, recursive = false) => auditPathTouch(root, here, t, audit, { recursive });
    if (prog === 'cd' || prog === 'pushd') {
      if (rest.length !== 1) return `${prog} needs exactly one folder in an audit.`;
      const to = rest[0] === '-' ? prev : path.resolve(here, rest[0].replace(/^~(?=\/|$)/, process.env.HOME || '~'));
      if (prog === 'pushd') stack.push(here);
      prev = here; here = to; continue;
    }
    if (prog === 'popd') { if (rest.length) return 'popd takes no arguments in an audit.'; prev = here; here = stack.pop() ?? here; continue; }
    if (['ls', 'pwd', 'echo', 'printf', 'true', 'false', 'mkdir', 'which', 'date'].includes(prog)) continue;
    // Reading ordinary files is fine; each file named is checked like a Read. No recursion, no pattern files.
    if (['head', 'tail', 'wc', 'sort', 'uniq', 'cat', 'grep', 'nl'].includes(prog)) {
      if (prog === 'grep' && rest.some((t) => /^-[a-zA-Z]*[rRf]|^--(?:recursive|dereference-recursive|file|include|exclude|directories)\b|^-d$/.test(t))) return 'grep -r or -f reads more than the files named. Use the Grep tool, which checks what it would show.';
      const files = prog === 'grep' ? (rest.some((t) => /^-[a-zA-Z]*e$|^--regexp=/.test(t)) ? operands : operands.slice(1)) : operands.filter((t) => !/^[+-]?\d+$/.test(t));
      for (const t of [...files, ...rest.filter((x) => /^--[\w-]+=./.test(x)).map((x) => x.replace(/^--[\w-]+=/, ''))]) {
        if (t === '-') continue;
        const why = touch(t);
        if (why) return `${prog} would show the audited code: ${why}.`;
      }
      continue;
    }
    // sed only to print a range of lines (`sed -n '10,40p' file`); anything else can run or write things.
    if (prog === 'sed') {
      if (!(rest[0] === '-n' && /^(?:(?:\d+|\$)(?:,(?:\d+|\$))?p;?)+$/.test(rest[1] || '') && rest.length > 2)) return "in an audit sed can only print lines (sed -n '10,40p' file). Or use Read with an offset.";
      for (const t of rest.slice(2)) { const why = touch(t); if (why) return `sed would show the audited code: ${why}.`; }
      continue;
    }
    if (prog === 'find') {
      if (rest.some((t) => /^-(?:exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/.test(t))) return 'find can only list names in an audit (no -exec, -delete or writing to files).';
      continue;
    }
    if (prog === 'git') {
      let k = 0;
      while (k < rest.length && rest[k].startsWith('-')) {
        if (rest[k] === '-C') { k += 2; continue; }
        if (/^(?:--no-pager|--no-optional-locks)$/.test(rest[k])) { k++; continue; }
        return `git ${rest[k]} isn't available in an audit.`;
      }
      const sub = rest[k]; const args2 = rest.slice(k + 1);
      if (sub === 'status') continue;
      // Names only: no object ids, which would let someone confirm a guess of a file's contents.
      if (sub === 'ls-files' && !args2.some((t) => /^-(?:[a-z]*s|-stage|-debug|-eol)/.test(t))) continue;
      if (sub === 'rev-parse' && !args2.some((t) => t.includes(':'))) continue;
      if (sub === 'branch' && args2.every((t) => /^(?:-a|-l|--list|--show-current|-v|-vv|-r)$/.test(t))) continue;
      if (sub === 'remote' && args2.every((t) => t === '-v')) continue;
      if (sub === 'log') {
        const ok = /^(?:--oneline|-n|-\d+|--max-count=\d+|--(?:format|pretty|since|until|after|before|author|grep|date)=.*|--stat|--shortstat|--name-only|--name-status|--all|--graph|--decorate|--no-merges|--reverse|--abbrev-commit|--no-color|--color=never|--)$/;
        const bad = args2.find((t) => t.startsWith('-') && !ok.test(t));
        if (!bad) continue;
        return `git log ${bad} can show the code itself. Use --oneline, --stat, --name-only or --format.`;
      }
      return `git ${sub || ''} can print the audited code. Only status, log, branch, rev-parse, ls-files and remote are available in an audit.`.replace(/ +/g, ' ');
    }
    if (prog === 'node') {
      // Only the repo's own (locked) copy of the tool, with no node flags that could load other code.
      const script = rest[0] || '';
      if (script.startsWith('-')) return 'node flags aren\'t available in an audit.';
      if (path.resolve(here, script) === tool && (role === 'tests' ? ['interface', 'audit-try', 'status', 'triage', 'help'] : ['status', 'help']).includes(rest[1])) {
        for (const t of rest.slice(2)) { const why = !t.startsWith('-') && touch(t); if (why) return `audit-try can't take that file: ${why}.`; }
        continue;
      }
      return 'in an audit, node can only run the tool: `node .test-integrity/ti.mjs interface|audit-try|status`.';
    }
    if (prog === 'npx') {
      const t0 = rest[0];
      const args2 = rest.slice(1);
      const flagsOk = t0 === 'prettier' ? /^(?:--check|-c|--write|-w|--list-different|-l)$/ : t0 === 'eslint' ? /^(?:--fix|--quiet)$/ : null;
      if (flagsOk && args2.every((t) => (t.startsWith('-') ? flagsOk.test(t) : !touch(t, true)))) continue;
      return `npx ${t0 || ''} isn't available in an audit (it could run or print the audited code). To try your tests, use \`node .test-integrity/ti.mjs audit-try <files>\`.`.replace(/ +/g, ' ');
    }
    return `"${prog}" isn't available to the rules and test writers in an audit: it could show the code being audited. Read files with the Read tool, and try tests with \`node .test-integrity/ti.mjs audit-try\`.`;
  }
  return null;
}

// Git worktrees registered inside this checkout (Claude Code puts its own in .claude/worktrees/), as paths relative to
// it. Each is a checkout with its own rules, so this one treats what's inside them as outside.
const NESTED = new Map();
function nestedWorktrees(root) {
  if (NESTED.has(root)) return NESTED.get(root);
  let realRoot = root; try { realRoot = fs.realpathSync(root); } catch {}
  const out = new Set();
  const trees = (git(root, ['worktree', 'list', '--porcelain'], { allowFail: true }) || '').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9));
  for (const t of trees) {
    let real = t; try { real = fs.realpathSync(t); } catch {}
    for (const [from, to] of [[root, t], [realRoot, real], [root, real], [realRoot, t]]) {
      const rel = toPosix(path.relative(from, to));
      if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) out.add(rel);
    }
  }
  NESTED.set(root, [...out]);
  return NESTED.get(root);
}

function resolveBoth(root, cwd, p) {
  const abs = path.resolve(cwd, p);
  const real0 = realish(abs);
  for (const g of gitDirs(root)) {
    if (abs === g || abs.startsWith(g + path.sep) || real0 === g || real0.startsWith(g + path.sep)) return ['.git/' + toPosix(path.relative(g, real0.startsWith(g) ? real0 : abs))];
  }
  let realRoot = root; try { realRoot = fs.realpathSync(root); } catch {}
  const lit = toPosix(path.relative(root, abs));
  const real = toPosix(path.relative(realRoot, realish(abs)));
  const nested = nestedWorktrees(root);
  const own = (r) => (r.startsWith('..') || nested.some((n) => r === n || r.startsWith(n + '/')) ? null : r);
  const out = [own(lit)];
  const r2 = own(real);
  if (r2 !== out[0]) out.push(r2);
  return out;
}

const FS_WRITE_API = /\b(?:writeFile(?:Sync)?|appendFile(?:Sync)?|rename(?:Sync)?|unlink(?:Sync)?|rmSync|rmdirSync|copyFile(?:Sync)?|cpSync|createWriteStream|truncate(?:Sync)?|symlink(?:Sync)?|linkSync|execSync|execFileSync|spawnSync|Bun\.write|Deno\.writeTextFile)\s*\(|\bfs(?:\.promises)?\.(?:writeFile|appendFile|rename|unlink|rm|cp|copyFile|truncate|symlink|link)\s*\(|\bopen\s*\([^)]*['"](?:w|a|r\+|wb|ab|w\+)['"]|(?:^|\n)\s*(?:sed\s+-\w*i|perl\s+-\w*i)\s/;
// True when code both calls a file-writing API and names a locked path inside a string literal.
// Mentions in comments or ordinary regex/exec calls don't count.
function writesToLockedFiles(text, cfg) {
  if (!FS_WRITE_API.test(text)) return false;
  const frags = [...literalFragments(cfg.protected), cfg.rulesFile, 'RULES.md', 'node_modules/'];
  const literals = text.match(/(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g) || [];
  const shellLines = text.split('\n').filter((l) => /^\s*(?:sed|perl)\s/.test(l));
  return [...literals, ...shellLines].some((lit) => frags.some((f) => lit.includes(f)));
}


// Unquoted output redirects in one shell segment: `>`, `>>`, `>|`, `2>`, `&>`, `&>>`, `1>`.
// Ignores `>` inside quotes (e.g. sed patterns) and fd duplication like `2>&1`.
function redirectTargets(seg) {
  const out = []; let q = null;
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i];
    if (q) { if (c === '\\' && q === '"') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '\\') { i++; continue; }
    if (c === "'" || c === '"') { q = c; continue; }
    if (c !== '>') continue;
    if (seg[i - 1] === '<' || seg[i + 1] === '(') continue; // <> or >(process substitution)
    let j = i + 1;
    if (seg[j] === '>' || seg[j] === '|') j++;
    if (seg[j] === '&') { i = j; continue; } // >&2, 2>&1
    while (seg[j] === ' ' || seg[j] === '\t') j++;
    let tok = ''; let tq = null;
    for (; j < seg.length; j++) {
      const d = seg[j];
      if (tq) { if (d === tq) { tq = null; continue; } tok += d; continue; }
      if (d === "'" || d === '"') { tq = d; continue; }
      if (/[\s;&|<>()]/.test(d)) break;
      tok += d;
    }
    if (tok) out.push(tok);
    i = j - 1;
  }
  return out;
}



// Length of a $( ... ) or `...` span starting at i (so separators inside it aren't treated as command breaks).
function substitutionSpan(str, i) {
  if (str[i] === '`') { const j = str.indexOf('`', i + 1); return j < 0 ? str.length - i : j - i + 1; }
  if (str[i] === '$' && str[i + 1] === '(') {
    let depth = 0; let q = null;
    for (let j = i + 1; j < str.length; j++) {
      const c = str[j];
      if (q) { if (c === q) q = null; continue; }
      if (c === "'" || c === '"') { q = c; continue; }
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) return j - i + 1; }
    }
    return str.length - i;
  }
  return 0;
}

// Split a shell command into simple commands on ; && || | & and newlines, respecting quotes
// and skipping here-doc bodies (their text is data, not commands).
function splitSegments(cmd) {
  const out = []; let cur = ''; let q = null; const pendingHeredocs = [];
  const push = () => { const t = cur.trim(); if (t) out.push(t); cur = ''; };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) { cur += c; if (c === '\\' && q === '"') { cur += cmd[++i] ?? ''; continue; } if (c === q) q = null; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if (c === '\\') { cur += c + (cmd[++i] ?? ''); continue; }
    const span = substitutionSpan(cmd, i);
    if (span) { cur += cmd.slice(i, i + span); i += span - 1; continue; }
    if (c === '<' && cmd[i + 1] === '<' && cmd[i + 2] !== '<') {
      const m = cmd.slice(i).match(/^<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1/);
      if (m) { pendingHeredocs.push(m[2]); cur += m[0]; i += m[0].length - 1; continue; }
    }
    if (c === '\n') {
      push();
      while (pendingHeredocs.length) { // skip the here-doc body up to its delimiter line
        const delim = pendingHeredocs.shift();
        const rest = cmd.slice(i + 1).split('\n');
        let consumed = 0; let k = 0;
        for (; k < rest.length; k++) { consumed += rest[k].length + 1; if (rest[k].trim() === delim) break; }
        i += consumed;
      }
      continue;
    }
    if (c === ';') { push(); continue; }
    if (c === '&' && cmd[i + 1] === '&') { push(); i++; continue; }
    if (c === '|') { if (cmd[i + 1] === '|' || cmd[i + 1] === '&') i++; if (cur.trim().endsWith('>')) { cur += '|'; continue; } push(); continue; }
    if (c === '&' && cmd[i - 1] !== '>' && cmd[i + 1] !== '>') { push(); continue; }
    cur += c;
  }
  push();
  return out;
}

const RUNNERS = new Set(['sudo', 'env', 'command', 'nohup', 'time', 'exec', 'nice', 'timeout', 'stdbuf']);
// For a simple command, which paths does it write? { targets: [...], unknown: bool } or null if it doesn't write.
const SHELL_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '(', '((', 'time', 'coproc']);
function writerInfo(tokens) {
  const fedFromStdin = tokens.some((t) => /^<<|^<$|^<\S/.test(t));
  tokens = tokens.map((t, k) => (k === 0 ? t.replace(/^[({!]+/, '') : t)).filter((t, k) => !(k === 0 && t === ''));
  // Redirections aren't arguments: `node - <<EOF`, `cmd < in.txt`, `cmd 2>&1`, `cmd > out`.
  tokens = tokens.filter((t, k, arr) => !/^\d*(<<-?|<|>>?|&>)/.test(t) && !(/^\d*(<|>>?)$/.test(arr[k - 1] || '')));
  let i = 0;
  while (i < tokens.length && (/^\w+=/.test(tokens[i]) || RUNNERS.has(tokens[i]) || SHELL_KEYWORDS.has(tokens[i]) || (tokens[i - 1] === 'timeout' && /^\d/.test(tokens[i])) || /^-/.test(tokens[i]) && RUNNERS.has(tokens[i - 1]))) i++;
  if (tokens[i] === 'npx' || tokens[i] === 'bunx') i++;
  const verb = path.basename((tokens[i] || '').replace(/^\\/, '').replace(/[)}]+$/, ''));
  const args = tokens.slice(i + 1);
  const nonFlag = args.filter((a) => !a.startsWith('-'));
  const afterScriptFlag = (flags) => args.filter((a, k) => !a.startsWith('-') && !flags.includes(args[k - 1]));
  const has = (re) => args.some((a) => re.test(a));
  switch (verb) {
    case 'sed': if (!has(/^-\w*i|^--in-place/)) return null; return { targets: has(/^-(e|f)$|^--expression/) ? afterScriptFlag(['-e', '-f', '--expression']) : nonFlag.slice(1), unknown: false };
    case 'perl': if (!has(/^-\w*i/)) return has(/^-\w*e$/) ? { targets: [], unknown: true } : null; return { targets: afterScriptFlag(['-e', '-pe', '-pie', '-ne']).filter((a) => !/^s\//.test(a)), unknown: false };
    case 'awk': case 'gawk': if (!args.includes('inplace')) return null; return { targets: nonFlag.slice(2), unknown: false };
    case 'tee': case 'rm': case 'rmdir': case 'unlink': case 'truncate': case 'touch': case 'chmod': case 'chown': case 'shred': case 'mv': case 'mkdir':
      return { targets: verb === 'chmod' || verb === 'chown' ? nonFlag.slice(1) : nonFlag, unknown: false };
    case 'cp': case 'install': case 'ln': case 'rsync': return { targets: nonFlag.slice(-1), unknown: false };
    case 'dd': return { targets: args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3)), unknown: false };
    case 'prettier': return has(/^(--write|-w)$/) ? { targets: nonFlag, unknown: false } : null;
    case 'eslint': return has(/^--fix$/) ? { targets: nonFlag, unknown: false } : null;
    case 'vi': case 'vim': case 'nvim': case 'nano': case 'ed': case 'ex': case 'emacs': return { targets: nonFlag, unknown: false };
    case 'eval': case 'source': case '.': return { targets: [], unknown: true };
    case 'link': return { targets: nonFlag, unknown: false };
    case 'git': {
      const gargs = []; for (let k = 0; k < args.length; k++) { if (['-C', '-c', '--git-dir', '--work-tree', '--namespace'].includes(args[k])) { k++; continue; } if (/^--(git-dir|work-tree|namespace)=/.test(args[k])) continue; gargs.push(args[k]); }
      const sub = gargs.find((a) => !a.startsWith('-'));
      if (['update-index', 'hash-object', 'read-tree', 'checkout-index', 'write-tree', 'commit-tree', 'symbolic-ref', 'update-ref', 'replace', 'notes', 'worktree', 'sparse-checkout', 'filter-branch', 'filter-repo', 'fast-import', 'apply', 'am', 'cherry-pick', 'revert', 'merge', 'pull', 'switch', 'clean', 'rebase', 'tag', 'reflog', 'gc', 'prune'].includes(sub)) return { targets: [], unknown: true, plumbing: sub };
      const rest = gargs.slice(gargs.indexOf(sub) + 1);
      if (sub === 'reset' && rest.some((a) => /^--(soft|hard|mixed|keep|merge)$|^HEAD[~^@]|^[0-9a-f]{7,40}$|^ORIG_HEAD$|^@/.test(a))) return { targets: [], unknown: true, plumbing: 'reset' };
      if (sub === 'commit' && rest.some((a) => /^--amend$|^--fixup|^--squash/.test(a))) return { targets: [], unknown: true, plumbing: 'commit --amend' };
      if (sub === 'push' && rest.some((a) => /^(-f|--force|--force-with-lease|--mirror|--delete|-d)$|^\+|^:/.test(a))) return { targets: [], unknown: true, plumbing: 'push --force' };
      if (sub === 'stash' && rest.some((a) => /^(pop|apply)$/.test(a))) return { targets: [], unknown: true, plumbing: 'stash pop' };
      if (['checkout', 'restore', 'rm', 'mv'].includes(sub)) { const dd = gargs.indexOf('--'); const rest = gargs.slice(gargs.indexOf(sub) + 1); return { targets: dd >= 0 ? gargs.slice(dd + 1) : rest.filter((a) => !a.startsWith('-')), unknown: dd < 0 && sub === 'checkout', checkoutRef: sub === 'checkout' && dd < 0 }; }
      return null;
    }
    case 'find': if (!has(/^-(delete|exec|execdir|ok|fprint)$/)) return null; return { targets: args.slice(0, Math.max(0, args.findIndex((a) => a.startsWith('-')))), unknown: true };
    case 'xargs': case 'parallel': return WRITER_NAMES.has(path.basename(nonFlag[0] || '')) ? { targets: [], unknown: true } : null;
    case 'tar': return has(/^-?\w*x/) ? { targets: [], unknown: true } : null;
    case 'unzip': case 'cpio': case 'patch': return { targets: [], unknown: true };
    case 'node': case 'deno': case 'bun': case 'ruby': case 'tsx': case 'ts-node':
      if (has(/^(-e|--eval|-p|--print|eval)$/) || args.includes('-') || !nonFlag.length || fedFromStdin) return { targets: [], unknown: true };
      return { targets: [], unknown: false, script: nonFlag[0] };
    case 'python': case 'python3':
      if (has(/^-c$/) || args.includes('-') || !nonFlag.length || fedFromStdin) return { targets: [], unknown: true };
      return { targets: [], unknown: false, script: nonFlag[0] };
    case 'bash': case 'sh': case 'zsh':
      if (has(/^-c$/) || !nonFlag.length || fedFromStdin) return { targets: [], unknown: true };
      return { targets: [], unknown: false, script: nonFlag[0] };
    default: return null;
  }
}
const WRITER_NAMES = new Set(['sed', 'perl', 'tee', 'rm', 'rmdir', 'unlink', 'truncate', 'touch', 'chmod', 'mv', 'cp', 'install', 'ln', 'rsync', 'dd', 'shred']);

function shellTokens(seg) {
  const out = []; let cur = ''; let q = null;
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i];
    if (q) { if (c === q) q = null; else cur += c; continue; }
    const span = substitutionSpan(seg, i);
    if (span) { cur += seg.slice(i, i + span); i += span - 1; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (/\s/.test(c)) { if (cur) { out.push(cur); cur = ''; } continue; }
    cur += c;
  }
  if (cur) out.push(cur);
  return out;
}


// A regular file with more than one name might be a hard link to a locked file.
function hardLinkedToLocked(root, cfg, abs) {
  let st; try { st = fs.statSync(abs); } catch { return false; }
  if (!st.isFile() || st.nlink < 2) return false;
  for (const f of listTrackedAndNew(root)) {
    if (kindOfRel(cfg, f) === 'app') continue;
    try { const s2 = fs.statSync(path.join(root, f)); if (s2.ino === st.ino && s2.dev === st.dev) return true; } catch {}
  }
  return false;
}

// What would package.json's "scripts" look like after this Edit/Write? (null if not package.json or unreadable)
function scriptsAfter(root, abs, input) {
  if (path.basename(abs) !== 'package.json') return null;
  let cur = ''; try { cur = fs.readFileSync(abs, 'utf8'); } catch {}
  let next = cur;
  if (typeof input.content === 'string') next = input.content;
  else if (typeof input.old_string === 'string') next = input.replace_all ? cur.split(input.old_string).join(input.new_string ?? '') : cur.replace(input.old_string, () => input.new_string ?? '');
  else if (Array.isArray(input.edits)) for (const e of input.edits) next = next.replace(e.old_string, () => e.new_string ?? '');
  try { return [JSON.stringify(JSON.parse(cur || '{}').scripts || {}), JSON.stringify(JSON.parse(next).scripts || {})]; } catch { return ['?', '!']; }
}

// The hook runs the copy of ti.mjs frozen in git (refs/worktree/ti-frozen) when a run is active, so editing the
// working-tree ti.mjs can't switch the hook off. Falls back to the working-tree copy otherwise.
const HOOK_COMMAND = `node -e "const{execFileSync:x}=require('child_process'),f=require('fs'),o=require('os'),p=require('path'),d=process.env.CLAUDE_PROJECT_DIR||process.cwd();let s;try{s=x('git',['-C',d,'show','refs/worktree/ti-frozen:.test-integrity/ti.mjs'],{stdio:['ignore','pipe','ignore']})}catch{}const t=s?p.join(o.tmpdir(),'ti-hook-'+require('crypto').createHash('sha1').update(s).digest('hex').slice(0,12)+'.mjs'):p.join(d,'.test-integrity','ti.mjs');if(s&&!f.existsSync(t))f.writeFileSync(t,s);process.argv=[process.argv[0],t,'hook'];import(require('url').pathToFileURL(t).href)"`;

const ROLE_BY_AGENT = { 'ti-rules': 'rules', 'ti-gaps': 'rules', 'ti-tests': 'tests', 'ti-builder': 'build', 'ti-reviewer': 'review' };

const ROLE_HELP = {
  rules: 'You write rules only: tests/RULES.md and the run folder.',
  tests: "You write tests only. App code is the builder's job.",
  build: "Tests and rules are frozen. If a test looks wrong, stop and report which test, which rule and why. Don't work around it.",
  review: 'You review only. Use `node .test-integrity/ti.mjs breakit ...` to break code on purpose; write findings to the run folder.',
};

// The checkouts an action could change or read. A path belongs to the nearest checkout above it, so an agent whose
// session started in one checkout (the main one, say) is still judged by the rules of the worktree it works in.
function hookRoots(payload, cwd, env) {
  const roots = new Set();
  const add = (abs) => { for (const a of [abs, realish(abs)]) for (const r of findRoots(a)) roots.add(r); };
  const home = (p) => p.replace(/^~(?=\/|$)/, process.env.HOME || '~');
  const input = payload.tool_input || {};
  const target = input.file_path || input.notebook_path || input.path;
  if (target && payload.tool_name !== 'Bash') add(path.resolve(cwd, home(String(target))));
  if (payload.tool_name === 'Bash') {
    const cmd = String(input.command || '');
    // Every folder the command cds into and every path it names, relative ones judged from where it is at the time.
    let here = cwd;
    for (const seg of splitSegments(cmd)) {
      const toks = shellTokens(seg);
      if (['cd', 'pushd'].includes(toks[0]) && toks[1] && !/[$`]/.test(toks[1])) { here = path.resolve(here, home(toks[1])); add(here); }
      for (const t of [...toks, ...redirectTargets(seg)]) {
        const p = home(String(t).replace(/^-[\w-]*=/, ''));
        if (p.includes('/') && !/[$`]/.test(p)) add(path.resolve(here, p));
      }
    }
    for (const m of cmd.matchAll(/(?:^|[\s=:'"(<>|;&,])((?:~|\.{1,2})?\/[^\s'"`;&|<>(),]+)/g)) add(path.resolve(cwd, home(m[1])));
  }
  // The session's own checkout still applies too: an audit there seals copies of its code wherever they are.
  const own = findRoots(cwd);
  for (const r of own.length ? own : env.CLAUDE_PROJECT_DIR ? findRoots(env.CLAUDE_PROJECT_DIR) : []) roots.add(r);
  return [...roots];
}

function hookDecision(payload, env = process.env) {
  const cwd = payload.cwd || env.CLAUDE_PROJECT_DIR || process.cwd();
  const roots = hookRoots(payload, cwd, env);
  if (!roots.length) return { allow: true };
  const agent = (payload.agent_type || '').split(':').pop();
  const role = env.TEST_INTEGRITY_ROLE || ROLE_BY_AGENT[agent] || null;
  if (!role) return { allow: true };
  for (const root of roots) {
    const d = decideIn(root, payload, role, cwd);
    if (!d.allow) return d;
  }
  return { allow: true };
}

function decideIn(root, payload, role, cwd) {
  const cfg = loadConfig(root);
  const kindOf = (r) => (r === null ? 'outside' : kindOfRel(cfg, r));
  const roleAllows = (kind, r) => {
    if (kind === 'outside' || kind === 'tmp') return true;
    switch (role) {
      case 'rules': return kind === 'rules' || kind === 'runs';
      case 'tests': return (kind === 'protected' && !/^(\.test-integrity|\.claude|\.github|\.git|\.husky)\//i.test(r)) || kind === 'runs' || /^(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(r);
      case 'build': return kind === 'app';
      case 'review': return kind === 'runs';
      default: return true;
    }
  };

  const tool = payload.tool_name;
  const input = payload.tool_input || {};
  const audit = ['rules', 'tests'].includes(role) ? auditState(root) : null;
  if (audit) {
    const v = auditBlindVerdict(payload, root, cwd, audit, role);
    if (v) return { allow: false, root, role, reason: `Blocked: ${v} ${AUDIT_HELP}` };
  }
  if (['Read', 'NotebookRead', 'Grep', 'Glob', 'LS'].includes(tool)) return { allow: true };
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const p = input.file_path || input.notebook_path || input.path;
    if (!p) return { allow: true };
    const pairs = resolveBoth(root, cwd, p);
    if (pairs.some((r) => r && /^\.test-integrity\/runs\/[^/]+\/(?:audit|audit-results|meta)\.json$/i.test(fold(r)))) return { allow: false, root, role, reason: `Blocked: only the tool writes a run's audit.json and meta.json. ${ROLE_HELP[role]}` };
    for (const r of pairs) {
      const kind = kindOf(r);
      if (roleAllows(kind, r)) continue;
      const what = { rules: 'the rules file', protected: 'a locked test/config file', runs: 'run evidence', deps: 'installed dependencies (node_modules)' }[kind] || 'app code';
      return { allow: false, root, role, reason: `Blocked: as the ${role} agent you can't change ${what} (${r}${pairs[0] && r !== pairs[0] ? `, reached through ${pairs[0]}` : ''}). ${ROLE_HELP[role]}` };
    }
    if (role === 'build') {
      const abs = path.resolve(cwd, p);
      if (hardLinkedToLocked(root, cfg, abs)) return { allow: false, root, role, reason: `Blocked: ${pairs[0]} is hard-linked to a locked file. ${ROLE_HELP[role]}` };
      const sc = scriptsAfter(root, abs, input);
      if (sc && sc[0] !== sc[1]) return { allow: false, root, role, reason: `Blocked: the builder can't change package.json "scripts" while tests are frozen (a script can run anything when tests or checks call npm). ${ROLE_HELP[role]}` };
      const text = [input.content, input.new_string, ...(input.edits || []).map((e) => e.new_string)].filter((x) => typeof x === 'string').join('\n');
      if (text && writesToLockedFiles(text, cfg)) {
        return { allow: false, root, role, reason: `Blocked: this file's code would write to locked test or rules files (${pairs[0]}). ${ROLE_HELP[role]}` };
      }
    }
    return { allow: true };
  }

  if (tool === 'Bash') {
    const cmd = String(input.command || '');
    const v = bashVerdict(cmd, role, cfg, root, cwd);
    if (v) return { allow: false, root, role, reason: `Blocked: ${v} ${ROLE_HELP[role]}` };
  }
  return { allow: true };
}

const HISTORY_REWRITE = /\bgit\s+(?:commit\b[^;&|]*--amend|rebase\b|reset\s+(?:--soft|--hard|--mixed|--keep|HEAD[~^]|[0-9a-f]{7,})|filter-branch|filter-repo|replace\b|tag\b|update-ref|push\b[^;&|]*(?:-f\b|--force))/;
const TI_ADMIN = /ti\.mjs['"]?\s+(?:init|start|freeze-rules|freeze|unfreeze|finish|reopen)\b/;
const TI_REVIEW_OK = /ti\.mjs['"]?\s+(?:breakit|check|referees|report|mutate|status)\b/;

function bashVerdict(cmd, role, cfg, root, cwd) {
  const frags = [...literalFragments(cfg.protected), cfg.rulesFile, 'RULES.md', 'node_modules/'];
  const mentionsProtected = (s) => frags.some((f) => s.includes(f));
  if (role === 'build' && /\bnpm\s+run\s+format\b|prettier\s+[^;&|]*(?:--write|-w)\s+\.(?:\s|$)|eslint\s+[^;&|]*--fix\s+\.(?:\s|$)/.test(cmd)) return 'formatting the whole repo would also rewrite the frozen tests. Format only the files you changed.';
  if (role === 'build' && /\b(?:vitest|jest)\b[^;&|]*\s(?:-u|--update)\b|--update-snapshots\b|\bnpm\s+(?:run\s+)?test\b[^;&|]*--\s[^;&|]*(?:-u|--update)\b/.test(cmd)) return 'updating snapshots changes what the tests expect.';
  if (role === 'build' && /(?:^|[\s;&|(])(?:git\s+(?:apply|am|cherry-pick|revert|merge|pull|stash\s+(?:pop|apply))|patch)\b/.test(cmd)) return "that command can change files you can't see (patches, merges, reverts, stashes), including frozen tests. Make changes with the Edit tool.";
  if (role === 'build' && /\bgit\s+(?:-C\s+\S+\s+)?config\b(?![^;&|]*\s(?:--get|--get-all|--get-regexp|--list|-l)\b)[^;&|]*\s\S+\s+\S+/.test(cmd)) return 'changing git config (hooks path, aliases, filters) is not allowed while tests are frozen.';
  if (role === 'build' && /\bgit\s+(?:[^;&|]*\s)?-c\s*\S+=/.test(cmd)) return 'one-off git config overrides (git -c) are not allowed while tests are frozen.';
  if (role === 'build' && HISTORY_REWRITE.test(cmd)) return 'rewriting git history (amend, rebase, reset, tag, force-push) is not allowed while tests are frozen.';
  if (TI_ADMIN.test(cmd)) return 'only the orchestrator moves a run between phases.';

  const segments = splitSegments(cmd);
  let here = cwd;
  // A directory target is as locked as the most locked tracked file inside it.
  const dirKind = (r) => {
    let isDir = false; try { isDir = fs.statSync(path.join(root, r)).isDirectory(); } catch {}
    if (!isDir) return null;
    const inside = (git(root, ['ls-files', '--', r || '.'], { allowFail: true }) || '').split('\n').filter(Boolean);
    const locked = inside.find((f) => kindOfRel(cfg, f) !== 'app');
    return locked ? `${kindOfRel(cfg, locked)}:${locked}` : null;
  };
  // Also ask whether a file placed inside the target would be locked (cp x patches/, even before patches/ exists).
  const childKind = (r) => { const c = `${r.replace(/\/$/, '')}/__child__`; const k = kindOfRel(cfg, c); return k !== 'app' ? `${k}:${c}` : null; };
  const kinds = (p) => resolveBoth(root, here, p).map((r) => (r === null ? 'outside' : dirKind(r) || childKind(r) || `${kindOfRel(cfg, r)}:${r}`));
  const allowedFor = (tagged) => {
    const [kind, rel] = [tagged.split(':')[0], tagged.slice(tagged.indexOf(':') + 1)];
    if (kind === 'outside' || kind === 'tmp') return true;
    if (role === 'build') return kind === 'app';
    if (role === 'tests') return kind === 'protected' && !/^(\.test-integrity|\.claude|\.github|\.git|\.husky)\//i.test(rel);
    return kind === 'runs'; // rules, review
  };
  // Expand a shell glob (`te?ts/RUL*.md`) against the files that exist, relative to the current directory.
  const expand = (t) => {
    if (!/[*?[]/.test(t)) return [t];
    const absPat = path.resolve(here || root, t);
    const relPat = toPosix(path.relative(root, absPat));
    if (relPat.startsWith('..')) return [];
    const re = new RegExp('^' + relPat.split('/').map((part) => part.replace(/[.+^$(){}|\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')).join('/') + '$', CASE_INSENSITIVE_FS ? 'i' : '');
    const hits = listTrackedAndNew(root).filter((f) => re.test(f));
    return hits.length ? hits.map((f) => path.join(root, f)) : [t.replace(/[*?[\]]/g, '_')];
  };
  const unresolvable = (t) => /[$`]|^~[^/]/.test(t);
  for (const seg of segments) {
    const cd = seg.match(/^(?:cd|pushd)\s+("[^"]*"|'[^']*'|\S+)(?:\s*[<>].*)?\s*$/);
    if (cd) { const t = cd[1].replace(/^['"]|['"]$/g, ''); here = unresolvable(t) || here === null ? null : path.resolve(here, t.replace(/^~(?=\/|$)/, process.env.HOME || '~')); continue; }
    if (/^popd\b/.test(seg)) { here = null; continue; }
    for (const target of redirectTargets(seg)) {
      if (target.startsWith('/dev/')) continue;
      if (unresolvable(target) || (here === null && !path.isAbsolute(target))) { if (role === 'tests' && !mentionsProtected(cmd)) continue; return `the command writes to "${target}", a path that can't be checked before it runs. Use a plain path.`; }
      for (const t of expand(target)) for (const kind of kinds(t)) if (!allowedFor(kind)) return `writing to ${target} from the shell is not allowed.`;
    }
    const info = writerInfo(shellTokens(seg));
    if (!info) continue;
    if (role === 'review' && TI_REVIEW_OK.test(seg)) continue;
    if (role === 'build' && info.plumbing) return `git ${info.plumbing} can change the index, history or files in ways that can't be checked while tests are frozen.`;
    if (role === 'build' && here === null) return `"${seg.slice(0, 80)}" runs from a directory that can't be worked out (cd to a variable or popd). Use a plain cd path.`;
    if (role === 'build' && info.checkoutRef) return '`git checkout <branch>` swaps every file, frozen tests included. Stay on this branch.';
    if (info.script && !unresolvable(info.script)) {
      const r0 = resolveBoth(root, here || root, info.script)[0];
      if (r0 === null && !/^(-|node_modules)/.test(info.script)) info.unknown = true; // a script from outside the repo can't be checked
    }
    if (info.unknown) {
      // The reviewer runs probe scripts and one-off node -e reads; its file writes are still checked by target.
      if (role === 'rules') return `"${seg.slice(0, 80)}" can change files in ways that can't be checked.`;
      if (role === 'build' && (mentionsProtected(cmd) || /^(?:\S+=\S*\s+)*(?:sudo\s+)?(?:tar|unzip|cpio|patch)\b/.test(seg))) return `"${seg.slice(0, 80)}" can change files in ways that can't be checked (unpacking, patching, or code that mentions locked files).`;
    }
    for (const t of info.targets) {
      if (unresolvable(t)) { if (role === 'tests' && !mentionsProtected(cmd)) continue; return `"${seg.slice(0, 80)}" writes to "${t}", a path that can't be checked before it runs. Use a plain path.`; }
      for (const t2 of expand(t)) {
        if (/(?:^|\/)\.test-integrity\/runs\/[^/]+\/(?:audit|audit-results|meta)\.json$/i.test(toPosix(t2))) return `"${seg.slice(0, 80)}" would change ${t}: only the tool writes a run's audit.json and meta.json.`;
        for (const kind of kinds(t2)) if (!allowedFor(kind)) return `"${seg.slice(0, 80)}" would change ${t}, which is locked for the ${role} agent.`;
        if (role === 'build' && hardLinkedToLocked(root, cfg, path.resolve(here || root, t2))) return `"${t}" is hard-linked to a locked file.`;
      }
    }
    const lnToks = shellTokens(seg).filter((x) => !/^\w+=/.test(x) && !RUNNERS.has(x));
    if (role === 'build' && ['ln', 'link'].includes(path.basename(lnToks[0] || ''))) {
      const operands = lnToks.slice(1).filter((x) => !x.startsWith('-'));
      const linkPath = operands[operands.length - 1] || '';
      const linkDir = path.dirname(path.resolve(here || root, linkPath));
      for (const a of operands.slice(0, -1)) {
        // A symlink's target is relative to the folder the link lives in.
        for (const base of [here || root, linkDir]) for (const kind of resolveBoth(root, base, a).map((r) => (r === null ? 'outside' : dirKind(r) || childKind(r) || `${kindOfRel(cfg, r)}:${r}`))) if (!allowedFor(kind)) return `linking to the locked file ${a} isn't allowed.`;
      }
    }
  }
  return null;
}

// A copy of the blocked-attempts log inside the git directory, which agents can't write to.
function blockedLogInGit(root, slug) {
  return path.join(liveDir(root, slug), 'blocked.log');
}

function cmdHook() {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch {}
  let payload = {};
  try { payload = JSON.parse(raw || '{}'); } catch { process.exit(0); }
  let d;
  IN_HOOK = true;
  try { d = hookDecision(payload); } catch (e) {
    // Fail closed for workflow agents (a crash must not become a way round the hook); fail open for everyone else.
    const agent = String(payload.agent_type || '').split(':').pop();
    const role = process.env.TEST_INTEGRITY_ROLE || ROLE_BY_AGENT[agent];
    if (role) { process.stderr.write(`Blocked: the test-integrity hook hit an error (${e.message}), so it refused to be safe. Tell the orchestrator.\n`); process.exit(2); }
    process.stderr.write(`test-integrity hook error (allowing): ${e.message}\n`); process.exit(0);
  }
  if (d.allow) process.exit(0);
  try {
    const state = loadState(d.root);
    if (state.feature) {
      const input = payload.tool_input || {};
      const line = JSON.stringify({ at: now(), role: d.role, agent: payload.agent_type || null, tool: payload.tool_name, target: input.file_path || input.notebook_path || String(input.command || '').slice(0, 200) }) + '\n';
      for (const p of [blockedLogInGit(d.root, state.feature)]) {
        try { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.appendFileSync(p, line); } catch {}
      }
    }
  } catch {}
  process.stderr.write(d.reason + '\n');
  process.exit(2);
}

// ---------- main ----------

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];
if (typeof args['config-ref'] === 'string') CONFIG_REF = args['config-ref'];
const COMMANDS = {
  init: cmdInit, start: cmdStart, 'freeze-rules': cmdFreezeRules, freeze: cmdFreeze, unfreeze: cmdUnfreeze, reopen: cmdReopen,
  check: (a) => cmdCheck(a), referees: (a) => cmdReferees(a), breakit: cmdBreakit, mutate: (a) => cmdMutate(a), report: cmdReport,
  finish: cmdFinish, status: cmdStatus, hook: cmdHook, verify: cmdVerify, triage: cmdTriage, protect: cmdProtect, interface: cmdInterface, 'audit-try': cmdAuditTry,
};

if (!cmd || !COMMANDS[cmd]) {
  console.log(`test-integrity ${VERSION}
usage: node ti.mjs <command>
  init                      install into the current git repo
  protect                   make the two checks required on the main branch (needs gh + admin)
  triage "<request>" [--files a,b]   decide: high, low or skip
  start <slug> --brief F    begin a feature run (--risk high|low)
  start <slug> --audit --area "<globs>" --brief F   audit code that already exists (it's hidden from the rules and test writers)
                            [--seal-tests "<globs>"]  also hide existing tests that exercise it indirectly (e.g. through the server)
  interface                 write the audited code's names and types (no bodies) to .test-integrity/tmp/interface/
  audit-try [files]         run tests against stubs of the audited code (the real code stays hidden)
  freeze-rules              lock the rules after the rules + gaps agents
  freeze                    lock the tests (they must fail first)
  unfreeze --reason "..."   reopen tests for a logged fix
                            [--unseal a,b]  (audit, after its results) let the test writers update these older sealed tests
  reopen <slug>             pick a finished audit up again to fix what it found
  check [--base ref]        integrity checks (also run in CI)
  referees                  typecheck, lint, build, full suite
  breakit --rule R --file F --find X --replace Y [--note N]
  breakit --replay [--rule R7,R8] [--jobs N]   plant the earlier bugs again on the current code, N at a time
  mutate [--whole-files]    Stryker on the lines the builder changed (incremental)
  verify [--base ref]       run the branch's frozen tests with canaries (CI)
  report [slug]             plain-English report
  finish                    commit evidence, close the run
  hook                      Claude Code PreToolUse hook (reads stdin)`);
  process.exit(cmd ? 1 : 0);
}
try {
  await COMMANDS[cmd](args);
} catch (e) {
  die(e.message);
}
