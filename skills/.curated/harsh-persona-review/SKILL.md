---
name: harsh-persona-review
description: Harsh, adversarial UI/UX review where 15 persona subagents each drive the real running app (web in a browser, iOS in the simulator) and report what is broken, bad or confusing, with screenshot proof. Ends in an HTML report in plain English with a fix, or 2-3 fix options, for every issue. Use for "harsh persona review", "tear my app apart", "adversarial UX review", "15 persona review", or a request to have users really try the app and find what sucks.
---

# Harsh Persona Review

Fifteen very different people each use the real app, try to get real jobs done, and say bluntly where it fails them. Nothing is reported unless someone saw it happen on screen.

This is not `ux-persona-review`. There, one explorer gathers evidence and personas judge it secondhand. Here, **every persona drives the app themselves**, because a power user, a first-timer and a keyboard-only user hit different walls.

## Hard rules

- **No guessing.** A finding needs a screenshot (or exact console/network error) and the exact steps that caused it. Reading the code and predicting a problem is not a finding. If a persona could not reach a screen, that is "blocked", not a bug.
- **Harsh, not mean.** Say plainly when something is broken, ugly or confusing. No praise padding. But taste alone is not a finding: it has to stop someone, slow them, mislead them or make them distrust the app.
- **Plain simple English** in everything the user reads. Short sentences. No jargon. If a technical word is unavoidable, explain it in a few words.
- **Safe data only.** Local, dev, staging or simulator builds with test accounts. Never send real emails/SMS, never pay real money, never delete real data. If the only target is production, stop and ask.
- **Read-only on code.** This skill reports and suggests fixes. It does not edit the app unless the user asks afterwards.

## Phase 0 — Set up (you, the main agent)

1. **Find the app and platform.** Web (a URL or a dev server from `package.json`) or iOS (an Xcode project/workspace). If both exist, ask which, or do both if asked.
2. **Get it running.** Start the dev server or build for the simulator using the project's own tooling. Confirm it loads yourself before spawning anyone. A dead app means 15 agents report the same crash.
3. **Find test accounts and data** from seed files, fixtures, `.env.example`, README or tests. Never read real secrets. Some personas need more than one account, so look for:
   - a normal test login;
   - a second role (staff, admin or limited user), for Ahmed;
   - the account with the most data, for Helen;
   - a shared or invite link that works without sending a real email, for Leo.

   If there is a login wall and no test account, ask once; otherwise review the public parts and mark the rest blocked. A persona whose account or link doesn't exist is reported as blocked, not skipped silently.
4. **Map the jobs.** In 5-10 minutes of real use, list the app's main jobs (e.g. "sign up", "create a booking", "find last month's invoice"). Write them to `<run>/jobs.md`. Personas get these as goals, not click-by-click scripts.
5. **Pick the driving method and smoke-test it from a subagent.** Spawn one throwaway subagent that opens the app, takes one screenshot and saves it to disk. Only fan out once that works. If it fails, use the fallback in `references/driving-the-app.md` and say so in the report.
6. **Make the run folder:** `reports/harsh-persona-review/<YYYY-MM-DD-HHMM>/` in the project, with `evidence/` and `personas/` inside. Add `reports/harsh-persona-review/` to `.gitignore` if it isn't covered.

Read `references/driving-the-app.md` now for how each agent gets its own browser or simulator.

## Phase 1 — Fan out 15 personas

Read `references/personas.md`. Spawn all 15 persona subagents **in one message** so they run at the same time (iOS: see the device limit in `driving-the-app.md`). Use the `general-purpose` agent type; sonnet is fine for drivers.

Give each agent a complete brief, since it knows nothing else:

- Its persona card, copied in full from `references/personas.md`.
- How to reach the app: URL or simulator UDID, viewport/device, test login, and its own driving method from `driving-the-app.md`.
- The jobs list from `jobs.md`, plus the persona's own mission from its card.
- Its evidence folder: `<run>/evidence/<NN-slug>/`, and its output file: `<run>/personas/<NN-slug>.json`.
- The rules: the hard rules above, the screenshot rule (one screenshot at every problem, named `<step>-<short-name>.png`), stay in character, do not read other personas' files, do not edit code.
- The output format: copy the persona schema from `references/report-format.md`.
- A time budget: about 20 minutes of use. Try each job, then wander like that person would.

Tell each agent to finish with a one-line summary only. Its real output is the JSON file.

## Phase 2 — Try to knock findings down

Harsh reviews produce false alarms. Before anything reaches the report:

1. Read all 15 JSON files. Merge findings that are the same underlying problem, keeping every persona who hit it.
2. Spawn verifier subagents in parallel, grouping issues by area of the app. **Hard limits: at most 5 verifiers per run, and each stops after about 15 minutes.** Verify blockers and bad issues first. Each verifier's job is to **disprove** each issue: follow the steps on a fresh session, and mark it `confirmed`, `could not reproduce` or `only for <condition>`. They save a fresh screenshot for every confirmed issue.
3. Drop anything not reproduced. List it under "Could not reproduce" in the report, so nothing disappears silently.
4. Issues a verifier never reached when its limit ran out go under "Not verified" in the report, with their original persona evidence. Never present them as confirmed.

## Phase 3 — Work out fixes

For each confirmed issue, find where it lives in the code (search for the on-screen text, route or component) so the fix is concrete. Then write either:

- **one fix**, when the right answer is obvious, or
- **2-3 options** when there is a real trade-off. Each says what changes, rough effort (small / medium / large) and the downside. Mark which one you would pick and why, in one line.

Plain English. "Make the Save button say 'Save booking' and show a tick when it's done", not "add optimistic mutation feedback".

You may spread this over parallel subagents by area, at most 5. Do not edit any files in the app.

## Phase 4 — Build and publish the HTML report

1. Write the merged data to `<run>/report.json` in the report schema from `references/report-format.md`.
2. Build the page: `python3 <skill-dir>/scripts/build_report.py <run>/report.json <run>/report.html`. It embeds the screenshots, shrunk to keep the page small, so the page works on its own.
3. Load the `artifact-design` skill, then check the page in a browser at desktop and phone width. Fix anything broken in the page itself.
4. Publish it with the Artifact tool (icon: `search`) and give the user the link. Keep the local copy too.

## Phase 5 — Reply

Follow the user's reply layout. Lead with the verdict in one or two lines and the link. Then the top 3-5 issues, one line each. Say what was blocked or not covered. Offer to fix the top issues next; don't start.

Delete throwaway files (smoke-test screenshots, scratch scripts). Keep the run folder: it is the evidence.
