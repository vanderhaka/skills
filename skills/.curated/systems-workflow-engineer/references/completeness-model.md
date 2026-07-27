# Completeness Model

Use the twelve dimensions as a reasoning frame, not a feature checklist. A dimension is complete when all requirements made applicable by the system's scope are addressed or explicitly deferred.

At `FULL` and `STANDARD`, record a verdict for every dimension in a ledger (`DIM-01`…`DIM-12`, `APPLICABLE` or `NOT_APPLICABLE`, one-line rationale). At `LEAN`, use the same frame but record only materially applicable dimensions plus one bounded-scope rationale; do not manufacture twelve rows of `NOT_APPLICABLE` entries.

## 1. Destination and actors

Define the outcome, user groups, operators, administrators, external actors, role changes, and who owns each terminal decision.

Check: can each actor begin only authorised work and tell when it has ended?

## 2. Entry and exit conditions

Define triggers, prerequisites, invalid entry, successful completion, cancellation, expiry, rejection, archival, and other terminal outcomes.

Check: does every entry lead to a named terminal outcome?

## 3. Domain entities and ownership

Define entities, identifiers, relationships, tenant boundaries, creation authority, ownership transfer, retention, archival, and deletion.

Check: is every durable fact owned by one authoritative record?

## 4. States and transitions

Define legal states, transition commands, preconditions, atomic effects, forbidden transitions, history, and concurrency behaviour.

Check: can the system reject an illegal or stale transition without corrupting state?

## 5. Happy and alternate flows

Cover the primary journey plus optional branches, edits, backtracking, partial completion, bulk actions, and role handoffs.

Check: do alternate paths rejoin safely or terminate explicitly?

## 6. Failure and recovery

Cover validation failures, dependency failures, timeout, retry, duplicate requests, partial side effects, manual recovery, compensation, and irreversible failure.

Check: after each failure, are system truth, user guidance, and the next safe action known?

## 7. Permissions and abuse boundaries

Define authentication, authorisation, tenant isolation, sensitive actions, escalation, auditability, rate or misuse controls, and fail-closed behaviour.

Check: are permissions enforced at every state-changing boundary, not only in the interface?

## 8. Integrations and side effects

Define request and event contracts, ownership, idempotency, ordering, retries, webhooks, reconciliation, provider limits, and compensating actions.

Check: can repeated, late, missing, or contradictory external events be reconciled?

## 9. Data lifecycle and compliance

Define collection, purpose, accuracy, consent where applicable, access, export, retention, deletion, financial or regulatory records, and jurisdictional rules.

Check: can every material datum be explained from creation through disposal?

## 10. User communication and accessibility

Define input help, status visibility, validation messages, confirmations, notifications, accessible interaction, responsive behaviour, and recovery guidance.

Check: can the user understand current state, consequence, and next action without internal knowledge?

## 11. Observability and operations

Define structured events, metrics, traces, audit logs, alerts, support diagnostics, runbooks, backups, restore, deployment, rollback, and ownership.

Check: can an operator detect, diagnose, contain, and recover each critical failure?

## 12. Quality attributes and proof

Define security, privacy, reliability, performance, scale, maintainability, compatibility, test strategy, acceptance thresholds, and required proof surfaces.

Check: are important qualities measurable enough to reject an inadequate implementation?

## Cross-dimension closure test

For every flow, walk this chain:

```text
actor -> trigger -> precondition -> command -> transition -> data effect
      -> external effect -> user feedback -> operational signal -> terminal outcome
```

At each step, inspect permissions, failures, retries, duplicates, cancellation, and proof. Any unexplained link is a contract gap.

At each step also ask what was chosen rather than discovered. When a link only works because of a choice — a rounding direction, a winner of a race, a fail-open posture, a retention period — that choice is a `DEC-*`, whether or not anyone debated it. A link that reads as obvious is where assumed decisions hide most often, because obviousness is exactly what stops someone writing it down.

Walk the full chain for every flow that touches money, permissions, destructive actions, or external side effects. For the remaining flows, walk the happy path plus at least one failure path, and record which flows received the full walk so the sampling stays visible.
