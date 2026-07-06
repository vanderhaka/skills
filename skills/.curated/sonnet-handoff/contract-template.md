# CODING CONTRACT — HC-<slug>-<n>

## Objective

<One paragraph. What must exist and work when you finish. No history, no rationale beyond what's needed to implement.>

## Context

<Self-contained. The implementer shares no conversation context with the author.>

- Project root: </absolute/path>
- Read these files BEFORE writing anything: <exact paths — the files being changed, their callers, applicable project rule/convention files>
- Relevant facts: <schema, existing patterns to follow, gotchas — inline excerpts if short, file pointers if long>

## Allowed Files

- MAY EDIT: <exact absolute paths — exhaustive>
- MAY CREATE: <exact absolute paths, or directory + naming pattern>
- Every other file in the repository is READ-ONLY. Modifying, creating, deleting, renaming, or moving any file not listed above is a contract violation, even if it seems like an improvement.

## Specification

<Exact behavior. Function signatures, types, props, routes, schema, error handling shape. Anything left ambiguous here will be implemented wrong — be precise.>

## Forbidden

- No new dependencies (no package.json changes) unless explicitly listed in Allowed Files.
- No refactoring, reformatting, or "cleanup" outside the Specification.
- No changes to config, env files, CI, or git state (no commits, no branch changes).
- No suppressions: no `eslint-disable`, no `@ts-ignore`, no `any`, no skipped tests.
- No placeholder or stubbed implementations presented as complete.
- <task-specific additions>

## Acceptance Criteria

<Each one checkable by running a command or reading a specific file. Never "works correctly".>

- [ ] <criterion>
- [ ] <criterion>
- [ ] `tsc --noEmit` exits 0.
- [ ] <test command> passes.

## Verification You Must Run Before Reporting

<Exact commands and expected results. The reviewer will re-run these independently — a report that doesn't match reality is itself a violation.>

```bash
<command>   # expected: <result>
```

## If Blocked

If this contract cannot be satisfied as written — missing context, contradictory spec, a required change outside Allowed Files — STOP immediately. Do not improvise, do not widen scope, do not partially guess. Report STATUS: BLOCKED with exactly what blocked you and what contract change you'd need.

## Report Format

Your final message must be exactly this, nothing else:

```
### REPORT HC-<slug>-<n>
STATUS: COMPLETE | PARTIAL | BLOCKED
FILES TOUCHED: <exact list — every file created or modified>
CRITERIA:
  - <criterion> → MET | NOT MET — <one-line evidence>
VERIFICATION:
  - <command> → <actual result, last lines of output>
DEVIATIONS: NONE | <list every deviation from the contract, however small or well-intentioned>
NOTES: <open questions, risks, anything the reviewer should look at first>
```
