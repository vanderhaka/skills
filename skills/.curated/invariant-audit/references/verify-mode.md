# Verification Mode

## Purpose

Independently determine whether an implemented feature is correct, safe,
tested, complete, and honestly described against its authoritative contract.

## Target Integrity

Before source review, capture:

```text
repository root
branch or detached state
base ref and resolved SHA
head ref and resolved SHA
merge base
changed-file list
pre-verification git status
```

A named range is immutable review scope. If local HEAD, branch, merge base, or
worktree differs, report the drift. Never silently review a nearby branch or a
newer tip.

Record post-verification status and all generated files. Verification must not
repair failures.

## Independent Reconstruction

Rebuild the invariant ledger from original scope, current user instructions,
approved decisions, plans, public contracts, and repository rules. Then compare
it with the implementation and existing plan.

Do not copy the author's completion matrix and call it independent proof. A
prevention ledger is useful evidence, but verification must be capable of
finding that the ledger itself was wrong or incomplete.

## Verification Order

1. Read authority and repository instructions.
2. Review every changed file in the fixed range.
3. Trace reachable unchanged boundaries needed to evaluate each invariant.
4. Run `audit_repo.py` and inspect every signal.
5. Run focused semantic tests.
6. Run typecheck, lint, full non-live tests, build, executable proof commands,
   artifact checks, and disposable integrations required by risk.
7. Run live or production checks only with separate explicit authority.
8. Reconcile code, tests, outputs, state machines, and documentation claims.

## Coverage Statuses

Use only:

- `COVERED`: implementation and meaningful evidence satisfy the requirement.
- `PARTIAL`: some path or proof exists, but the complete requirement is not met.
- `DEFERRED BY DECISION`: authority deliberately postpones the item.
- `MISSING`: no valid implementation reaches the required outcome.
- `CANNOT VERIFY`: source or environment evidence is unavailable without
  pretending absence is success.

## Finding Bar

A confirmed finding must include:

```text
severity and concise title
invariant ID or authoritative requirement
exact file and line or runtime/state evidence
mechanism
user or business impact
why current tests do or do not catch it
minimal fix direction
proof needed after the fix
```

Keep hypotheses outside confirmed findings. Do not report preferences or tool
signals without a reproducible mechanism.

## Safety And State Review

For every external or durable path, verify:

- authorization and ownership before work;
- global and local gates before dependency initialization;
- input completeness and business-key uniqueness;
- immutable identity and conflict rejection;
- claim fencing, leases, retries, replays, and stale recovery;
- target-specific side-effect acknowledgement;
- ambiguous provider/database completion handling;
- legal state transitions and terminal immutability;
- missing-data behavior;
- private storage, RLS/grants, and least privilege;
- no activation, schedule, deployment, or live recipient outside authority.

## Test-Quality Review

Use the test-oracle rubric. State which tests are behavioral and which provide
only source, cached, mocked, snapshot, or diagnostic evidence. Attempt at least
one realistic mutation or counterexample for every P0/P1 candidate and every
central safety invariant when practical.

## Output Contract

Return one report in this order:

1. **Verdict:** `PASS`, `PASS WITH FINDINGS`, `FAIL`, or `BLOCKED`.
2. **Confirmed findings:** ordered by severity.
3. **Invariant coverage matrix.**
4. **Approved decisions and unexplained divergences.**
5. **Safety and state-machine verdict.**
6. **Test-quality assessment.**
7. **What remains before production:** defects, business decisions, external
   proof, optional future work.
8. **Verification evidence:** exact commands, results, and worktree status.
9. **Final recommendation:** merge-ready, fix-first, or correctly parked.

If no code defect is confirmed, say so directly. Never inflate the report to
look substantial.
