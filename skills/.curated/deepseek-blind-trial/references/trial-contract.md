# Blind Trial Contract Templates

Write both sections before dispatch. Send only the Visible Contract to DeepSeek. Store this file outside the target project.

## Visible Contract

```markdown
# DeepSeek Blind Trial Contract — DBT-<slug>-<n>

## Objective

<One semantic outcome. State what users or callers can do after the change.>

## Project Context

- Project root: <absolute path>
- Read before editing: <exact repository instruction, implementation, caller, and public-test paths>
- Existing conventions: <specific patterns and helpers to reuse>
- Baseline status: <clean or exact pre-existing changed paths and relevant failures>

## Allowed Writes

- MAY EDIT: <exact project-relative path>
- MAY CREATE: <exact project-relative path, when applicable>
- Every other path is read-only.

## Required Behavior

<Complete input/state to output/effect contract. Required behavior must not be hidden merely to make the test harder.>

## Edge Cases

- <omitted, null, empty, malformed, unauthorized, stale, duplicate, or external-error cases that are actually applicable>

## Preserve

- <specific current behaviors and callers that must remain compatible>

## Forbidden

- No changes outside Allowed Writes.
- No dependencies, lockfile, configuration, environment, migration, generated-file, or git changes.
- No test weakening, skipped tests, suppressions, placeholder implementation, or unrelated cleanup.
- If the contract requires a write outside the allow-list, stop and report BLOCKED rather than improvising.

## Public Acceptance

- <observable requirement>
- <focused command and expected result>
- <broader regression command and baseline-aware expected result>

## Final Report

Return status, exact files changed, commands run with results, deviations, and remaining risks. Do not claim checks you did not run.
```

## Withheld Oracle

Do not send this section, its files, or its expected results to DeepSeek.

```markdown
# Withheld Oracle — DBT-<slug>-<n>

Written before dispatch: <timestamp>

## Hidden Cases

| ID | Setup/input | Expected output/effect | Failure detected |
|---|---|---|---|
| H1 | <case> | <exact expectation> | <plausible wrong implementation> |

## Regression Checks

- <previous behavior and independent way to prove it>

## Scope Checks

- Exact allowed paths: <list>
- Forbidden outcomes: <list>

## Quality Review Prompts

- Does the implementation follow the nearest established project pattern?
- Does it preserve caller and type contracts?
- Are errors and edge states handled without silent data loss or unsafe fallback?
- Is the change minimal and understandable without explanatory guesswork?

## Commands

- Public focused: <command>
- Broader baseline comparison: <command>
- Withheld verification-copy command: <command>
```

Hidden cases must derive from the visible behavior and plausible regression risks. Do not invent undisclosed product requirements and count them as failures.
