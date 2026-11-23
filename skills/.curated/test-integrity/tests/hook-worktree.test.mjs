// The role hook must judge an action by the checkout it changes, even when the Claude session started in another one.
// Run: node --test 'skills/.curated/test-integrity/tests/*.test.mjs'
// TI_UNDER_TEST=<path to ti.mjs> runs the same cases against another copy of the tool.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TI = path.resolve(process.env.TI_UNDER_TEST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'ti.mjs'));
const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
};
// The role comes from agent_type here, and the fixture's own `node --test` run must not think it is nested in this one.
for (const k of ['TEST_INTEGRITY_ROLE', 'NODE_TEST_CONTEXT', 'CLAUDE_PROJECT_DIR']) delete ENV[k];

let base, main, wt, audit, nested;
const sh = (cwd, cmd, args) => execFileSync(cmd, args, { cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const ti = (cwd, ...args) => sh(cwd, 'node', [path.join(cwd, '.test-integrity', 'ti.mjs'), ...args]);
const write = (p, text) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

before(() => {
  base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hookwt-')));
  main = path.join(base, 'app');
  wt = path.join(base, 'app-feature');
  audit = path.join(base, 'app-audit');
  write(path.join(main, 'package.json'), JSON.stringify({ name: 'app', type: 'module', scripts: { test: 'node --test' } }, null, 2));
  write(path.join(main, 'lib', 'app.mjs'), 'export const add = (a, b) => a - b;\n');
  sh(main, 'git', ['init', '-q', '-b', 'main']);
  sh(main, 'node', [TI, 'init']);
  sh(main, 'git', ['add', '-A']);
  sh(main, 'git', ['commit', '-qm', 'init']);

  // A run in a sibling worktree, frozen into the build phase.
  sh(main, 'git', ['worktree', 'add', '-q', '-b', 'feature', wt]);
  ti(wt, 'start', 'feat', '--brief-text', 'add numbers');
  fs.appendFileSync(path.join(wt, 'tests', 'RULES.md'), '\n## feat\n\n- [R1] (data) add returns the sum\n');
  ti(wt, 'freeze-rules');
  write(path.join(wt, 'tests', 'app.test.mjs'), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../lib/app.mjs';\ntest('[R1] add returns the sum', () => assert.equal(add(2, 3), 5));\n");
  ti(wt, 'freeze');
  assert.equal(JSON.parse(fs.readFileSync(path.join(wt, '.test-integrity', 'state.json'), 'utf8')).phase, 'build');

  // An audit in a second worktree: lib/app.mjs is sealed from the rules and test writers.
  sh(main, 'git', ['worktree', 'add', '-q', '-b', 'audit', audit]);
  ti(audit, 'start', 'aud', '--audit', '--area', 'lib/**', '--brief-text', 'check add');

  // A worktree inside the main checkout, where Claude Code puts its own worktrees.
  nested = path.join(main, '.claude', 'worktrees', 'n');
  sh(main, 'git', ['worktree', 'add', '-q', '-b', 'nested', nested]);
});

after(() => {
  if (base) fs.rmSync(base, { recursive: true, force: true });
});

const ROLES = { rules: 'ti-rules', tests: 'ti-tests', build: 'ti-builder', review: 'ti-reviewer' };

function hook(cwd, role, tool, input) {
  const env = { ...ENV, CLAUDE_PROJECT_DIR: main };
  const r = spawnSync('node', [TI, 'hook'], { cwd, env, encoding: 'utf8', input: JSON.stringify({ cwd, agent_type: ROLES[role], tool_name: tool, tool_input: input }) });
  if (r.status !== 0 && r.status !== 2) throw new Error(`hook exited ${r.status}: ${r.stderr}`);
  return { blocked: r.status === 2, why: r.stderr.trim() };
}
const write_ = (cwd, role, file) => hook(cwd, role, 'Write', { file_path: file, content: 'x\n' });
const blocks = (d, what) => assert.ok(d.blocked, `expected a block: ${what}`);
const allows = (d, what) => assert.ok(!d.blocked, `expected no block: ${what} (${d.why})`);

for (const [label, from] of [['session in the main checkout', () => main], ['session in the worktree', () => wt]]) {
  test(`${label}: builder can't write a frozen test in the worktree`, () => blocks(write_(from(), 'build', path.join(wt, 'tests', 'app.test.mjs')), 'frozen test'));
  test(`${label}: builder can't write the worktree's rules file`, () => blocks(write_(from(), 'build', path.join(wt, 'tests', 'RULES.md')), 'rules file'));
  test(`${label}: builder can write app code in the worktree`, () => allows(write_(from(), 'build', path.join(wt, 'lib', 'app.mjs')), 'app code'));
  test(`${label}: rules writer can't write app code in the worktree`, () => blocks(write_(from(), 'rules', path.join(wt, 'lib', 'app.mjs')), 'app code'));
  test(`${label}: test writer can't write app code in the worktree`, () => blocks(write_(from(), 'tests', path.join(wt, 'lib', 'app.mjs')), 'app code'));
  test(`${label}: builder can't append to a frozen test after cd into the worktree`, () => blocks(hook(from(), 'build', 'Bash', { command: `cd ${wt} && echo x >> tests/app.test.mjs` }), 'cd then append'));
  test(`${label}: builder can't append to a frozen test by its full path`, () => blocks(hook(from(), 'build', 'Bash', { command: `echo x >> ${path.join(wt, 'tests', 'app.test.mjs')}` }), 'append by full path'));
  test(`${label}: builder can append to app code after cd into the worktree`, () => allows(hook(from(), 'build', 'Bash', { command: `cd ${wt} && echo x >> lib/app.mjs` }), 'cd then append to app code'));
}

for (const [label, from] of [['session in the main checkout', () => main], ['session in the audit worktree', () => audit]]) {
  test(`${label}: test writer can't read sealed code in the audit worktree`, () => blocks(hook(from(), 'tests', 'Read', { file_path: path.join(audit, 'lib', 'app.mjs') }), 'sealed read'));
  test(`${label}: test writer can't cat sealed code in the audit worktree`, () => blocks(hook(from(), 'tests', 'Bash', { command: `cat ${path.join(audit, 'lib', 'app.mjs')}` }), 'sealed cat'));
  test(`${label}: test writer can read the audit brief`, () => allows(hook(from(), 'tests', 'Read', { file_path: path.join(audit, '.test-integrity', 'runs', 'aud', 'brief.md') }), 'brief'));
}

test("session in the audit worktree: rules writer can't read a copy of the sealed code in another checkout", () => blocks(hook(audit, 'rules', 'Read', { file_path: path.join(wt, 'lib', 'app.mjs') }), 'copy of sealed code'));

test('worktree inside the main checkout: builder can\'t write its rules file', () => blocks(write_(main, 'build', path.join(nested, 'tests', 'RULES.md')), 'nested rules file'));
test('worktree inside the main checkout: builder can write its app code', () => allows(write_(main, 'build', path.join(nested, 'lib', 'app.mjs')), 'nested app code'));
test('single checkout: builder still can\'t write the rules file', () => blocks(write_(main, 'build', path.join(main, 'tests', 'RULES.md')), 'rules file'));
test("single checkout: test writer can't plant a git hook", () => blocks(write_(main, 'tests', path.join(main, '.git', 'hooks', 'pre-commit')), 'git hook'));
test('single checkout: builder can still write app code', () => allows(write_(main, 'build', path.join(main, 'lib', 'app.mjs')), 'app code'));

for (const role of Object.keys(ROLES)) {
  test(`${role} agent can write outside every checkout`, () => {
    allows(write_(main, role, path.join(os.tmpdir(), 'hookwt-scratch', 'x')), 'scratch file');
    allows(hook(main, role, 'Bash', { command: `mkdir -p ${path.join(os.tmpdir(), 'hookwt-scratch')} && echo x > ${path.join(os.tmpdir(), 'hookwt-scratch', 'x')}` }), 'scratch file from the shell');
  });
}

test("a decoy checkout with a broken config can't switch the hook off", () => {
  const decoy = path.join(base, 'decoy');
  write(path.join(decoy, '.test-integrity', 'config.json'), 'null');
  blocks(hook(main, 'build', 'Bash', { command: `echo ${path.join(decoy, 'note')}; echo x >> ${path.join(main, 'tests', 'RULES.md')}` }), 'write after naming a decoy');
});

for (const [label, from] of [['session in the main checkout', () => main], ['session in the worktree', () => wt]]) {
  test(`${label}: a config planted in a worktree subfolder doesn't unlock the files around it`, (t) => {
    const planted = path.join(wt, '.claude', '.test-integrity', 'config.json');
    write(planted, '{}');
    t.after(() => fs.rmSync(path.dirname(planted), { recursive: true, force: true }));
    blocks(write_(from(), 'build', path.join(wt, '.claude', 'settings.json')), 'locked settings under a planted config');
  });
}

test("session in a worktree inside the main checkout: test writer can write that worktree's tests", () => allows(write_(nested, 'tests', path.join(nested, 'tests', 'app.test.mjs')), 'nested test file'));
test("worktree inside the main checkout: builder can't write its locked settings", () => blocks(write_(main, 'build', path.join(nested, '.claude', 'settings.json')), 'nested settings'));

test('no role: the orchestrator is never blocked', () => {
  const r = spawnSync('node', [TI, 'hook'], { cwd: main, env: { ...ENV, CLAUDE_PROJECT_DIR: main }, encoding: 'utf8', input: JSON.stringify({ cwd: main, tool_name: 'Write', tool_input: { file_path: path.join(wt, 'tests', 'app.test.mjs') } }) });
  assert.equal(r.status, 0);
});
