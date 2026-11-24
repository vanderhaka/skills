// How ti.mjs reads each test runner's results. A misread here (a passing run that hides a failure, or a failing run
// read as clean) silently breaks every check built on top of it, and every one of these has gone wrong in a real repo:
// Vitest's afterAll failures, files that fail to load, Node's built-in runner, Playwright's nested specs.
// Run: node --test 'skills/.curated/test-integrity/tests/*.test.mjs'
//
// Vitest, Jest and Playwright are not installed here, so their samples are small hand-written reports in each runner's
// documented JSON shape. Node's runner is real: its output is captured by running `node --test` on a fixture.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTi } from './load-ti.mjs';

const ti = await loadTi();
const { flattenResults } = ti;

let base;
const write = (p, text) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
before(() => { base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'runparse-'))); });
after(() => { if (base) fs.rmSync(base, { recursive: true, force: true }); });

// Name and status of each parsed result, in order.
const summary = (results) => results.map((r) => [r.name, r.status]);
const statuses = (results) => Object.fromEntries(results.map((r) => [r.name, r.status]));

const assertion = (title, status, ancestors = []) => ({ ancestorTitles: ancestors, title, fullName: [...ancestors, title].join(' '), status });

describe('Vitest and Jest JSON reports', () => {
  test('a passing file gives one passed result per test, named by its full title', () => {
    const out = flattenResults({ testResults: [{ name: '/repo/tests/math.test.ts', status: 'passed', message: '', assertionResults: [assertion('[R1] adds', 'passed', ['math']), assertion('[R2] subtracts', 'passed', ['math'])] }] });
    assert.deepEqual(summary(out), [['math [R1] adds', 'passed'], ['math [R2] subtracts', 'passed']]);
    assert.ok(out.every((r) => r.file === '/repo/tests/math.test.ts' && !r.fileError));
  });

  test('a failing test is failed and the others in its file stay passed', () => {
    const out = flattenResults({ testResults: [{ name: '/repo/tests/math.test.ts', status: 'failed', message: '', assertionResults: [assertion('[R1] adds', 'passed'), assertion('[R2] subtracts', 'failed')] }] });
    assert.deepEqual(statuses(out), { '[R1] adds': 'passed', '[R2] subtracts': 'failed' });
    assert.equal(out.some((r) => r.fileError), false, 'a failed test is not also a file-level failure');
  });

  test('pending, todo, skipped and disabled tests are skipped, not failed', () => {
    const out = flattenResults({ testResults: [{ name: 'f.test.ts', status: 'passed', assertionResults: ['pending', 'todo', 'skipped', 'disabled'].map((s) => assertion(s, s)) }] });
    assert.deepEqual(out.map((r) => r.status), ['skipped', 'skipped', 'skipped', 'skipped']);
  });

  test('a file that cannot load is one failing result that names the rules the file mentions', () => {
    const file = path.join(base, 'broken-import.test.ts');
    write(file, "import { add } from '../src/missing';\ntest('[R1] adds', () => {});\ntest('[R2] subtracts', () => {});\ntest('[R1] adds again', () => {});\n");
    const out = flattenResults({ testResults: [{ name: file, status: 'failed', message: 'Error: Failed to resolve import "../src/missing"', assertionResults: [] }] });
    assert.equal(out.length, 1);
    assert.equal(out[0].status, 'failed');
    assert.equal(out[0].fileError, true);
    assert.match(out[0].name, /^\(file failed to load\) /);
    assert.ok(out[0].name.endsWith('[R1] [R2]'), `each rule listed once, got: ${out[0].name}`);
    assert.match(out[0].message, /Failed to resolve import/);
  });

  test('an afterAll failure fails the file even though every test in it passed', () => {
    const file = path.join(base, 'teardown.test.ts');
    write(file, "afterAll(() => { throw new Error('db cleanup failed'); });\ntest('[R4] saves', () => {});\n");
    const out = flattenResults({ testResults: [{ name: file, status: 'failed', message: 'Error: db cleanup failed', assertionResults: [assertion('[R4] saves', 'passed')] }] });
    assert.deepEqual(out.map((r) => r.status), ['failed', 'passed']);
    assert.equal(out[0].fileError, true);
    assert.match(out[0].name, /^\(file-level failure\) .*teardown\.test\.ts \[R4\]$/);
    assert.match(out[0].message, /db cleanup failed/);
  });

  test('a file failure with a message but a passed status still fails the file (Jest "test suite failed to run")', () => {
    const out = flattenResults({ testResults: [{ name: 'x.test.js', status: 'passed', message: 'Test suite failed to run', assertionResults: [assertion('[R1] ok', 'passed')] }] });
    assert.equal(out.filter((r) => r.fileError).length, 1);
  });

  test('a long failure message is cut to 500 characters', () => {
    const out = flattenResults({ testResults: [{ name: 'x.test.js', status: 'failed', message: 'x'.repeat(5000), assertionResults: [] }] });
    assert.equal(out[0].message.length, 500);
  });

  test('Vitest reports with testFilePath instead of name still name the file', () => {
    const out = flattenResults({ testResults: [{ testFilePath: '/repo/a.test.ts', status: 'passed', assertionResults: [assertion('t', 'passed')] }] });
    assert.equal(out[0].file, '/repo/a.test.ts');
  });

  test('an unrecognised or empty report gives no results', () => {
    assert.deepEqual(flattenResults({}), []);
    assert.deepEqual(flattenResults(null), []);
    assert.deepEqual(flattenResults({ testResults: [] }), []);
  });
});

describe('Playwright JSON reports', () => {
  const spec = (title, statuses, file = 'e2e/login.spec.ts') => ({ title, file, tests: statuses.map((status) => ({ status })) });

  test('passed, failed and skipped specs, with nested describe titles (not the file\'s own suite) in the name', () => {
    const out = flattenResults({ suites: [{ title: 'login.spec.ts', file: 'e2e/login.spec.ts', specs: [spec('[R1] opens the page', ['expected'])], suites: [{ title: 'form', specs: [spec('[R2] rejects a bad password', ['unexpected']), spec('[R3] remembers me', ['skipped'])], suites: [] }] }] });
    assert.deepEqual(statuses(out), { '[R1] opens the page': 'passed', 'form [R2] rejects a bad password': 'failed', 'form [R3] remembers me': 'skipped' });
  });

  test('a spec that failed then passed on retry (flaky) counts as passed', () => {
    const out = flattenResults({ suites: [{ title: 's', specs: [spec('[R1] passes', ['expected']), spec('[R2] flaky', ['flaky'])], suites: [] }] });
    assert.deepEqual(out.map((r) => r.status), ['passed', 'passed']);
  });

  test('a spec with a failing project among passing ones is failed', () => {
    const out = flattenResults({ suites: [{ title: 's', specs: [spec('[R1] cross-browser', ['expected', 'unexpected', 'expected'])], suites: [] }] });
    assert.equal(out[0].status, 'failed');
  });

  test('a failure in afterAll is reported on the last test of its file, so that spec is failed', () => {
    const out = flattenResults({ suites: [{ title: 'cleanup.spec.ts', file: 'e2e/cleanup.spec.ts', specs: [spec('[R4] first', ['expected'], 'e2e/cleanup.spec.ts'), spec('[R5] last', ['unexpected'], 'e2e/cleanup.spec.ts')], suites: [] }] });
    assert.deepEqual(statuses(out), { '[R4] first': 'passed', '[R5] last': 'failed' });
  });

  test('specs keep the file they came from', () => {
    const out = flattenResults({ suites: [{ title: 'a.spec.ts', file: 'e2e/a.spec.ts', specs: [spec('t', ['expected'], 'e2e/a.spec.ts')], suites: [] }] });
    assert.equal(out[0].file, 'e2e/a.spec.ts');
  });

  test('an empty suite list gives no results', () => assert.deepEqual(flattenResults({ suites: [] }), []));
});

describe("Node's built-in test runner, through the tool's own reporter", () => {
  let dir;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // the fixture's `node --test` must not think it is nested in this one
  const H = "import { test, describe, it, after } from 'node:test';\nimport assert from 'node:assert/strict';\n";
  const FILES = {
    'pass.test.mjs': `${H}describe('math', () => { it('[R1] adds', () => assert.equal(1 + 1, 2)); });\ntest('[R2] plain', () => {});\n`,
    'fail.test.mjs': `${H}test('[R3] good', () => {});\ntest('[R4] bad', () => assert.equal(1, 2));\n`,
    'load.test.mjs': `${H}import './does-not-exist.mjs';\ntest('[R5] never runs', () => {});\n`,
    'late.test.mjs': `${H}test('[R6] fine', () => { setTimeout(() => { throw new Error('boom after the tests'); }, 100); });\n`,
    'teardown.test.mjs': `${H}describe('group', () => { after(() => { throw new Error('teardown broke'); }); it('[R7] inside', () => {}); });\n`,
    'skip.test.mjs': `${H}test('[R8] skipped', { skip: true }, () => {});\ntest('[R9] todo', { todo: true }, () => {});\ntest.skip('[R10] skip again', () => {});\n`,
  };

  before(() => {
    dir = path.join(base, 'node-runner');
    for (const [name, text] of Object.entries(FILES)) write(path.join(dir, name), text);
    write(path.join(dir, 'node-test-reporter.mjs'), ti.NODE_TEST_REPORTER);
  });

  // Runs one fixture file the way the tool does and returns the parsed results plus the runner's exit code.
  function run(name) {
    const out = path.join(dir, `${name}.json`);
    const r = spawnSync(process.execPath, ['--test', `--test-reporter=${path.join(dir, 'node-test-reporter.mjs')}`, `--test-reporter-destination=${out}`, path.join(dir, name)], { cwd: dir, env, encoding: 'utf8' });
    assert.ok(fs.existsSync(out), `the reporter wrote no results for ${name}: ${r.stderr}`);
    return { code: r.status, results: flattenResults(JSON.parse(fs.readFileSync(out, 'utf8'))) };
  }

  test('passing tests: nested ones carry their describe title', () => {
    const { code, results } = run('pass.test.mjs');
    assert.equal(code, 0);
    assert.deepEqual(summary(results), [['math [R1] adds', 'passed'], ['[R2] plain', 'passed']]);
  });

  test('a failing test is failed and its neighbour stays passed', () => {
    const { code, results } = run('fail.test.mjs');
    assert.notEqual(code, 0);
    assert.deepEqual(statuses(results), { '[R3] good': 'passed', '[R4] bad': 'failed' });
  });

  test('a file that fails to import is one failing result for the file, listing its rules', () => {
    const { code, results } = run('load.test.mjs');
    assert.notEqual(code, 0);
    assert.equal(results.length, 1);
    assert.equal(results[0].status, 'failed');
    assert.equal(results[0].fileError, true);
    assert.match(results[0].name, /load\.test\.mjs/);
    assert.match(results[0].name, /\[R5\]/);
  });

  test('work that throws after the tests have finished fails the file even though its test passed', () => {
    const { code, results } = run('late.test.mjs');
    assert.notEqual(code, 0);
    assert.equal(results.find((r) => r.name === '[R6] fine').status, 'passed');
    const fileFailure = results.find((r) => r.fileError);
    assert.ok(fileFailure, 'the late error must show up as a failed file');
    assert.equal(fileFailure.status, 'failed');
    assert.match(fileFailure.name, /late\.test\.mjs/);
    assert.match(fileFailure.name, /\[R6\]/);
    assert.ok(fileFailure.message, 'the failure keeps a message');
  });

  test('an after() hook that throws fails the file even though the test inside the group passed (afterAll)', () => {
    const { results } = run('teardown.test.mjs');
    assert.equal(results.find((r) => r.name === 'group [R7] inside').status, 'passed');
    const fileFailure = results.find((r) => r.fileError);
    assert.ok(fileFailure, 'the teardown error must show up as a failed file');
    assert.match(fileFailure.name, /^\(file-level failure\) .*teardown\.test\.mjs \[R7\]$/);
    assert.match(fileFailure.message, /teardown broke/);
  });

  test('skip and todo tests are skipped, not passed or failed', () => {
    const { code, results } = run('skip.test.mjs');
    assert.equal(code, 0);
    assert.deepEqual(statuses(results), { '[R8] skipped': 'skipped', '[R9] todo': 'skipped', '[R10] skip again': 'skipped' });
  });
});

describe('a whole run through runResults with the detected Node command', () => {
  const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' };
  let repo;

  before(() => {
    repo = path.join(base, 'results-repo');
    write(path.join(repo, 'package.json'), JSON.stringify({ name: 'fx', type: 'module', scripts: { test: 'node --test' } }));
    write(path.join(repo, 'lib', 'sum.mjs'), 'export const sum = (a, b) => a - b;\n');
    write(path.join(repo, 'tests', 'sum.test.mjs'), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { sum } from '../lib/sum.mjs';\ntest('[R1] sums', () => assert.equal(sum(2, 3), 5));\ntest('[R2] zero', () => assert.equal(sum(0, 0), 0));\n");
    write(path.join(repo, 'tests', 'hang.test.mjs'), "import { test } from 'node:test';\ntest('[R3] never finishes', () => new Promise(() => {}));\n");
    for (const args of [['init', '-q', '-b', 'main'], ['add', '-A'], ['commit', '-qm', 'init']]) execFileSync('git', args, { cwd: repo, env: GIT_ENV, stdio: 'ignore' });
  });

  // runResults starts a shell with the current environment, so the outer runner's marker is hidden while it runs.
  const withoutOuterRunner = (fn) => {
    const saved = process.env.NODE_TEST_CONTEXT;
    delete process.env.NODE_TEST_CONTEXT;
    try { return fn(); } finally { if (saved !== undefined) process.env.NODE_TEST_CONTEXT = saved; }
  };

  test('detectConfig picks the Node runner and a results command that uses the tool\'s reporter', () => {
    const cfg = ti.detectConfig(repo);
    assert.match(cfg.resultsCommand, /^node --test .*--test-reporter=\{nodeReporter\} --test-reporter-destination=\{out\} \{files\}$/);
    assert.ok(cfg.suiteFiles.some((g) => g.includes('*.test.')));
  });

  test('whole suite: a wrong answer fails its test, the right one passes, and a hung test fails on its own time limit', () => {
    const cfg = { ...ti.detectConfig(repo), testTimeoutMs: 1000 };
    const r = withoutOuterRunner(() => ti.runResults(repo, cfg));
    assert.equal(r.crashed, false, r.tail);
    assert.equal(r.ok, false);
    const byName = statuses(r.tests);
    assert.deepEqual(byName, { '[R1] sums': 'failed', '[R2] zero': 'passed', '[R3] never finishes': 'failed' });
  });

  test('results name the real test file, not the tool\'s timeout preload', () => {
    const cfg = { ...ti.detectConfig(repo), testTimeoutMs: 1000 };
    const r = withoutOuterRunner(() => ti.runResults(repo, cfg, ['tests/sum.test.mjs']));
    assert.ok(r.tests.length > 0, r.tail);
    for (const t of r.tests) assert.ok(t.file.endsWith(path.join('tests', 'sum.test.mjs')), `attributed to ${t.file}`);
  });

  test('a command that writes no results is reported as crashed, with the runner\'s output', () => {
    const r = withoutOuterRunner(() => ti.runResults(repo, { resultsCommand: 'echo no results written >&2; exit 3' }));
    assert.equal(r.crashed, true);
    assert.equal(r.ok, false);
    assert.equal(r.code, 3);
    assert.match(r.tail, /no results written/);
  });
});
