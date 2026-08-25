# Test Oracle Rubric

## Purpose

Judge whether tests can detect realistic violations, not whether they execute
lines or mirror the implementation.

## Evidence Classes

### Strong semantic evidence

- **Behavioral:** supplies inputs and asserts the required observable outcome.
- **Boundary:** exercises auth, provider, database, filesystem, browser, or
  generated-artifact boundary that owns the risk.
- **State transition:** proves legal and illegal transitions, concurrency,
  retries, stale claims, and recovery.
- **Property-based:** generates boundary, duplicate, missing, ordering, and
  zero-denominator cases against an invariant.
- **Independent artifact:** parses, recalculates, renders, or opens output using
  a tool independent of the writer.
- **Disposable integration:** executes migrations or provider-compatible
  behavior in an isolated environment.

### Supporting evidence

- exact request or adapter call shape;
- schema decoder unit tests;
- snapshot of stable non-critical presentation;
- source-string checks that protect a narrow migration or config clause;
- cached formula values combined with independent recalculation elsewhere.

### Weak when used alone

- source text contains a token or SQL fragment;
- exact implementation formula string without semantic recalculation;
- cached workbook value from the same writer;
- mocked provider response shaped exactly like the adapter expects;
- snapshot with no state-specific assertions;
- console or diagnostic summary with no acceptance assertions;
- test count, line coverage, or successful build as proof of business behavior.

## Required Questions

For each material test, answer:

1. Which invariant does this test own?
2. What realistic production defect would make it fail?
3. Does it execute the layer that can violate the invariant?
4. Does the assertion measure the business outcome or only implementation
   structure?
5. Are missing, duplicate, zero, stale, concurrent, retry, and ambiguous cases
   represented where relevant?
6. Does a second independent tool verify generated or provider output?
7. Can the test pass when the feature is absent from a required output?

## Mutation Set

Where practical, temporarily or mentally test whether the suite catches:

- removal of a global gate;
- inversion of an enablement or ownership check;
- `null` or unknown converted to zero;
- target acknowledgement ignored;
- business key replaced with provider row ID;
- idempotency key changed or removed;
- claim-reference check removed;
- comparison threshold shifted across its boundary;
- one required output consumer disconnected;
- runtime dependency moved out of production closure;
- proof script excluded from typecheck or never executed;
- `FAIL` presentation styled as pass;
- documentation changed from local proof to production claim.

A surviving mutation is a test-quality finding or proof gap, not automatically
a product defect. Confirm the production mechanism separately.

## Generated Artifact Standard

For spreadsheets, PDFs, exports, or generated files, combine:

- deterministic bytes when required;
- independent structural parsing;
- formulas or references;
- semantic recalculation after representative edits;
- missing-value behavior;
- native chart/table/style presence;
- rendered visual inspection;
- target application compatibility where required;
- size, hash, and attachment/read-back integrity.

Do not treat the writer's cached values as proof that another application will
recalculate or display the same result.

## Migration Standard

Source-string assertions can guard clauses, but merge readiness for material
state machines requires parsing/execution in a disposable database plus
transition, RLS/grant, concurrency, and rollback/recovery evidence.

## Reporting Language

Use:

```text
Meaningful coverage:
Supporting-only coverage:
Missing counterexamples:
Surviving-mutation risks:
False-confidence claims:
```
