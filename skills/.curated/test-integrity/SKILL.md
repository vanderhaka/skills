---
name: test-integrity
description: Use automatically whenever you build, change or fix a feature in a repo, unless it's purely cosmetic. Triage the risk yourself, then run agents for rules, tests, build and review on autopilot so tests can't just suit the code. James doesn't need to ask for it.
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

Once that install PR is merged, run `node .test-integrity/ti.mjs protect` so the `integrity` and `frozen-tests` checks are required on the main branch. It uses the gh CLI and needs admin rights on the repo. If it can't do it, tell James in one line which setting to tick, and don't ask again in later runs.

**Older installs:** if the repo's `.github/workflows/test-integrity.yml` still has a `pull_request:` trigger (both jobs in one file), run `node <kit>/ti.mjs init --update` as its own small PR, then `protect`. The old file reports each check twice, once as "skipped", and GitHub counts skipped as passed.

## 3. The run
Agents are in `.claude/agents/`. Spawn them by name so the hook knows who's acting. An orchestrator that launches separate `claude` processes, e.g. per worktree, sets `TEST_INTEGRITY_ROLE=rules|tests|build|review` instead. You never write rules, tests or app code yourself.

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

**When the builder says a test is wrong.** Don't let it work round it. Spawn a fresh `ti-tests` agent to judge. If the test really is wrong, run `ti unfreeze --reason "<test, rule, why>"`, have that agent fix it, then `ti freeze`. Decide this yourself; it shows in the report.

**When something fails:**
- **A failing rule, integrity problem or failed outside check:** send the builder back with the exact failure, up to 2 rounds.
- **A `[blocking]` finding from the reviewer:** have the builder fix it, then re-run the reviewer on just that finding.
- **Weak tests, where planted bugs got through:** if they're on money, privacy, security or data rules, spawn a `ti-tests` agent to strengthen them. That goes through unfreeze, so it's logged. Then run `ti breakit` again on those rules.

Stop and report after that, rather than looping forever.

**Outside checks you can script.** For Supabase work, run the security advisor and confirm RLS on new tables. For Stripe, fire test-mode events with the Stripe CLI if it's set up. Note what you ran.

## 4. The one message James gets
Plain English, no jargon, short:
1. **Verdict** (READY / READY, WITH GAPS / NOT READY) and the report's one-line summary.
2. **What I decided for you:** the defaults taken, one line each, plus "say if you want any changed".
3. **Needs your call** (if any): each with a recommended option, "Option A… Option B…".
4. **The PR link.** Merge when both `test-integrity` checks are green.

Don't paste the full report. It's committed in `.test-integrity/runs/<slug>/REPORT.md`.

## Verdicts
- **READY:** every rule passes, planted bugs in high-risk rules were caught, the canaries were honest, and the outside checks passed.
- **READY, WITH GAPS:** nothing broken, but something unproven, such as weak tests, a logged unfreeze, untried rules or surviving mutants.
- **NOT READY:** something failed. Don't open the PR as ready; say what's wrong.

## Limits (tell James only if he asks)
- An agent running code on the same machine can, with deliberate effort, fool local checks. What it can't fool from there:
  - **History check:** runs in CI with main's copy of the tool.
  - **Frozen tests:** run in CI on a fresh install, with canaries.
  - **Reviewer:** plants bugs instead of trusting green tests.
  These only stop a merge if both CI jobs are required on `main` (`ti protect` does that).
- The reviewer is the only layer that catches code that's wrong for inputs the tests never try. Never skip it on HIGH.
