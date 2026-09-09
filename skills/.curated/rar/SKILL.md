---
name: rar
description: Review a named application flow or map a whole codebase, maintain a persistent coverage record and HTML decision checklist, and repair issues one at a time after confirming intended behaviour. Use for methodical review-and-fix work that must resume without repeating unchanged coverage and must defer ambiguous fixes.
---

# RAR

## Invocation

- `/rar direct <target>`: review the named flow, feature, or code area and its connected behaviour. Repair eligible issues within that scope.
- `/rar auto`: map the whole repository, then review each area and repair eligible issues.
- Without a mode, use `direct` and the target named in the request or active conversation. If no target is available, ask for the target before starting.
- A review-only request permits inspection, safe tests, and record updates, but no application changes.
- Use the existing authorization for commits, pushes, deployments, and external changes. This skill grants none of those actions by itself.

## Persistent record

Use the repository record already designated for this workflow. Otherwise use `docs/rar.md`. Reuse that file across runs and modes. Keep evidence files beside the repository's existing test artifacts; link them from the record. Exclude credentials and personal data. The Markdown record is the permanent, repository-owned source of truth across sessions and scope changes. Create it before review starts and update it as work proceeds. Retain all area IDs, findings, decisions, evidence and history. Keep a current status and resume point at the top so an earlier run cannot appear to be the latest result. The HTML report presents this record; chat messages, HTML and file hashes do not replace it. Keep both files in the repository for version control. Report whether they are untracked, committed or pushed; use existing release authority for Git actions.

Maintain these sections:

### Run

Record mode, target, exclusions, environment, date, branch, commit, initial working-tree changes, and the next area or issue to process.

### Coverage

Assign stable area IDs: `A001`, `A002`, and so on. Each area must name:

- User flow or supporting responsibility; roles, routes, and states in scope.
- Surfaces inspected, tested or changed, listed separately, plus required checks still pending or blocked. For each blocked check, record the specific missing resource or authority, the attempted check and the next action. A general “missing proof” label is not a blocker.
- Owned files and the shared boundaries it uses. A boundary is where one part calls, reads, writes, or hands work to another part.
- Analysis state: `not-reviewed`, `reviewed`, or `stale`.
- Test state: `not-tested`, `passed`, `failed`, `blocked`, or `stale`.
- What was inspected and tested, with commands, scenarios, results, evidence links, and untested cases.
- Evidence date, environment, commit, and SHA-256 hashes of the reviewed files, relevant dependencies, test configuration, and cited behaviour sources. Include uncommitted file contents.
- Linked finding IDs.

A passing test state applies only to the listed scenarios and environment. Record browser and viewport coverage separately. Code inspection is not runtime proof.

### Findings

Assign stable IDs: `F001`, `F002`, and so on. Retain IDs from imported reports and link them to the area IDs. Never reuse or renumber IDs.

For each finding record:

- State: `candidate`, `ready`, `in-progress`, `fixed`, `deferred`, `blocked`, or `dismissed`.
- Priority: `P1` for unauthorized data access, data loss, broken access or money rules, or a core task with no normal recovery; `P2` for incorrect results or substantial friction with a workaround; `P3` for minor copy or presentation defects.
- Affected user, trigger, observed result, expected result, and source evidence.
- Intended-behaviour authority, connected behaviour to preserve, proposed change, and verification checks.
- Changed files, before/after evidence, remaining gaps, and decision history.

Imported findings start as `candidate`. Prior proposed fixes are not approved behaviour.

### Deferred decisions

For each `deferred` finding, write:

- **What:** what happens now and what is unclear.
- **Where:** the screen or task where the user encounters it.
- **Why it matters:** the effect of choosing one behaviour over another.
- **Decision needed:** one concrete question, with the alternatives and their effects when known.
- **Who:** the affected role, only when it adds information.

Use short sentences and product terms. Explain technical terms when unavoidable. Keep file paths and debugging details in the linked finding, not in the decision question.

## Mandatory completion checklist and loop

Before review or repair, create a completion checklist in the permanent record. Derive it from the full authorized scope and intended user flows, not just known bugs or checks already run. Show its current state in the HTML report. On resume, reconcile the checklist with the original scope before continuing.

Each row must have a stable ID, the required behavior or handoff, role/state, acceptance condition, required proof layer (inspection, test, browser, persistence or external), status, and evidence. Record its worker ID, independent reviewer ID, review verdict, and reviewed file hashes. Use only `pending`, `in-progress`, `passed`, `failed`, `blocked`, `decision-needed` or `stale`. A row passes only when its acceptance condition is met with the required evidence on current contents and its independent adversarial review passes. Keep inspection, automated tests and browser proof separate. A test count is not coverage evidence for an untested flow.

Include setup and scope, every in-scope surface and connected handoff, relevant success and failure/recovery paths, permission/data boundaries, fresh-read or reload checks, regression preservation, report/decision controls and final evidence reconciliation. Choose concrete checks proportional to the actual scope. Do not invent unrelated work. Keep approved exclusions outside the required checklist and record their authority. Do not delete, weaken, reclassify or retroactively exclude a required row merely because its proof is missing. Only explicit user scope changes can remove required work; retain the change history.

Execute this loop until the entire required checklist passes:

1. Select the next unfinished row that can proceed. Assign a worker subagent under the mandatory delegation rules below. Have it inspect intended behavior and connected boundaries. Apply the existing finding/repair gates before changing code.
2. Have the worker complete the check or one confirmed repair and retest affected rows. Mark invalidated evidence `stale`. Wait for the worker to finish before starting the independent adversarial review.
3. Run the independent adversarial review below. Resolve its findings through the worker and repeat the review until it passes or the row needs a decision or resource. Record the result and exact evidence. Update the checklist and HTML before moving to the next row.
4. Skip a row that needs a user decision for now. Mark it `decision-needed`, retain a plain-language question, and continue all independent rows. A deferred decision is unfinished work, never a pass. Handle a real external blocker the same way with `blocked` and the precise missing resource or authority.
5. Rescan the entire checklist against the authorized scope. Add missed requirements and newly discovered connected checks. Repeat while any row can proceed. Do not stop because known bugs are fixed, a suite is green, or enough time has elapsed.

Before any completion claim, obtain the final independent completion audit below. **Never claim done, complete, finished, or equivalent unless every required row is `passed`, the finding completion rules hold, and the final independent audit passes.** Do not use qualifiers such as “complete for recorded coverage” to bypass unfinished scope. If only blocked or decision-needed rows remain, report `partial` or `blocked`, list them and the next action, and keep the checklist. Do not loop pointlessly or invent approval; resume those rows when the missing input arrives. A final answer must state passed/total checklist rows and every unfinished row. Document deletion is a separate approval step after this gate; it does not require inventing permission to delete.

### Mandatory subagents and independent review

Apply this sequence to every required checklist row in both modes, including review-only runs: **worker subagent → independent adversarial reviewer → coordinator records the result**. The coordinator owns scope, scheduling, integration, and the permanent record. It cannot substitute its own work or review for either subagent stage.

For review-only runs, define row acceptance as completion of the required inspection and verification. Record a separate product outcome: `passed`, `failed`, or `not-verified`. A confirmed product defect can remain `ready` after independent review. This satisfies the finding gate only for a review-only run. After the final audit passes, use the status **review completed with unresolved defects**, never completed repair or passing product behaviour. Missing required review evidence still prevents the row from passing.

- **Worker:** Assign one row per task. Supply the row ID, acceptance condition, intended-behaviour sources, proof layers, relevant context, and exact write boundaries. Require the worker to preserve other work and return changed files, commands, results, evidence links, final file hashes, and unresolved gaps. A worker can handle later rows in separate tasks. Existing repair and authorization gates still apply.
- **Adversarial reviewer:** Start a separate subagent only after the worker finishes. Use a fresh context without the worker's conversation history. Supply the requirement, final files or diff, and evidence locations. The reviewer must inspect the actual result and try to disprove completion. It must check the acceptance condition, required proof layers, preserved behaviour, and evidence freshness. It must run focused checks where needed. A worker summary or passing test count alone is insufficient. The reviewer is read-only and returns `pass` or `fail`, with exact evidence and any unmet conditions. It must not have implemented the row it reviews.
- **Failed review:** Mark the row `failed`. Return the findings to the worker and use `in-progress` during repair and pending review. After changes, repeat the independent review on the new contents. Mark affected prior evidence and review verdicts stale. A missing resource or unresolved decision uses the existing `blocked` or `decision-needed` path; continue independent rows.
- **Shared state:** Keep repairs serial under the existing one-issue rule. Review stable contents while their worker is idle. Give the coordinator sole write ownership of the permanent record and HTML report. For rows that require report changes, the worker supplies a patch for the coordinator to apply before review. Serialize checks that mutate shared test data.
- **Unavailable subagents:** Record the missing capability as a blocker. Continue independent setup and record work. Mark rows without the required worker or review `blocked`.

Prepare substantive record and report updates before each review. Save the exact raw reviewer output once as a new immutable evidence file and record its hash. This receipt write is permitted after review and does not invalidate it. After approval, the coordinator may transcribe only its identity, date, exact verdict, and evidence references. Compute status/count fields from current row states, current hashes, blockers, and review verdicts. A stale, failed, or blocked state overrides an earlier passing verdict. Preserve the verdict's meaning and scope. Record hashes before and after this metadata update and inspect the diff to confirm that only those fields changed. These metadata writes do not invalidate the review. Changes to acceptance conditions, findings, decisions, evidence contents, or report controls make affected rows and any final audit stale. Repeat the affected item reviews and final audit before claiming completion.

### Final independent completion audit

After all required rows and finding gates pass, start one new subagent that has not worked on or reviewed this run. Use a fresh context. Give it the original authorized scope, recorded scope changes, permanent record, HTML report, and evidence locations.

Keep this audit brief and read-only. It must reconcile the full scope against every required row, check that each row has worker evidence and an independent passing review on current contents, and check that all findings satisfy the completion rules. It must check for omitted handoffs, unresolved decisions, blockers, stale evidence, and unsupported completion claims. It can use focused spot checks instead of rerunning every test, but must examine every row's status and evidence references.

Record the auditor ID, date, verdict, and evidence in the permanent record. Show the verdict in the HTML report. Apply the same metadata-only update and hash/diff check after the audit. If the audit fails, return each gap to the item loop and add missed rows where needed. Mark rows stale when their acceptance or evidence depended on an omitted requirement. Repeat the final audit after those rows pass. The coordinator can claim completion only after this audit passes.

## HTML report and persistent decisions

Always create or update a self-contained HTML report, including review-only, blocked, partial, and no-finding runs. Use the existing RAR report path, or `docs/rar.html` beside `docs/rar.md`. Reuse this path across runs. Show the target, coverage, verified fixes, test gaps, and an active decision checklist. Link evidence and the permanent record. Open the report when the environment supports file previews, and link it in the final answer.

### Verified fix summaries

Add a **What RAR fixed** section with counts and one collapsed, expandable entry per verified fix. Use native HTML `details` and `summary` elements. Show a plain-language outcome in each summary. Label each fix **Fixed automatically** when no new user decision was needed, or **Fixed after your decision** when a user answer resolved ambiguity. These labels apply in both direct and auto mode.

Inside each entry, explain **Problem**, **Change**, **What this means**, and **Checks**. Use short sentences and familiar product terms. State the relevant behaviour preserved and the limits of verification. Include the finding ID and an evidence link. Keep code details in the permanent record. Put confirmed behaviour that required no application change in a separate **Confirmed behaviour kept** section. Count only verified fixes as fixed.

### Decision checklist

- Give each decision a stable ID tied to its finding, such as `F003-D01`. Show its question, alternatives, effects, current selection, and work status. Use labelled checkboxes. For mutually exclusive choices, allow only one checked choice per question. Start unanswered decisions unchecked. Provide a notes field for a different answer.
- Save checkbox selections and notes on change. Use browser local storage with a key scoped to the repository and record identity. Restore them on reload. Keep the same IDs when updating the report; preserve open decisions across runs and scope changes.
- Include **Save decisions** and **Load decisions** controls for a portable JSON file containing the record identity, decision IDs, question revisions, selections, and notes. Explain that browser saves stay in that browser. If local storage fails, show the failure and keep the export available. Never display a saved confirmation before saving succeeds.
- Before acting on a decision, read the user's saved export or inspect the saved checklist through the browser. Regenerating HTML alone does not read browser state. Check the record identity and question revision. If a question changes, retain its previous answer as history and ask for a new choice. Do not silently apply an old answer to a new question.
- Record each confirmed answer and its date in the permanent record. Return the linked finding to `candidate` and repeat the behaviour check. A selection records intended behaviour; it does not prove implementation or grant permission for a separate restricted action.

### Completion and cleanup

Keep answered decisions visible while their work is pending, blocked, or unverified. Show work status separately from the user's choice. Remove a decision from the active checklist only after its related work passes the required checks, or the user explicitly withdraws it. Record the outcome and evidence in the permanent record first. A `deferred`, `blocked`, or review-only `ready` finding is not completed work.

On the next report update, remove completed decision controls and their active saved state. Preserve unrelated and unresolved decisions. When none remain, show **No open decisions** and the current completion-checklist status. No open decisions does not mean the required work is complete. Keep the HTML report, permanent coverage record, and evidence during the run. Checklist cleanup removes finished controls. Document deletion follows the approval step below. A finished review with deferred decisions must keep its checklist.

Before delivery, verify selection, reload persistence, export/import, and cleanup with an open decision and a completed decision. Check that updating the report preserves the open answer. Escape inserted text and treat imported notes as data. Use a local report without external scripts or network submissions.

## Graft setup

Graft is required in both modes. Complete this setup after reading repository instructions and before mapping or reviewing code.

1. Confirm the target repository root. Run all Graft commands from that directory with `.` as the repository argument. Use MCP tools only when their configured repository matches this root; otherwise use the CLI.
2. Run `graft --version`. If the command is missing, install the official CLI with `npm install -g @nanonets/graft`, then verify the command. If installation fails, use the [official setup instructions](https://github.com/trailhq/Graft#quick-start) to resolve the actual error. Preserve any working installation.
3. Run `graft check . --json`. Treat an absent or null `graph` result as a missing structural graph. If the structural graph is missing or stale, run `graft build --no-gitignore --no-ignore .`, then repeat the check. For the JSON result, require `graph.ok: true` and `graph.missing: false`. Missing concept summaries (`context.missing`) or pending summaries do not require a deep build. Use the local structural build; run `--deep` only when the user requests it.
4. Run `graft map .` and confirm its files belong to the target repository. Record setup results, indexed scope, and unsupported or excluded files in the Run section. Check the graph scope against the required coverage; use source inspection for files Graft cannot index.
5. Recheck freshness after code changes and before using the graph again. Rebuild only when missing or stale. Graft freshness does not replace the coverage hashes or tests.

If Graft cannot be installed, built, or queried, record the setup failure as a tooling blocker. Continue independent requirements and record work, but keep code review and repairs blocked until setup succeeds. Never silently replace a failed Graft setup with a search-only review.

## Resume and map

1. Read the record, existing HTML report, saved decisions, repository instructions, relevant product requirements, and current Git state. Preserve unrelated changes.
2. Compare recorded hashes, requirements, and test environment with the current state. Review diffs for changed files. Mark affected areas and their dependent scenarios `stale`; retain unrelated coverage. If dependency scope is unknown, mark all consumers of that boundary stale and trace them before changing it.
3. Reopen a fixed finding only when a change or new evidence affects its verified behaviour. Preserve its previous evidence. Revisit deferred findings only when new requirements or evidence can resolve the recorded question. Record each user decision with its date, return the finding to `candidate`, and repeat the behaviour check.
4. In `direct`, inventory every application surface that supports the named flow before repairs begin. Include relevant screens, actions, roles, APIs, background jobs, data boundaries and external integrations. A full customer journey includes its handoffs through account access, setup, payment, operations and delivery where the product supports them. Assign each surface to a stable area and list its required checks. Include representative success, failure/recovery and fresh-read checks. Choose devices and inputs by risk; exhaustive combinations are not required. External services remain in scope even when credentials or action authority are unavailable. Mark those checks blocked with the specific reason and continue available checks. Record unrelated discoveries without expanding repair scope.
5. In `auto`, inventory all project-owned source, routes, entry points, background jobs, data models, migrations, configuration, and tests. Group them by flow or supporting responsibility. Assign every owned file to an area before repairs begin. Record exclusions for generated, vendored, dependency, and build-output files.
6. Use the verified Graft graph for code mapping, symbol search, and dependency tracing. Confirm relevant call sites in source before relying on inferred graph edges. Supplement incomplete results with repository search and record the coverage gap.
7. Review stale areas first, then unreviewed areas. Within each group, prioritize access control, data or money changes, and core user tasks. Keep the resulting area order in the record.

## Confirm behaviour before editing

For each area, reproduce findings and inspect their connected boundaries. Record available findings before starting repairs. Process findings by priority, then ID. Finish one issue before starting another.

A finding becomes `ready` only when all of these are recorded:

1. A reproducible failure or direct source evidence of a specific incorrect result.
2. The expected behaviour, supported by a current explicit user instruction or an adopted project requirement, contract, or decision. Cite its location. Code, tests, and current screens describe existing behaviour; they do not alone authorize a business-rule change.
3. The exact intended change and the existing behaviour that must remain at each affected boundary, including callers, roles, data writes, and failure paths.
4. A scoped fix and executable checks for the original issue and the connected behaviour. Record baseline results before editing.

If any unresolved question affects expected behaviour, scope, connected behaviour, or safe verification, set the finding to `deferred`, write its decision question, and continue. An explicitly superseded requirement is not an unresolved conflict. Never choose a business rule by guessing or by counting agreeing sources.

If intent is clear but credentials, tooling, authorization, or a test environment are missing, set the finding to `blocked` and record the missing requirement. Continue with independent work. If evidence disproves the finding, set it to `dismissed` and record why.

## Repair and verify

For each `ready` finding:

1. Set it to `in-progress`. Record the exact files and checks for this issue.
2. Make the smallest complete change. Keep unrelated cleanup and other fixes out of the change.
3. Add a regression check for changed logic. For a copy or layout-only fix, use a repeatable rendered check instead of a test that merely matches implementation text.
4. Run the original reproduction, the new or existing focused checks, and the checks for affected boundaries. Use disposable local or approved test data for mutations.
5. For a user flow, verify success, the relevant failure/recovery path, and the result after a fresh read or reload. Capture fresh screenshots for UI claims. Verify role-sensitive actions at the server boundary. Keep local, deployed, and external-service proof separate.
6. If the fix causes a regression, keep working on this issue. If it cannot be repaired without ambiguity or unavailable proof, reverse only this issue's changes and mark it `deferred` or `blocked`. Preserve all pre-existing work. If those changes cannot be separated safely, record the remaining diff and block dependent work; continue only with independent areas.
7. Set the finding to `fixed` only when all recorded checks pass on the final file contents. Record results and new hashes. Refresh coverage for scenarios retested on those contents. Mark other affected coverage stale.
8. Save the record and update the HTML checklist before starting the next finding. Record baseline failures separately; never change expected results just to make checks pass.

## Completion

A repair run is complete only when every required completion-checklist row is `passed`, every in-scope surface is reviewed, all required checks pass on the final contents, no affected coverage remains stale, every finding is `fixed` or `dismissed`, and the final independent completion audit passes. A review-only run uses the same coverage and independent-review criteria but can leave eligible findings `ready`. Continue available checks even when no bug was found. Passing component or database tests does not complete an untested browser or external-service handoff.

If required checks remain untested, failed or blocked, or a decision remains deferred, report the run as partial or blocked. Record the exact resume point and what resolves each gap. An explicit user exclusion can narrow the required checks; record it. Naming a gap does not remove it from scope or complete it.

Finish with coverage completed, fixes verified, unresolved failures or test gaps, and the deferred decision questions. Link the HTML report and the record. Apply checklist cleanup only to completed work; keep unresolved decisions available. State the overall run status separately from individual fixes and passing checks. Link the permanent record prominently in the report and final answer, including its Git persistence status.


## Document cleanup approval

After a surface or run is complete and its decisions are resolved, ask the user whether to delete the documents created for that work, except `docs/rar.md` (or the designated permanent RAR record). This question is required in direct and auto mode. If no documents are eligible, state that no document cleanup is needed.

Before asking, list the exact deletion candidates. Include the HTML report and temporary review documents or decision exports created for the completed work. Keep documents that support other unfinished work. Keep pre-existing project documentation, source files, tests and raw test evidence outside this cleanup scope.

First consolidate decisions, findings, coverage, verification results and resume information into the permanent record. Replace links to deletion candidates with the required information or retained evidence links. Always preserve the permanent record.

Ask for approval of the listed files. Wait for the answer before deleting them. If approved, delete only those files, verify the result and record the cleanup in the permanent record. If declined, keep them. After approved deletion, link the permanent record in the final answer; recreate the HTML report only when a new review starts.
