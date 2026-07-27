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

Give states positive business meanings; `STATE-*` IDs name states. Transitions carry their own `TRN-*` IDs in explicit tables:

```text
TRN-ID | From state | Command or event | Preconditions | Atomic effects | To state | Failure result
```

### State diagrams

At `FULL`, render each material entity state machine as a Mermaid diagram derived from the transition table. At `STANDARD`, render diagrams for stateful workflows where the visual improves lifecycle review. At `LEAN`, a compact transition table or flow description is sufficient. Whenever a diagram exists, the table is authoritative: regenerate the diagram whenever a state or transition changes; never hand-edit the diagram into disagreement.

```mermaid
stateDiagram-v2
    n1 : n1 · DRAFT (STATE-01)
    n2 : n2 · SENT (STATE-02)
    n3 : n3 · PAID (STATE-03)
    [*] --> n1
    n1 --> n2 : TRN-01 send
    n2 --> n3 : TRN-04 webhook fulfilment
```

Node aliases (`n1`, `n2`, …) exist so people can point at nodes quickly in conversation and reviews. Rules: the alias appears in the node's display text; every edge label starts with its `TRN-*` ID; aliases are append-only and never renumbered; when a workspace holds more than one diagram, give each diagram a one-letter prefix (`b1`, `d1`, …) so every alias stays unique workspace-wide.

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

### Invariants

```text
INV-ID:
Statement: ... must always / must never ...
Scope: entities, states, and flows it spans
Enforced at: the boundary or mechanism that guarantees it
Violation consequence:
Proof method:
```

An invariant holds across flows; a requirement obliges one behaviour. When a rule reads "at no point may X", record it as an invariant, not a requirement.

### Decision register

Every product or business choice that shapes the system gets a record. This register is the reason a reader can trust the contract: it is the complete list of what was chosen, by whom, and what breaks if the choice was wrong.

```text
DEC-ID:
Question: the choice, stated so someone could answer it in one sentence
Why it matters: the observable difference between the options
Options considered: the realistic alternatives, not a strawman
Chosen: the current answer, or `none yet`
Status: OPEN | ASSUMED | RESOLVED | DEFERRED
Decided by: user | assumed by skill | source (SRC-ID) | deferred with authority
Affects: REQ/INV/FLOW/STATE/TRN/PKT IDs that change if this answer changes
Cost to reverse later: cheap | migration | data loss | customer-visible | irreversible
Validation point: when an ASSUMED decision must be confirmed, or `none`
```

Statuses:

- `OPEN`: identified, unanswered, and nobody has assumed it. An `OPEN` decision that blocks an in-scope requirement must name the blocker.
- `ASSUMED`: you chose on the user's behalf to keep moving. Legitimate and expected — but it must appear in the completion response every run until confirmed.
- `RESOLVED`: the user affirmatively answered — in their request, in conversation, or in a durable project source you can cite. Only the user moves a decision here, and only by saying something. The user not mentioning a constraint is not an answer: "they never said sessions expire, so they don't" is resolution by omission wearing a `RESOLVED` badge. When your evidence is the user's silence rather than their words, the status is `ASSUMED`.
- `DEFERRED`: consciously out of scope for now, with the authority who agreed and the consequence of waiting.

An `ASSUMED` decision never silently becomes `RESOLVED` through time, repetition, or implementation. Building on an assumption does not confirm it.

### Where decisions hide — the seam ledger

Requirements are easy to enumerate because someone asks for them. Decisions go missing because nobody asks.

Prose reminders do not survive a long run. At `FULL` and `STANDARD`, `contract.md` carries a **seam ledger** with one row for every one of the thirteen seams. At `LEAN`, use the same seams as a reasoning frame but record only applicable seam decisions and one bounded-scope applicability note; the decision register remains mandatory.

```text
SEAM-01..SEAM-13 | SWEPT or NOT_APPLICABLE | DEC IDs produced, or a one-line rationale
```

For `FULL` and `STANDARD`, a seam with no row is unswept, not inapplicable. `SWEPT` with no `DEC-*` is legitimate only when the rationale says why this system genuinely forces no choice there — "not needed" is not a rationale. Build the ledger by walking every seam against the finished flows, not from memory of what you already wrote.

Most missed decisions in system work sit in one of these:

- `SEAM-01` **Authority:** who may do this, who may undo it, what an admin can do that an owner cannot, what happens to a record when its owner leaves.
- `SEAM-02` **Money:** rounding direction, currency and precision, who absorbs fees, tax inclusivity, partial payments, over-payment, what a refund does to the original record.
- `SEAM-03` **Partial delivery:** what happens when a unit of value is half-delivered — a session cut short, a job abandoned midway, an order shipped incomplete, a subscription cancelled mid-period. Is it charged, refunded, prorated, or written off, and who decides? Systems almost always model *delivered* and *not delivered* and quietly omit the state between them, so ask it as its own question rather than assuming the all-or-nothing model the happy path implies.
- `SEAM-04` **Prepaid value and dormancy:** whether credits, sessions, or balances bought upfront expire, and what happens to the money when they do. Prepaid value that quietly never expires is a decision; so is one that quietly does.
- `SEAM-05` **Transferability:** whether an entitlement can move — to another person, account, child, or product — and who authorises it. Kept separate from dormancy on purpose: a run that answers "do sessions expire?" will often consider the seam handled and never ask "can they be given to a sibling?", so bundling the two lets one silently absorb the other.
- `SEAM-06` **Time:** timezone of record, what "a day" means at a boundary, expiry versus grace period, whether a deadline is inclusive.
- `SEAM-07` **Identity and duplication:** what makes two records the same thing, whether duplicates are prevented or merged, what a retry means when the first attempt half-succeeded. Check human duplication as well as machine duplication — an operator marking the same thing done twice is as real as a webhook arriving twice, and is usually the one nobody models.
- `SEAM-08` **Deletion and retention:** soft or hard, what cascades, what survives for legal or audit reasons, what a user export must contain.
- `SEAM-09` **Failure posture:** fail open or closed, retry or surface, partial success or all-or-nothing, who is told and how quickly.
- `SEAM-10` **Concurrency:** who wins a simultaneous edit, whether stale writes are rejected or merged.
- `SEAM-11` **Visibility:** what each actor can see about others, what appears in audit history, what a notification reveals.
- `SEAM-12` **State edges:** whether a terminal state can be reopened, what happens to work in flight when a parent is cancelled, and whether rescheduling is a distinct path from cancel-and-rebook — they usually differ in who pays.
- `SEAM-13` **Scope edges:** what the system deliberately will not do, and what a user will therefore do manually.

At `FULL` and `STANDARD`, every seam gets a ledger row whether or not it produced a decision. At `LEAN`, every applicable seam decision must still be explicit, but impossible or irrelevant seams do not need empty rows.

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

When the table becomes unwieldy to edit reliably, keep one block per ID with the same fields instead — the fields are mandatory, the layout is not.

## Closure checks

Before freezing the contract, confirm:

- every requirement is sourced or is an explicit project decision;
- every flow references its states, invariants, side effects, and terminal outcomes;
- every transition belongs to at least one flow and proof method;
- every side effect has an owner, failure policy, idempotency rule, and reconciliation path where applicable;
- every in-scope coverage row has an implementation owner or accepted deferral;
- no evidence claim exceeds the surface actually inspected or tested.

Then run the decision closure check, which fails the freeze rather than producing a note:

- every `DEC-*` has a terminal status, or is `OPEN` with a named blocker and the work it blocks;
- every `DEC-*` names what it affects, and each ID it names resolves;
- every requirement or invariant whose wording would change under a different answer cites its `DEC-*`;
- at `FULL` and `STANDARD`, the seam ledger exists in `contract.md` and carries all thirteen rows, each `SWEPT` with its `DEC-*` IDs or `NOT_APPLICABLE` with a specific rationale; at `LEAN`, applicable seam decisions and the bounded-scope applicability note are present;
- every `ASSUMED` decision has a validation point and appears in the completion response;
- no decision was recorded as `RESOLVED` without the user actually answering it.

Walk the tier-appropriate seams once more against the finished flows before freezing. A decision found at this point is the check working; a decision found after the build is the failure this skill exists to prevent.
