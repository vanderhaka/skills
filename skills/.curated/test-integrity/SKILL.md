---
name: test-integrity
description: Use automatically whenever you build, change or fix a feature in a repo, unless it's purely cosmetic, and when James asks to review, check or audit code that already exists. Triage the risk yourself, then run agents for rules, tests, build and review on autopilot so tests can't just suit the code. James doesn't need to ask for it.
---

# Test Integrity (autopilot)

Goal: the tests prove the feature works, not that the code agrees with itself. James doesn't read code and doesn't want to manage this. Run it yourself, make the sensible calls yourself, and only interrupt him when a wrong guess could really hurt.

The tool is `.test-integrity/ti.mjs` in the repo. To install it into a repo that doesn't have it, use the kit (`ti.mjs` plus this `SKILL.md`), found in step 2. It provides:
- a hook that keeps each agent to its job
- history checks
- clean-copy test runs with hidden must-fail canary tests
- planted-bug checks
- a plain-English report

## 1. Decide, without asking
For any request that builds, changes or fixes behaviour:
```bash
node .test-integrity/ti.mjs triage "<the request in James's words>" --files <files you expect to touch, comma-separated>
```
(No `.test-integrity/` yet? Get the kit (step 2.1), then use `node <kit>/ti.mjs triage ...`. If the kit can't be had, judge the risk yourself.)
- **SKIP:** do the work normally. Don't mention test-integrity.
- **LOW:** run the light path (below).
- **HIGH:** run the full path.

Trust your judgement over the keyword check if they clearly disagree. Example: a request that sounds harmless but changes who can see client data is HIGH. Don't ask James which to use.

## 2. Install if missing (once per repo)
If the repo has no `.test-integrity/config.json` and the triage is LOW or HIGH:
1. Get the kit. Use the first of these that works:
   - **Installed skill:** `~/.claude/skills/test-integrity/scripts/ti.mjs` or `~/.codex/skills/test-integrity/scripts/ti.mjs`.
   - **Download** the latest from James's skills repo on GitHub. In a cloud session, attach `vanderhaka/skills` first if `gh` can't reach it.
     ```bash
     K=~/.claude/test-integrity-kit; N=$(mktemp -d); P=skills/.curated/test-integrity
     for ref in main add-test-integrity; do
       gh api "repos/vanderhaka/skills/contents/$P/scripts/ti.mjs?ref=$ref" -H "Accept: application/vnd.github.raw" > "$N/ti.mjs" 2>/dev/null &&
       gh api "repos/vanderhaka/skills/contents/$P/SKILL.md?ref=$ref" -H "Accept: application/vnd.github.raw" > "$N/SKILL.md" 2>/dev/null &&
       node --check "$N/ti.mjs" && mkdir -p "$K" && cp "$N/ti.mjs" "$N/SKILL.md" "$K/" && echo "kit from $ref" && break
     done
     ```
   - **An earlier download:** `~/.claude/test-integrity-kit/ti.mjs`.

   If none works, tell James in one line that the tool couldn't be found, and do the work without test-integrity. Don't attach or read any other repo to get it.
2. Run `node <kit>/ti.mjs init`.
3. Check the printed test commands and `prepare` steps. If the tests import the repo's own packages that need building first and no prepare step was found, add that build command to `prepare` in `.test-integrity/config.json`.
4. Commit it on its own branch as an "Add test-integrity" PR, separate from the feature.
5. Carry on with the feature on top of it.

Once that install PR is merged, run `node .test-integrity/ti.mjs protect` so the `integrity` and `frozen-tests` checks are required on the main branch. It uses the gh CLI and needs admin rights on the repo. It says so if they're already required, including through a ruleset. A cloud session can't change GitHub settings: if `protect` says so and a browser tool is available (Claude in Chrome), make the change there instead: Settings → Branches → edit the main rule → "Require status checks to pass" → add `integrity` and `frozen-tests`, both with GitHub Actions as the source → Save. Then run `protect` again to confirm. If neither works, tell James in one line which setting to tick, and don't ask again in later runs.

**Older installs:** if the repo's `.github/workflows/test-integrity.yml` still has a `pull_request:` trigger (both jobs in one file), run `node <kit>/ti.mjs init --update` as its own small PR, then `protect`. The old file reports each check twice, once as "skipped", and GitHub counts skipped as passed. The update keeps that repo's own install steps for the `frozen-tests` job.

## 3. The run
Agents are in `.claude/agents/`. Spawn them by name so the hook knows who's acting. An orchestrator that launches separate `claude` processes, e.g. per worktree, sets `TEST_INTEGRITY_ROLE=rules|tests|build|review` instead. You never write rules, tests or app code yourself.

**Running in a worktree.** If your session started in one checkout and the run lives in a worktree, either way works. Spawn the agents by name and have them work in the worktree by full path: the hook judges each change by the checkout it lands in. Or start each agent as its own `claude -p` run from inside the worktree, with `TEST_INTEGRITY_ROLE=<role>`. With the first way, the hook that runs is the one installed in the checkout your session started in, so that checkout needs the current install too (`init --update`).

| Step | HIGH | LOW |
|---|---|---|
| `ti start <slug> --risk high\|low --brief /tmp/brief.md` (brief = the request, plus what's out of scope) | yes | yes |
| Spawn `ti-rules` | yes | yes |
| Spawn `ti-gaps` | yes | no |
| Decisions (below) | yes | yes |
| `ti freeze-rules` | yes | yes |
| Spawn `ti-tests` (past ~25 rules: 2–4 in parallel, own rule range and file each), then `ti freeze` | yes | yes |
| Spawn `ti-builder` | yes | yes |
| `ti check` and `ti referees` | yes | yes |
| Spawn `ti-reviewer`; run `ti mutate` in the background meanwhile | yes | no |
| `ti report`, then `ti finish` | yes | yes |
| Open the PR (don't merge) | yes | yes |

**Decisions, without bothering James.** Read the `### Questions for James` in the rules.
- **Plain questions:** go with the agents' default. Don't ask.
- **Questions marked `[needs James]`:** these are where a wrong default could cost money, email or charge clients something unasked, open up data, or can't easily be undone.
  - If James is around, ask them all in **one** short message: each with a recommended answer, then "Reply 'go' to accept all."
  - If he doesn't answer, or this is an unattended run, keep the safer default *only if it's the cautious option* (doesn't send, doesn't charge, doesn't open access, doesn't delete). Otherwise build everything else, leave that one behaviour switched off, and flag it at the top of the final message.

**Planted bugs run in parallel.** Each `breakit` takes its own copy of the code: up to half the machine's CPU cores, at most 4, or `breakitSlots` in `.test-integrity/config.json`. So two reviewers and a `breakit --replay` (which takes `--jobs N`) don't wait for each other.

**When the builder says a test is wrong.** Don't let it work round it. Spawn a fresh `ti-tests` agent to judge. If the test really is wrong, run `ti unfreeze --reason "<test, rule, why>"`, have that agent fix it, then `ti freeze`. Decide this yourself; it shows in the report.

**When something fails:**
- **A failing rule, integrity problem or failed outside check:** send the builder back with the exact failure, up to 2 rounds.
- **A `[blocking]` finding from the reviewer:** have the builder fix it, then re-run the reviewer on just that finding.
- **Weak tests, where planted bugs got through:** if they're on money, privacy, security or data rules, spawn a `ti-tests` agent to strengthen them. That goes through unfreeze, so it's logged. Then run `ti breakit` again on those rules.

Stop and report after that, rather than looping forever.

**Outside checks you can script.** For Supabase work, run the security advisor and confirm RLS on new tables. For Stripe, fire test-mode events with the Stripe CLI if it's set up. Note what you ran.

## 3b. Auditing code that already exists
Use this when James asks to review, check or audit existing code ("is the invoicing right?", "review the reminders"), or when a fix needs the current behaviour pinned down first. The point: the rules and tests are written **without seeing the code**, then locked, then run against it. Tests written while looking at code tend to copy what it does, bugs included.

1. **Write the brief from intent, not from the code.** Use James's words, docs, plan files, the app's screens and wording. Write it *before* you open the code to audit, and never paste code or describe how it works in a brief or agent prompt. If James gave no detail, write what the feature is for and who uses it.
2. `ti start <slug> --audit --area "<globs of the code to check>" --risk high --brief /tmp/brief.md`. This seals that code and the existing tests that import it: the rules and test agents can't read them, and the rules agents can't see the interface sheet either. Existing tests that exercise the code another way (through the server or the pages) describe today's behaviour too: name them with `--seal-tests "<globs>"`, but leave one or two unrelated ones visible so the test writer can see how to drive the app.
3. `ti-rules`, `ti-gaps`, decisions, `ti freeze-rules`, as in a normal run.
4. `ti-tests` writes tests from the rules and the interface sheet, and checks them with `ti audit-try` (the code swapped for stubs that throw). Then `ti freeze`, which runs the locked tests against the real code once and records the result. A failing rule here is a **finding**.
5. Spawn `ti-reviewer` as the judge. It reads the real code and writes a verdict for each failing rule in `verdicts.md`: `[bug]`, `[rule-wrong]` (James decides; counts as a bug until then) or `[test-wrong]` (fixed through `ti unfreeze`, naming the rule, by a fresh `ti-tests` agent). It then breaks the rules that passed, to prove their tests bite. Run `ti mutate` meanwhile.
6. `ti referees` and `ti report`.
   - **No bugs found:** `ti finish`, then open the PR. It only adds tests.
   - **Bugs found:** send James the findings with a recommendation (usually "fix the [bug] ones"). If he says yes, or he'd asked for fixes in the first place, go to step 7. Otherwise, or in an unattended run, `ti finish` and open the PR as a draft: the tests for the bugs fail, so CI stays red until they're fixed. If he says yes later, go to step 7.
7. **Fixing the bugs** is a normal build on the same run, on the same branch. If the run was already finished (while waiting for James, say), `ti reopen <slug>` first.
   - **Rule changes and missing tests go in first.** A rule James changed, and tests for bugs the reviewers found that no test tries: `ti unfreeze --reason "<the rules, and why>"`, the `ti-rules` agent for a rule change, a fresh blind `ti-tests` agent for the tests (describe each bug as what goes wrong, never quoting the code), then `ti freeze`.
   - **An older test the fixes contradict** (it expects what a locked rule now forbids) is updated by a `ti-tests` agent in the same logged unfreeze. If the audit sealed it, open it to them with `ti unfreeze --reason "..." --unseal <files>`; the audited code stays sealed, and the opening is logged.
   - **Then the build:** `ti-builder`, `ti check`, `ti referees`, `ti breakit --replay` in the background (the earlier planted bugs, tried again on the fixed code), a fresh `ti-reviewer`, `ti report`, `ti finish`, then the PR.
   - The audit results stay as first recorded, so the report shows what was wrong and, for each bug, whether it's fixed now. A reopened audit gets a build's verdict (READY / WITH GAPS / NOT READY).

In the message to James, lead with the bugs found, each as what a client or staff member would see go wrong, then the rules the judge doubted.

## 4. The one message James gets
Plain English, no jargon, short:
1. **Verdict** (READY / READY, WITH GAPS / NOT READY, or for an audit AUDIT COMPLETE / WITH GAPS / NOT COMPLETE) and the report's one-line summary.
2. **What I decided for you:** the defaults taken, one line each, plus "say if you want any changed".
3. **Needs your call** (if any): each with a recommended option, "Option A… Option B…".
4. **The PR link.** Merge when both `test-integrity` checks are green.

Don't paste the full report. It's committed in `.test-integrity/runs/<slug>/REPORT.md`.

## Verdicts
- **READY:** every rule passes, planted bugs in high-risk rules were caught, the canaries were honest, and the outside checks passed.
- **READY, WITH GAPS:** nothing broken, but something unproven, such as weak tests, a logged unfreeze, untried rules or surviving mutants.
- **NOT READY:** something failed. Don't open the PR as ready; say what's wrong.
- **AUDIT COMPLETE:** the audit itself was done properly: every failing rule has a verdict, the passing ones were broken on purpose, nothing was tampered with. It says nothing about how many bugs were found; the report lists them.
- **AUDIT NOT COMPLETE:** a failing rule has no verdict, a "test is wrong" verdict wasn't fixed through the tool, or an integrity check failed.

## Limits (tell James only if he asks)
- An agent running code on the same machine can, with deliberate effort, fool local checks. What it can't fool from there:
  - **History check:** runs in CI with main's copy of the tool.
  - **Frozen tests:** run in CI on a fresh install, with canaries.
  - **Reviewer:** plants bugs instead of trusting green tests.
  These only stop a merge if both CI jobs are required on `main` (`ti protect` does that).
- The reviewer is the only layer that catches code that's wrong for inputs the tests never try. Never skip it on HIGH.
- In an audit, keeping the agents from seeing the code is best effort on the same machine. The hook blocks reading it, searching it, the shell commands that could print it, its copies and its build output, and tests that load code by computed names, and while the dry run runs a guard refuses any file of the real code. A determined agent with a native package could still find another way. What doesn't depend on that: the rules come from the brief, tests that pass against the stubs are flagged, the results are recorded before anyone can adjust the tests, every failure gets a verdict, and planted bugs check the passing tests. CI refuses app-code changes before the tests are locked, and the same test-content rules.
