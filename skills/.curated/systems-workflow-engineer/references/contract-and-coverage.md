# Contract and Coverage

The contract is normative: it states what the selected system must do. The coverage ledger is evidential: it states what is implemented and proven. Keep them separate so an incomplete implementation cannot silently weaken the requirement.

## `domain.md`

Record:

1. ubiquitous terms and definitions;
2. actors, roles, tenant boundaries, and authority;
3. entities, identifiers, relationships, and ownership;
4. state machines and transition rules;
5. invariants that must remain true across flows;
6. external systems and authoritative data boundaries;
7. important commands, events, and side effects.

Give states positive business meanings. Use explicit transition tables:

```text
STATE-ID | From | Command or event | Preconditions | Atomic effects | To | Failure result
```

## `contract.md`

Start with the accepted destination, applicability profile, scope, exclusions, and evidence required. Then maintain:

### Atomic requirements

```text
REQ-ID:
Statement: The system shall ...
Rationale and source:
Applies to:
Acceptance threshold:
Failure consequence:
```

Each requirement expresses one observable obligation. Separate functional behaviour from quality thresholds when they can fail independently.

### End-to-end flows

```text
FLOW-ID and name:
Purpose and terminal outcome:
Actors and authority:
Trigger and entry conditions:
Nominal steps:
State transitions:
Data and external side effects:
Alternate paths:
Failure, timeout, retry, duplicate, and recovery paths:
Cancellation or reversal:
User feedback and notifications:
Operational signals:
Requirements and invariants covered:
```

### Terminal outcome matrix

For each selected capability, list success, partial success, cancellation, expiry, rejection, duplicate, dependency failure, and irreversible outcomes that apply. Every cell links to a flow or an explicit `NOT_APPLICABLE` rationale.

### Policies and quality thresholds

Capture permissions, invariant rules, compliance duties, accessibility, reliability, performance, retention, observability, recovery targets, and compatibility. Express thresholds so they can be tested.

## `coverage.md`

Use one row per requirement or invariant:

```text
ID | Flow/state/entity | Contract source | Implementation owner | Implementation state
   | Evidence status | Evidence reference | Test/proof method | Packet | Notes
```

Implementation states:

- `NOT_STARTED`
- `IN_PROGRESS`
- `DONE`
- `BLOCKED`
- `DEFERRED`

Evidence statuses:

- `PROVEN`: direct evidence satisfies the requirement at the required surface;
- `PARTIAL`: some required cases or surfaces are evidenced;
- `MISSING`: required behaviour or proof is absent;
- `CONTRADICTED`: observed behaviour conflicts with the contract or another source;
- `UNKNOWN`: available evidence cannot determine the result;
- `OUT_OF_SCOPE`: excluded by the accepted boundary with a rationale.

A design plan leaves unbuilt requirements `MISSING`. `DONE` is an implementation claim, not proof. Each in-scope row has one accountable implementation owner; shared tests or integration packets can support it without splitting accountability.

## Closure checks

Before freezing the contract, confirm:

- every requirement is sourced or is an explicit project decision;
- every flow references its states, invariants, side effects, and terminal outcomes;
- every transition belongs to at least one flow and proof method;
- every side effect has an owner, failure policy, idempotency rule, and reconciliation path where applicable;
- every in-scope coverage row has an implementation owner or accepted deferral;
- no evidence claim exceeds the surface actually inspected or tested.
