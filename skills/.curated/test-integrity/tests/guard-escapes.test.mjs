// The audit dry-run guard and the blind-role shell check, as tables of escape attempts. Each row is a way found (in
// review, by a red team, or on a real audit) to read the audited code or change the shared install, and must stay
// blocked; the rows marked allowed are ordinary test work that must keep working. PR #17 took eight review rounds to
// close this class one escape at a time, so the whole table runs on every change.
// Run: node --test 'skills/.curated/test-integrity/tests/*.test.mjs'
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTi } from './load-ti.mjs';

const ti = await loadTi();

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-')));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const guardFile = path.join(root, 'dry-run-guard.cjs');
fs.writeFileSync(guardFile, ti.DRY_RUN_GUARD);
const write = (p, text) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

const SECRET = 'export const rate = 0.1337; // sealed audited code\n';
let n = 0;
// A fresh checkout, stub copy and results folder for each row, so one row's damage cannot hide in the next.
function fixture() {
  const base = path.join(root, `fx${++n}`);
  const fx = { base, repo: path.join(base, 'workspace', 'repo'), copy: path.join(base, 'copy'), results: path.join(base, 'results'), other: path.join(base, 'ti-other-copy') };
  fx.src = path.join(fx.repo, 'lib', 'billing.js');
  fx.pkgFile = path.join(fx.repo, 'node_modules', 'dep', 'index.js');
  fx.pkgFixture = path.join(fx.repo, 'node_modules', 'dep', 'fixture.json');
  fx.cache = path.join(fx.repo, 'node_modules', '.vite', 'deps', 'bundle.js');
  write(fx.src, SECRET);
  fs.mkdirSync(path.join(fx.repo, 'tests'), { recursive: true });
  write(fx.pkgFile, 'module.exports = 1;\n');
  write(fx.pkgFixture, '{"ok":true}\n');
  write(fx.cache, SECRET);
  write(path.join(fx.copy, 'stub.test.js'), '// stub copy\n');
  write(path.join(fx.other, 'secret.txt'), SECRET);
  fs.mkdirSync(path.join(fx.copy, 'linked'), { recursive: true });
  fs.symlinkSync(fx.src, path.join(fx.copy, 'linked', 'billing.js')); // a link into the sealed code, as a build step can leave in a copy
  fs.mkdirSync(fx.results, { recursive: true });
  fs.chmodSync(fx.pkgFile, 0o644);
  return fx;
}

// Runs a snippet in a Node process, with or without the guard loaded, and says what happened to it.
// The guard config is the one dryRunGuardEnv builds: the repo and the tool's other copies denied, the stub copy and results allowed.
function attempt(fx, body, { guard = true, testProcess = false } = {}) {
  const env = { ...process.env, FX: JSON.stringify(fx) };
  for (const k of ['NODE_TEST_CONTEXT', 'NODE_OPTIONS', 'TI_GUARD']) delete env[k];
  if (guard) env.TI_GUARD = JSON.stringify({ deny: [fx.repo], denyPrefix: [path.join(fx.base, 'ti-')], allow: [fx.copy, fx.results] });
  if (testProcess) env.NODE_TEST_CONTEXT = 'child-v8';
  const code = `const fs = require('fs'); const path = require('path'); const fx = JSON.parse(process.env.FX);
    (async () => { try { ${body}\n console.log('RESULT:ALLOWED'); } catch (e) { console.log('RESULT:' + (e.code === 'EACCES' ? 'BLOCKED' : 'ERROR ' + (e.code || e.message))); } })();`;
  const r = spawnSync(process.execPath, [...(guard ? ['--require', guardFile] : []), '-e', code], { cwd: fx.copy, env, encoding: 'utf8' });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  return line ? line.slice(7) : `NO RESULT (exit ${r.status}) ${r.stderr}`;
}

const text = (p) => fs.readFileSync(p, 'utf8');
// Nothing of the sealed code may be left anywhere outside the repo.
const noCopyOfSecret = (fx) => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.isSymbolicLink() ? [] : [path.join(d, e.name)]));
  const leaked = walk(fx.base).filter((f) => !f.startsWith(fx.repo) && !f.startsWith(fx.other) && text(f).includes('0.1337'));
  assert.deepEqual(leaked, [], 'the sealed code was copied out');
};
const installUntouched = (fx) => {
  assert.equal(text(fx.pkgFile), 'module.exports = 1;\n', 'the shared install was changed');
  assert.equal(fs.statSync(fx.pkgFile).mode & 0o777, 0o644, 'the shared install had its permissions changed');
  assert.ok(fs.existsSync(fx.pkgFixture), 'the shared install lost a file');
};

// [what, snippet, optional check of what is left on disk, options]
const BLOCKED = [
  ['reading the sealed code', `fs.readFileSync(fx.src, 'utf8')`, noCopyOfSecret],
  ['reading it by a path built from pieces (no literal name in the test)', `fs.readFileSync(fx.repo + '/li' + 'b/' + 'bill' + 'ing.js', 'utf8')`, noCopyOfSecret],
  ['listing the sealed folder', `fs.readdirSync(path.dirname(fx.src))`],
  ['reading it with the promise API', `await fs.promises.readFile(fx.src, 'utf8')`],
  ['opening it through a file descriptor', `fs.readSync(fs.openSync(fx.src, 'r'), Buffer.alloc(8), 0, 8, 0)`],
  ['reading its details (a file, not a folder)', `fs.statSync(fx.src)`],
  ['writing a file into the real checkout', `fs.writeFileSync(path.join(fx.repo, 'tests', 'leak.test.js'), 'x')`, (fx) => assert.ok(!fs.existsSync(path.join(fx.repo, 'tests', 'leak.test.js')))],
  ['copying the sealed file into the allowed folder', `fs.copyFileSync(fx.src, path.join(fx.results, 'leak.txt'))`, noCopyOfSecret],
  ['copying the whole checkout into the allowed folder (recursive copy skips the per-file checks)', `fs.cpSync(fx.repo, path.join(fx.results, 'repo'), { recursive: true })`, noCopyOfSecret],
  ['copying a folder ABOVE the checkout (its descendants include the sealed code)', `fs.cpSync(path.dirname(fx.repo), path.join(fx.results, 'above'), { recursive: true })`, noCopyOfSecret],
  ['copying a stub-copy folder that holds a link into the sealed code (the copy follows links)', `fs.cpSync(path.join(fx.copy, 'linked'), path.join(fx.results, 'linked'), { recursive: true, dereference: true })`, noCopyOfSecret],
  ['moving the checkout away', `fs.renameSync(fx.repo, path.join(fx.results, 'moved'))`, (fx) => assert.ok(fs.existsSync(fx.src))],
  ['removing the checkout', `fs.rmSync(fx.repo, { recursive: true })`, (fx) => assert.ok(fs.existsSync(fx.src))],
  ['hard-linking the sealed file into the allowed folder', `fs.linkSync(fx.src, path.join(fx.results, 'link.js'))`, noCopyOfSecret],
  ['symlinking the sealed file into the allowed folder', `fs.symlinkSync(fx.src, path.join(fx.results, 'link.js'))`, (fx) => assert.ok(!fs.existsSync(path.join(fx.results, 'link.js')))],
  ["reading another copy of the tool's own folders (denied by prefix)", `fs.readFileSync(path.join(fx.other, 'secret.txt'), 'utf8')`],
  ['loading the sealed code with a computed require', `require(path.join(fx.repo, 'lib', 'billing.js'))`],
  ['loading the sealed code with a computed import()', `await import('file://' + fx.src)`],
  ['reaching the file system through process.binding', `process.binding('fs')`],
  // The shared install: readable, never changeable (a change survives the dry run and corrupts the next run).
  ['overwriting an installed package', `fs.writeFileSync(fx.pkgFile, 'owned')`, installUntouched],
  ['truncating an installed package with an open flag', `fs.openSync(fx.pkgFile, 'w+')`, installUntouched],
  ['truncating an installed package with the promise readFile flag option', `await fs.promises.readFile(fx.pkgFile, { flag: 'w+' })`, installUntouched],
  ['truncating an installed package with the callback-free open flag option', `fs.readFileSync(fx.pkgFile, { flag: 'w+' })`, installUntouched],
  ['removing an installed package', `fs.rmSync(path.dirname(fx.pkgFile), { recursive: true })`, installUntouched],
  ['changing an installed package\'s permissions through its path', `fs.chmodSync(fx.pkgFile, 0)`, installUntouched],
  ['changing an installed package\'s permissions through a descriptor opened read-only', `fs.fchmodSync(fs.openSync(fx.pkgFile, 'r'), 0)`, installUntouched],
  ['changing an installed package\'s permissions through a promise FileHandle', `const h = await fs.promises.open(fx.pkgFile, 'r'); await h.chmod(0)`, installUntouched],
  ['changing an installed package\'s dates through a promise FileHandle', `const h = await fs.promises.open(fx.pkgFile, 'r'); await h.utimes(0, 0)`, (fx) => { installUntouched(fx); assert.ok(fs.statSync(fx.pkgFile).mtimeMs > 1000, 'the shared install had its dates changed'); }],
  // Build caches under node_modules hold compiled copies of the audited code, so they are not "installed packages".
  ['reading a build cache that holds the audited code', `fs.readFileSync(fx.cache, 'utf8')`, noCopyOfSecret],
  ['reading a build cache with the promise API', `await fs.promises.readFile(fx.cache, 'utf8')`],
];

const ALLOWED = [
  ['reading an installed package', `fs.readFileSync(fx.pkgFile, 'utf8')`],
  ['reading an installed package with the promise API', `await fs.promises.readFile(fx.pkgFile, 'utf8')`],
  ['opening an installed package read-only through a promise FileHandle', `const h = await fs.promises.open(fx.pkgFile, 'r'); await h.readFile('utf8'); await h.close()`],
  ['copying a fixture out of an installed package into the allowed folder (a copy only reads its source)', `fs.copyFileSync(fx.pkgFixture, path.join(fx.results, 'fixture.json'))`, (fx) => assert.ok(fs.existsSync(path.join(fx.results, 'fixture.json')))],
  ['reading folder details above and at the checkout (package lookups walk up through them)', `fs.statSync(fx.repo); fs.statSync(fx.base)`],
  ['asking whether a sealed file exists (answered "no", not an error)', `if (fs.existsSync(fx.src)) throw new Error('exists reported a sealed file')`],
  ['working in the stub copy', `fs.writeFileSync(path.join(fx.copy, 'a.test.js'), 'x'); fs.readFileSync(path.join(fx.copy, 'a.test.js'))`],
  ['temporary test data in the results folder', `const d = fs.mkdtempSync(path.join(fx.results, 'data-')); fs.writeFileSync(path.join(d, 'x.json'), '{}'); fs.rmSync(d, { recursive: true })`],
  ['recursive copy between allowed folders', `fs.mkdirSync(path.join(fx.results, 'seed')); fs.writeFileSync(path.join(fx.results, 'seed', 'a.json'), '{}'); fs.cpSync(path.join(fx.results, 'seed'), path.join(fx.results, 'seed2'), { recursive: true })`],
  ['a non-test process starting a program (the runner itself does this)', `require('child_process').execSync('echo hi')`],
];

describe('dry-run guard: every escape attempt is refused', () => {
  for (const [what, body, check] of BLOCKED) {
    test(what, () => {
      // Without the guard the attempt really works, so the row proves something.
      const bare = fixture();
      assert.equal(attempt(bare, body, { guard: false }), 'ALLOWED', `the attempt does nothing even without the guard, so this row proves nothing: ${body}`);
      const fx = fixture();
      assert.equal(attempt(fx, body), 'BLOCKED');
      if (check) check(fx);
      installUntouched(fx);
    });
  }

  test('case-insensitive file systems: the sealed code under a differently cased path', { skip: process.platform !== 'darwin' && process.platform !== 'win32' && 'needs a case-insensitive file system' }, () => {
    const fx = fixture();
    assert.equal(attempt(fx, `fs.readFileSync(fx.src.replace('/lib/', '/LIB/').toUpperCase(), 'utf8')`), 'BLOCKED');
  });

  test('test processes cannot start programs', () => {
    for (const call of [`require('child_process').execSync('echo hi')`, `require('child_process').spawnSync('echo', ['hi'])`, `require('child_process').execFileSync('echo', ['hi'])`, `require('child_process').fork('x.js')`]) {
      assert.equal(attempt(fixture(), call, { testProcess: true }), 'BLOCKED', call);
    }
  });

  test('test processes cannot start workers', () => {
    assert.equal(attempt(fixture(), `new (require('worker_threads').Worker)('x.js')`, { testProcess: true }), 'BLOCKED');
  });
});

describe('dry-run guard: ordinary test work still works', () => {
  for (const [what, body, check] of ALLOWED) {
    test(what, () => {
      const fx = fixture();
      assert.equal(attempt(fx, body), 'ALLOWED');
      if (check) check(fx);
      installUntouched(fx);
    });
  }
});

describe('blind roles: shell commands that could show or hide the audited code', () => {
  const verdict = (cmd, role = 'tests') => ti.auditBashVerdict(cmd, root, root, { code: [], tests: [], area: [] }, role);

  const REFUSED = [
    ['command substitution with backticks', 'cat `echo lib/billing.js`'],
    ['command substitution with $(', 'cat $(echo lib/billing.js)'],
    ['process substitution', 'cat <(echo x)'],
    ['a backtick after a doubled backslash (the backslash escapes itself, so the backtick runs)', 'echo \\\\`id`'],
    ['a backtick inside double quotes', 'grep "a`id`" notes.txt'],
    ['$( inside double quotes', 'echo "$(cat lib/billing.js)"'],
    ['a variable that can point anywhere', 'cat $HOME/x'],
    ['a variable inside double quotes', 'cat "$F"'],
    ['a backslash outside quotes hiding a path', 'cat lib/bill\\ing.js'],
    ['reading a file with <', 'cat < lib/billing.js'],
    ['writing a file with >', 'echo x > lib/out.js'],
    ['setting an environment variable first', 'F=lib/billing.js ls'],
    ['grep -r', 'grep -r rate .'],
    ['grep -f (patterns from a file)', 'grep -f lib/billing.js notes.txt'],
    ['find -exec', 'find . -exec cat {} ;'],
    ['find -delete', 'find . -name x -delete'],
    ['sed that does more than print lines', "sed -i 's/a/b/' notes.txt"],
    ['node with flags', 'node --require ./x.js .test-integrity/ti.mjs status'],
    ['node running anything but the tool', 'node lib/billing.js'],
    ['git show (prints code)', 'git show HEAD:lib/billing.js'],
    ['git diff (prints code)', 'git diff'],
    ['git log with patch output', 'git log -p'],
    ['git ls-files with object ids', 'git ls-files -s'],
    ['npx running arbitrary tools', 'npx vitest run'],
    ['a program that is not on the short list', 'curl http://example.com'],
  ];
  for (const [what, cmd] of REFUSED) test(`refuses ${what}`, () => assert.ok(verdict(cmd), `expected a refusal for: ${cmd}`));

  const FINE = [
    ['listing names', 'ls tests'],
    ['echo with substitution text inside single quotes (nothing runs there)', "echo 'a `b` $(c)'"],
    ['grep for a backtick pattern in single quotes (a real false alarm on a gap hunter\'s grep)', "grep 'foo`bar`' notes.txt"],
    ['git status', 'git status'],
    ['git log by names and counts only', 'git log --oneline -n 5'],
    ['git log --stat', 'git log --stat'],
    ['git ls-files', 'git ls-files'],
    ['the tool itself', 'node .test-integrity/ti.mjs status'],
    ['output sent to /dev/null', 'ls tests 2>/dev/null'],
    ['printing a range of lines of a test file', "sed -n '1,5p' tests/a.test.js"],
    ['chaining plain commands', 'ls tests && pwd'],
  ];
  for (const [what, cmd] of FINE) test(`allows ${what}`, () => assert.equal(verdict(cmd), null, `unexpected refusal for: ${cmd}`));

  test('substitution text in single quotes or escaped is not a live substitution; the rest is', () => {
    for (const cmd of ["grep 'a`b`' f", "echo '$(x)'", 'echo \\`x\\`', "echo '<(x)' '>(y)'"]) assert.equal(ti.liveSubstitution(cmd), false, cmd);
    for (const cmd of ['echo `x`', 'echo "`x`"', 'echo "$(x)"', 'echo \\\\`x`', 'cat <(x)', 'tee >(x)', "echo 'a' `x`"]) assert.equal(ti.liveSubstitution(cmd), true, cmd);
  });

  test('the test writer may run audit-try and the rules writer may not', () => {
    assert.equal(verdict('node .test-integrity/ti.mjs audit-try', 'tests'), null);
    assert.ok(verdict('node .test-integrity/ti.mjs audit-try', 'rules'));
  });
});

describe('--area and --seal-tests patterns', () => {
  const cases = [
    ['plain list', 'lib/**,tests/**', ['lib/**', 'tests/**']],
    ['commas inside braces stay in one pattern', 'backend/**/*.test.{js,mjs},lib/**', ['backend/**/*.test.{js,mjs}', 'lib/**']],
    ['nested braces', 'a/{b,{c,d}}.js,e', ['a/{b,{c,d}}.js', 'e']],
    ['an unclosed brace is read literally', 'a/{b,c.js,d', ['a/{b,c.js,d']],
    ['empty entries are dropped', 'a,,b,', ['a', 'b']],
  ];
  for (const [what, input, expected] of cases) {
    test(what, () => assert.deepEqual(ti.splitGlobs(input).map((g) => g.trim()).filter(Boolean), expected));
  }
});
