# Worked Example

One filled-in record of each type, drawn from a single small system: **invoice payment via Stripe Checkout with webhook fulfilment**. These calibrate fidelity — the level of precision each record type deserves — not content to copy. Your records must come from your system's own research and evidence.

## Depth tier record (`contract.md` header)

```text
Mode: DESIGN (user asked for a build-ready spec; no implementation authorised)
Depth: FULL — real money movement; complete decision, seam, lifecycle, evidence, and report contracts apply even with one provider.
```

## Dimension ledger excerpt (`research.md`)

```text
DIM-06 | APPLICABLE     | Webhook retries and duplicate delivery are Stripe-documented behaviour; fulfilment must tolerate them.
DIM-09 | APPLICABLE     | Payment records carry tax obligations; 7-year retention per AU requirements.
DIM-10 | NOT_APPLICABLE | Internal finance tool; the two operators sit next to each other — no notification surface beyond the dashboard.
```

Note the `NOT_APPLICABLE` rationale is specific enough to challenge. "Not needed" would not be.

## Source record (`research.md`)

```text
SRC-003:
Claim: Stripe retries failed webhook deliveries for up to 3 days with exponential backoff; duplicate delivery is expected behaviour.
Source title and publisher: "Webhook delivery and retries", Stripe Docs
Direct URL or project path: https://docs.stripe.com/webhooks#retries
Published or updated date, when available: not versioned; retrieved copy saved
Retrieved date: 2026-07-22
Applicability: all webhook-driven fulfilment in this system
Contract effect: REQ-004 (idempotent fulfilment), INV-002 (no double fulfilment)
Confidence: HIGH
Conflicts or caveats: retry window differs in test mode (a few hours, 3 retries)
```

## States and one transition (`domain.md`)

```text
States for Invoice: STATE-01 DRAFT, STATE-02 SENT, STATE-03 PAID, STATE-04 EXPIRED, STATE-05 VOID

TRN-04 | STATE-02 SENT | checkout.session.completed webhook, signature verified, payment_status=paid
       | invoice not already PAID; event.id not in webhook_events
       | mark invoice PAID; record payment row; insert event.id into webhook_events
       | STATE-03 PAID
       | on any step failing: no partial write — transaction rolls back, webhook returns 500 for retry
```

## State diagram (`domain.md`)

Derived from the full transition table (only TRN-04 is excerpted above). `n3` is the quick handle for `STATE-03 PAID` in reviews — "does n3 have a refund exit?" is a complete, answerable question.

```mermaid
stateDiagram-v2
    n1 : n1 · DRAFT (STATE-01)
    n2 : n2 · SENT (STATE-02)
    n3 : n3 · PAID (STATE-03)
    n4 : n4 · EXPIRED (STATE-04)
    n5 : n5 · VOID (STATE-05)
    [*] --> n1
    n1 --> n2 : TRN-01 send invoice
    n2 --> n3 : TRN-04 webhook fulfilment
    n2 --> n4 : TRN-05 checkout expiry
    n2 --> n5 : TRN-06 operator void
    n3 --> [*]
    n4 --> [*]
    n5 --> [*]
```

## Decision records (`contract.md`)

One the user answered, and one assumed on their behalf. The assumed record is the more important pattern: nobody asked this question, and it would have surfaced as a bug months later.

```text
DEC-02:
Question: Are partial payments against a single invoice in scope?
Why it matters: partial payments change the state machine (a PARTIALLY_PAID state), the fulfilment rule, and every "is it paid" query in the system.
Options considered: full payment only; partial payments with running balance; full payment now, partials later behind a flag.
Chosen: none yet
Status: OPEN
Decided by: user — asked, not yet answered
Affects: STATE-03, TRN-04, REQ-004, INV-002, FLOW-02, PKT-01, PKT-03
Cost to reverse later: migration — adding a balance column and backfilling paid invoices
Validation point: none — must be answered before PKT-01 freezes the schema
```

```text
DEC-07:
Question: When Stripe reports an amount that differs from the invoice total, which one wins?
Why it matters: determines whether the invoice is marked PAID, left SENT, or flagged for review, and whether finance reconciles against our number or Stripe's.
Options considered: Stripe is authoritative; invoice is authoritative and mismatch blocks fulfilment; fulfil and flag for manual review.
Chosen: invoice is authoritative — a mismatch blocks fulfilment and raises an operational signal rather than silently accepting a wrong amount.
Status: ASSUMED
Decided by: assumed by skill — no user input; chosen because silently accepting a mismatch loses money invisibly, which is the worst failure of the three.
Affects: REQ-004, INV-002, TRN-04, PKT-03
Cost to reverse later: cheap — one guard and its test
Validation point: confirm with the operator before PKT-03 is built; a business that accepts partial card capture would want the opposite.
```

Nobody asked DEC-07. It emerged from walking the closure chain at the external-effect step and asking what was chosen rather than discovered. That is the sweep working.

## Atomic requirement (`contract.md`)

```text
REQ-004:
Statement: The system shall fulfil an invoice at most once per Stripe payment, regardless of how many times the corresponding webhook event is delivered.
Rationale and source: SRC-003; duplicate delivery is documented Stripe behaviour, and double fulfilment double-books revenue.
Applies to: FLOW-02 (pay invoice), TRN-04
Acceptance threshold: replaying the same checkout.session.completed event 5 times yields exactly one payment row and one state change.
Failure consequence: revenue double-count; client double-charged in records; manual reconciliation.
```

## Invariant (`contract.md`)

```text
INV-002:
Statement: An invoice must never have more than one recorded fulfilment.
Scope: Invoice, Payment; all flows that can write a payment row.
Enforced at: unique constraint on payments.stripe_payment_intent_id, plus webhook_events dedup before processing.
Violation consequence: financial records diverge from Stripe; trust and reconciliation failure.
Proof method: duplicate-replay test at LOCAL_TEST; unique-violation handling observed at INTEGRATION.
```

## Flow (compact form, `contract.md`)

```text
FLOW-02: Pay invoice
Purpose and terminal outcome: client pays a SENT invoice; invoice ends PAID (or SENT on failure, EXPIRED on timeout).
Actors and authority: client (pays); system (fulfils); operator (views result).
Trigger and entry conditions: client opens checkout link for a SENT, unexpired invoice.
Nominal steps: create checkout session (idempotency key `checkout_{invoiceId}`) -> client pays -> webhook verified -> TRN-04.
State transitions: TRN-04.
Data and external side effects: payment row; Stripe session + payment intent.
Alternate paths: client abandons -> session expires after 24h -> invoice stays SENT (checkout.session.expired noted).
Failure, timeout, retry, duplicate, and recovery paths: card declined -> Stripe retries UI-side, no state change; duplicate webhook -> dedup per REQ-004; webhook handler down -> Stripe retries <=3 days (SRC-003).
Cancellation or reversal: refund flow is FLOW-03; voiding a SENT invoice is TRN-06.
User feedback and notifications: success page; operator dashboard state chip.
Operational signals: structured log per webhook event with event.id, invoice id, outcome.
Requirements and invariants covered: REQ-003, REQ-004, INV-002.
```

## Coverage rows (`coverage.md`)

In `DESIGN`, before any build:

```text
REQ-004 | FLOW-02, TRN-04 | SRC-003 | PKT-03 | NOT_STARTED | MISSING | none | duplicate-replay test (LOCAL_TEST) | PKT-03 | —
```

The same row after a `REPAIR` run proved it:

```text
REQ-004 | FLOW-02, TRN-04 | SRC-003 | PKT-03 | DONE | PROVEN | verification.md 2026-07-22 run 2 | duplicate-replay test (LOCAL_TEST) | PKT-03 | replay x5 -> 1 payment row
```

`DONE` alone would not move `MISSING` to `PROVEN`; the verification run did.

## Builder packet (compact, `builder-packets/PKT-03-webhook-fulfilment.md`)

```text
# PKT-03: Webhook fulfilment is idempotent and verified

## Outcome
checkout.session.completed fulfils an invoice exactly once, with signature verification, surviving duplicate and out-of-order delivery.

## Contract ownership
REQ-003, REQ-004, INV-002; TRN-04. Acceptance: replay x5 -> one payment row; unsigned payload -> 400, no write.

## Dependencies and inputs
PKT-01 (schema: invoices, payments, webhook_events — unique on stripe_payment_intent_id) is VERIFIED.

## Current project evidence
src/app/api/webhooks/stripe/route.ts exists, parses JSON body (defect: breaks signature verification); no webhook_events table usage.

## File and component ownership
src/app/api/webhooks/stripe/route.ts; src/lib/services/fulfilment.ts (new). Do not touch checkout creation (PKT-02).

## Implementation sequence
1. Read raw body via request.text(); verify signature before any parse.
2. Dedup on event.id against webhook_events; already-seen -> 200 immediately.
3. In one transaction: guard payment_status=paid, write payment row, mark PAID, record event.id.
4. Map unique-violation (23505) to 200 + structured log, not 500.

## Preserve
Checkout session creation behaviour; existing invoice list queries.

## Validation
npx vitest run tests/webhook-fulfilment.test.ts — includes replay x5 and unsigned-payload cases; expected: all pass.

## Completion evidence
Changed files list; test output; coverage rows REQ-003, REQ-004, INV-002 updated with evidence refs.

## Out of scope
Refunds (PKT-04); operator notifications (excluded, DIM-10).
```

## Completion response (`DESIGN` run of this system)

```markdown
## DESIGN complete — invoice payment via Stripe Checkout

**Outcome:** build-ready contract for checkout, fulfilment, expiry, and refund lifecycles with 14 requirements across 4 flows.
**Mode & depth:** DESIGN, FULL — real money movement requires the full safety contract even with one provider.
**Destination:** operators send invoices; clients pay by card; records reconcile against Stripe exactly.
**Coverage:** 0 PROVEN / 0 PARTIAL / 14 MISSING / 0 CONTRADICTED / 0 UNKNOWN / 2 OUT_OF_SCOPE
**Decisions:** 5 RESOLVED / 3 ASSUMED / 1 OPEN / 1 DEFERRED
**Decided for you — confirm or correct:**
- DEC-07 — amount mismatch between Stripe and the invoice blocks fulfilment rather than accepting Stripe's number. If you would rather capture what the card paid, REQ-004 and the TRN-04 guard both change.
- DEC-09 — invoice numbers are sequential per workspace, not global. If you need globally unique numbers for accounting, this is a schema change before PKT-01.
- DEC-11 — a voided invoice cannot be reopened. If operators expect to undo a mistaken void, that adds a transition and an audit rule.
**Open decisions blocking work:** DEC-02 (partial payments in scope?) blocks PKT-01 — the schema cannot freeze until it is answered.
**Critical risks & deferrals:** refund flow deferred by user decision (DEC-05); AU tax retention duty noted in DIM-09.
**Evidence surfaces proven:** none — design produces no evidence.
**Workspace:** plans/systems-workflow/invoice-payments/
**HTML:** plans/systems-workflow/invoice-payments/system-contract.html
**Next:** answer DEC-02, then hand the frozen contract to `feature-orchestrator` starting at PKT-01 (schema + constraints). Alternatives: build PKT-03 first if you want webhook safety before schema work (leaves DEC-02 rework risk), or run `grill-me` if DEC-07 and DEC-11 feel unsettled.
```
