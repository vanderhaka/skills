# Audit mode: checking code that already exists

## The problem

Normal runs write and lock the tests before any code exists, so the tests can't be written to suit the code. An audit is about code that's already there. An agent that can read that code tends to write tests that agree with it, bugs included.

## The idea

Keep the people who decide what "right" means away from the code. Only show them the results once their answers are locked.

1. `ti start <slug> --audit --area "<globs>" --risk high|low --brief F`
   - Seals the area's code files.
   - Also seals existing test files that import them, because those tests describe what the code does today, not what it should do. Imports are resolved with the repo's own path aliases (tsconfig.json or jsconfig.json).
   - `--seal-tests "<globs>"` seals more existing tests: ones that exercise the code indirectly, such as server tests.
   - Records the sealed list in `audit.json`, which is run evidence.
2. **Interface sheet.** `ti interface` writes the sealed files' exported names and types: TypeScript declarations with no function bodies. Literal values are replaced by their types, also inside constant types (`readonly [3, 7, 14]` becomes `readonly [number, number, number]`). Each file also lists the modules it imports, so the test writer knows what to mock. Only the test writer sees the sheet: rules come from what the code should do, not from its shape.
3. **Blind roles.** The rules, gaps and tests agents can't see sealed code. The hook blocks:
   - `Read` of a sealed file, a copy of one anywhere on the machine (other checkouts, the tool's clean copies), build output and caches, run evidence other than the briefs (this run's too: the judge's verdicts and review, planted bugs and mutants hold pieces of code), git's own folder, and the temp folders whose names start with `ti-` (the tool's copies, and reviewers' scratch work, which they keep in `ti-review-*` folders).
   - `Grep` without a path, or with a path that holds sealed code, unless a glob leaves every sealed file out.
   - Shell commands, apart from a small allowlist: `ls`, `pwd`, `echo`, `mkdir`; `git status`, `ls-files`, `branch`, `remote`, and `log` with only name-level options; `head`, `tail`, `grep`, `wc`, `sort` as filters on another command's output; `ti interface`, `ti audit-try` and `ti status` (the repo's own copy, with no node flags); prettier and eslint on non-sealed paths. No command substitution, variables, backslash tricks, `<` reads, `>` writes or environment settings.
   - The test writer can only write `*.test.*` and `*.spec.*` files inside the repo: no configs, setup files, helpers or scratch files.
   - No agent can write the run's `audit.json`, `audit-results.json` or `meta.json`.
4. **Test content rules**, for tests written during an audit. Checked when a test is written, by `audit-try`, at freeze, and in CI:
   - No snapshots, because a first run would record today's behaviour as correct.
   - No `child_process`, `vm`, workers, `wasi`, `sqlite` and similar modules, no `?raw`/`?url` imports, no `import.meta.glob`. `fs` is allowed for temporary test data (server tests often need a copy of a data file); the dry-run guard below stops it reaching the real code.
   - No code or module names built at run time: `eval`, `Function`, `require`/`import()`/`vi.mock()` with anything but one plain string, `createRequire`, `process.binding`, `process.getBuiltinModule`, vitest's internal import functions, computed access to globals.
   - Test and describe titles are plain strings, because titles are the dry run's only output.
   - No absolute imports or imports from outside the repo, and no sealed file path outside an import.
5. **Dry run against stubs.** `ti audit-try [files]` runs this audit's test files in a copy where every sealed file is replaced by a stub and the sealed tests are removed. The stub has the same exports, but every function throws "not available in an audit dry run". Configs and setup files come from the last commit, which the test writer can't change. A test that passes against the stubs doesn't test the sealed code, so it's flagged. It prints only titles written as plain text in the files, and no failure messages, so a test can't carry anything out through its output.
   - **Dry-run guard.** Every Node process of the dry run loads a guard (through `NODE_OPTIONS`). It refuses to open, by any route through Node's file functions or module loading, the repo itself, its other worktrees and git history, and the tool's other copies, which hold the real code. Installed packages can be read but not changed, because the real run uses them too. Removing, moving or copying a folder that holds any of these is refused too, and a recursive copy is checked file by file first. Files opened to read can't have their permissions or dates changed either. The stand-in copy itself leaves out earlier runs' evidence (apart from briefs), snapshots of the hidden tests and committed build output. Missing files can still be looked for, so tools that search upward keep working. Test processes (Node test runner children, Vitest and Jest workers) also can't start programs or workers. Without this, a test could read the real file by building its path in pieces and write it somewhere readable, and packages that wrap file access (`fs-extra`, a static file server) would do the same even with `fs` banned. Native add-ons are out of its reach.
6. **Freeze, then results.** `ti freeze` in an audit runs the locked tests against the real code for the first time and records `audit-results.json`: which rules pass and fail, and on which commit. It refuses while any app code has uncommitted changes, so the results always belong to that commit. Nothing is required to fail first. App code may not change before this point. A later refreeze never overwrites the record.
7. **Judge.** A reviewer-role agent, who can read the code but can't change tests, rules or code, writes `verdicts.md` with one line per failing rule:
   - `[bug]`: the code is wrong.
   - `[rule-wrong]`: the rule misread what's wanted. This goes to the owner as a question, and until he answers it counts as a bug.
   - `[test-wrong]`: the test doesn't do what its rule says. It's fixed by a fresh, still-blind test writer through a logged unfreeze that names the rule. Until that unfreeze exists, the report treats it as a must-fix.
   A failing rule with no verdict is a must-fix.
8. **Proof that passing tests bite.** Break-its on the passing rules, and mutation testing over the whole of the sealed files (there may be no changed lines at all).
9. **Optional fix phase.** A builder fixes the confirmed bugs on the same run. Commits to app code are allowed only after the freeze. If the audit was finished while the owner decided, `ti reopen <slug>` picks it up again: its tests stay locked, its results stay as first recorded, its review is kept as `audit-review.md`, and code added since is sealed from the test writers too. A rule the owner changed, or a test for a bug the reviewers found, goes in through a logged unfreeze before the build. An older sealed test the fixes contradict can be opened to the test writers in that unfreeze (`--unseal <files>`), only once the results are recorded and only for the files named; the audited code stays sealed. After the build, `ti breakit --replay` plants the earlier bugs again on the fixed code, and a fresh reviewer checks the fixes, marking each reviewer-found bug `[fixed]` or `[blocking]`. The report then gets a build's verdict and shows, for each bug the audit found, whether it's fixed now.

## History rules for an audit run (CI)

- App code can't change before the freeze commit, which is the point the audit results are recorded.
- `audit.json`, the sealed list, is committed by the tool with the rules. If it changes outside the tool afterwards, the check fails.
- The run's test files must follow the test content rules above.
- Everything else is the same as a normal run.

## The report

- The verdict reads AUDIT COMPLETE, AUDIT COMPLETE, WITH GAPS, or AUDIT NOT COMPLETE. It's about whether the audit was done properly, not how many bugs it found. The frozen tests of rules judged a bug keep failing until the code is fixed; that's expected and doesn't hold the verdict back.
- A section lists the bugs found, the rules the judge doubts, the tests the judge fixed, and anything not judged yet.
- Rules with a bug verdict don't count as failures of the process, and aren't expected to be broken on purpose.
- Once the audit is reopened to fix its bugs, the report is a build's: READY, READY WITH GAPS or NOT READY. A failing test is a failure again, every high-risk rule needs a current planted bug, and each bug the audit found shows whether it's fixed now.

## What this can't stop

Blindness is enforced by the hook and the dry-run guard on the developer's machine. It's best effort: the dry run executes test code on the same machine as the real code, so a package with native code could still read it. In testing, a red team of four agents found no way to see the code, but their own safety checks stopped them before they tried disguised tests.

The backstops:
- **The stub dry run.** Tests are never tuned against the real code.
- **Locking before results.**
- **The judge's verdicts**, all listed for the owner.
- **Planted bugs and mutation testing**, which catch tests that just copy the code's own answers.
- **The judge reads every audit test** and marks anything that reads files or loads code by a computed name as blocking.
