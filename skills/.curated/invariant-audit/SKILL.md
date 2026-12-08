---
name: invariant-audit
description: "Prevent and verify cross-layer feature failures by tracing authoritative requirements through safety gates, side effects, state machines, business identities, generated artifacts, delivery outputs, tests, packaging, and completion claims. Use before risky implementation to create the invariant contract, and after implementation or before merge to independently falsify completeness and safety."
---

# Invariant Audit

## Outcome

Catch the class of defect where each file looks reasonable and tests are green,
but the complete system violates a business, safety, state, or evidence
contract.

Use the same skill at two different times:

- `prevent` defines what must remain true before implementation starts.
- `verify` independently tries to disprove completion after implementation.

Do not run the same reasoning twice. Prevention creates the contract and test
obligations. Verification reconstructs the contract from authority and checks
what actually shipped.

## Select One Mode

| Mode | Trigger | Mutation boundary | Required references |
| --- | --- | --- | --- |
| `prevent` | planning or starting work that crosses providers, persistence, jobs, flags, generated artifacts, business rules, delivery, or cleanup | may update only the canonical plan/decision artifact when planning changes are authorized; never production code or live state | [`prevent-mode.md`](references/prevent-mode.md), [`detectors.md`](references/detectors.md) |
| `verify` | built feature, branch, PR, fixed commit range, merge readiness, handoff, or completion claim | strictly read-only; no source edits, commits, provider mutation, deployment, scheduling, email, deletion, or secret inspection | [`verify-mode.md`](references/verify-mode.md), [`detectors.md`](references/detectors.md) |

Explicit `prevent` or `verify` wins. A request to plan/start/build risky work
defaults to `prevent`. A request to review/audit/prove/merge an existing change
defaults to `verify`.

Load [`test-oracle-rubric.md`](references/test-oracle-rubric.md) whenever tests,
proof commands, generated artifacts, migrations, or a green-suite claim are
material.

## Trigger Threshold

Use this skill when at least one material requirement crosses two or more of
these boundaries:

- environment or feature flags;
- auth, permissions, tenant, ownership, money, or legal state;
- third-party provider input or output;
- database, queue, filesystem, object storage, migration, or retention;
- scheduled route, webhook, retry, replay, concurrency, or idempotency;
- calculation, workbook, PDF, export, email, API response, UI, or audit log;
- build scripts, generated files, runtime dependencies, or deployment config;
- scope, decisions, plan, handoff, or production-readiness claims.

For a purely local low-risk change, use `safe-feature-slice` or `code-review`
without forcing this workflow.

## Authority And Truth

Establish precedence before judging code. Prefer, in order:

1. the user's current explicit request and prohibitions;
2. original business scope or public contract;
3. approved decisions and deliberate departures;
4. canonical plan and accepted blockers;
5. executable code and migrations;
6. behavioral tests and direct runtime evidence;
7. handoff, status, or completion claims.

A lower source cannot silently redefine a higher one. A documented deferral is
not automatically a defect. An undocumented omission, contradiction, unsafe
assumption, or falsely claimed completion is.

## Universal Invariants

- Every external side-effect path inherits every applicable global and local
  safety gate. A feature flag does not replace a repository-wide dry-run,
  authorization, ownership, or environment boundary.
- External mutation success requires target-specific acknowledgement or an
  independent read-back. No exception, HTTP success, or `error === null` alone
  is not proof when the provider can identify the affected object.
- Technical identity and business identity are checked separately. Database
  row IDs, provider IDs, business keys, filenames, hashes, recipients, and
  idempotency keys are not interchangeable.
- One canonical calculated result must reach every required representation.
  Workbook, email, UI, API, audit record, and docs must not drift or recalculate
  rules independently.
- Missing and unknown data remain missing or unknown. Do not convert them to
  zero, success, empty, deleted, sent, or unavailable-without-explanation.
- Tests must falsify the required outcome. Tests that match source strings,
  cached values, snapshots, mocks, or diagnostic logs are supporting evidence,
  not semantic proof by themselves.
- Every changed executable or operational command must be inside a real proof
  harness: typecheck, test, build, smoke command, disposable integration, or an
  explicit manual gate with stated consequence.
- Runtime imports must exist in the production dependency closure or have a
  proven bundling contract.
- Completion, deployment, scheduling, provider, migration, and production
  claims must state the exact evidence level. Preview is not production;
  composed is not persisted; persisted is not delivered; route existence is
  not scheduling; configured is not enabled.

## Deterministic Evidence Collector

When a Git worktree is available, run the bundled read-only collector before
manual reasoning:

```bash
python3 <skill-dir>/scripts/audit_repo.py \
  --repo . \
  --mode <prevent|verify> \
  [--base <base>] [--head <head>] \
  [--json-out /tmp/invariant-audit.json]
```

It records target integrity, changed files, risk surfaces, side-effect
candidates, observed gate tokens, environment-example drift, runtime imports
from development-only dependencies, executable harness coverage, weak test
oracle indicators, and evidence-heavy documentation claims. It never reads
secret-bearing `.env` files and never decides whether a heuristic is a defect.
Confirm every signal in authority and source.

If the collector cannot run, perform the equivalent checks manually and report
that the deterministic evidence is unavailable.

## Prevention Spine

1. Verify repository instructions, worktree state, existing plan/decisions, and
   the requested outcome.
2. Build the invariant ledger and boundary map using the prevention reference.
3. Identify every side-effect sink, required gate, acknowledgement, ambiguity
   path, business key, user-visible output, and completion claim.
4. Apply all applicable detector IDs from the catalogue.
5. Convert each hard invariant into at least one positive acceptance case and
   one realistic violating or recovery case.
6. Record the contract in the existing canonical plan. Do not create a second
   source of live feature truth.
7. Exit before production implementation unless the parent workflow explicitly
   continues into `safe-feature-slice` or `feature-orchestrator`.

Prevention is incomplete if a worker can implement the feature without knowing
what must be impossible, what proves a side effect, or which outputs must agree.

## Verification Spine

1. Freeze the repository, branch, base, head, merge base, and pre-verification
   worktree status. Report drift instead of reviewing a substitute target.
2. Reconstruct the invariant ledger from authority. Do not accept the
   prevention ledger, plan, tests, or handoff as proof by themselves.
3. Review every changed file and every reachable unchanged boundary needed to
   evaluate the complete flow.
4. Run the deterministic collector and the smallest useful non-live checks,
   then broader typecheck, lint, tests, build, smoke, artifact, and disposable
   integration checks required by risk.
5. Apply the detector catalogue and test-oracle rubric. Attempt to falsify each
   hard invariant, including bypass, ambiguity, retry, missing-data, duplicate,
   stale, concurrent, and partial-failure cases.
6. Compare worktree status after verification and disclose generated changes.
7. Return confirmed findings first, then requirement coverage, approved
   deferrals, safety/state verdict, test quality, remaining work, and exact
   command evidence.

Verification is incomplete when it relies only on the authoring model's plan,
worker reports, source-string tests, cached artifacts, or an unexecuted command
claim.

## Verdicts

- `PASS`: every in-scope hard invariant has fresh semantic evidence and no
  confirmed material defect.
- `PASS WITH FINDINGS`: no merge-blocking defect, but confirmed non-critical
  issues or explicit proof gaps remain.
- `FAIL`: a hard invariant is broken, a material requirement is missing, or a
  completion claim is materially false.
- `BLOCKED`: the fixed target or required safe evidence cannot be obtained.

Do not manufacture findings. State directly when no code defect is confirmed.

## Handoff Boundaries

- `safe-feature-slice` owns implementation of one accepted slice and should run
  `prevent` before risky work and `verify` before declaring it complete.
- `feature-orchestrator` owns the canonical graph and should use prevention at
  intake/graph planning and verification during final proof.
- `code-review` owns general correctness and structural review; use this skill
  as its specialist lane for cross-layer contract completeness.
- `launch-critical-sweep` owns the final catastrophic go-live decision.
- `issue-fix-strategy` prioritizes accepted findings.
- `cap` and `babysit` own commit, push, PR, and merge actions only when requested.

This skill never authorizes live probes, provider changes, migration
application, deletion, sending, deployment, scheduling, commit, or push.
