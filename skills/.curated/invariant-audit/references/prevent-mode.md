# Prevention Mode

## Purpose

Turn scope and decisions into an implementation contract before code makes a
wrong interpretation look inevitable.

## Invariant Ledger

Record every material requirement in the existing canonical plan using this
shape:

```text
Invariant ID:
Authority:
Requirement:
Classification: HARD | PROVISIONAL | DEFERRED | BLOCKED | OUT OF SCOPE
Previous behavior to preserve:
Unsafe or impossible outcome:
Source and trigger:
Canonical enforcement boundary:
Side-effect sink or durable transition:
Required gates:
Success acknowledgement or read-back:
Technical identity:
Business identity:
Required outputs that must agree:
Positive acceptance case:
Negative, ambiguity, retry, or recovery case:
Required proof level:
Owner / slice:
```

Do not collapse several unrelated invariants into one vague statement. Keep one
ID when the same rule must propagate across several outputs or layers.

## Boundary Map

Trace the feature as an ordered path rather than a changed-file list:

```text
authority
  -> configuration and gates
  -> actor / trigger / route
  -> source loading
  -> validation and completeness
  -> canonical calculation or state transition
  -> generated output
  -> persistence
  -> delivery or provider mutation
  -> retry / recovery / retention
  -> user-visible state
  -> documentation claim
```

For each transition, state what enters, what must be rejected, what proves
success, and what happens after ambiguity or partial failure.

## Side-Effect Matrix

Create one row per sink:

| Sink | Target identity | Required global gates | Required local gates | Auth/ownership | Acknowledgement | Ambiguous-result rule | Retry/idempotency rule |
| --- | --- | --- | --- | --- | --- | --- | --- |

Start from sinks and trace backwards. Searching only for existing gate names
misses new paths that never reference the gate.

## Output-Parity Matrix

For each calculated or classified result, list every required consumer:

| Canonical result | Workbook/export | Email/notification | UI/API | Durable audit | Docs/summary | Same value/version/digest? |
| --- | --- | --- | --- | --- | --- | --- |

If an output is deliberately deferred, record it explicitly. Do not let a
missing consumer masquerade as completion.

## Test Contract

Every hard invariant needs a test that fails for a realistic violation. Select
proof by mechanism:

- pure calculation: table and property cases, including zero and missing data;
- gate propagation: sink remains unreachable under every disabled/global gate;
- provider mutation: target-specific acknowledgement plus ambiguous-response
  recovery;
- state machine: legal transitions, lost claims, stale leases, duplicates,
  retries, terminal states, and partial failure;
- generated artifact: independent parser, formula semantics, recalculation,
  rendering, and missing-value behavior;
- output parity: same canonical result or version reaches each consumer;
- build harness: operational scripts execute in a temporary location and are
  typechecked or smoke-tested;
- documentation: completion claims are generated from or reconciled with
  command/provider evidence.

Do not write a test that merely reproduces the proposed implementation string.

## Planning Integration

Use the existing `plan.md` or equivalent canonical feature artifact. Add or
update concise sections for:

```text
Authority precedence
Invariant ledger
Boundary and side-effect map
Required proof matrix
Approved deferrals and blockers
```

Each implementation slice must name the invariant IDs it owns and the exact
acceptance checks that close them. A requirement with no owning slice is a
confirmed planning gap.

## Prevention Exit

Return `READY` only when:

- every material requirement is classified;
- every hard invariant has one canonical enforcement owner;
- every side-effect sink has gates, acknowledgement, ambiguity, and retry rules;
- business and technical identities are explicit;
- required outputs and parity are explicit;
- semantic positive and violating tests are named; and
- deferred or live work is attached to a precise blocker or later slice.

Return `BLOCKED` when an unresolved decision would change the contract. Return
`FAIL` when the plan silently omits or contradicts a hard requirement.

## Output

```text
Prevention verdict: READY | READY WITH BLOCKERS | BLOCKED | FAIL
Canonical plan: <path or chat-only>
Risk surfaces: <applicable boundaries>
Hard invariants: <count and IDs>
Provisional/deferred: <count and IDs>
Missing decisions: <exact blockers>
Required proof: <focused list>
Implementation routing: <safe-feature-slice | feature-orchestrator | stop>
```
