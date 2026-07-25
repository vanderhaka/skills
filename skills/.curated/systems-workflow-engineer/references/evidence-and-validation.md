# Evidence and Validation

Proof answers two different questions:

- **Verification:** was the system built according to the contract?
- **Validation:** does the integrated system achieve the accepted user and business destination?

Both are required for a completion claim.

## Declare required evidence surfaces

Select surfaces per requirement before implementation:

- `INSPECTION`: code, configuration, schema, or document evidence;
- `LOCAL_TEST`: focused automated or deterministic runtime evidence;
- `RENDERED_UI`: the real affected interface at relevant viewport and state;
- `INTEGRATION`: boundaries operating together with realistic inputs;
- `DEPLOYMENT`: target deployment and configuration state;
- `PRODUCTION`: authenticated live behaviour with safe data;
- `PROVIDER`: external provider object, delivery, webhook, or account state;
- `POLICY`: applicable account, legal, or organisational permission state.

These surfaces are complementary, not a ladder. A local test cannot prove provider delivery; a ready deployment cannot prove authenticated production behaviour.

## Verify the lifecycle

For each flow and transition, test applicable cases:

1. authorised happy path;
2. invalid input and failed preconditions;
3. alternate and partial paths;
4. unauthorised and cross-tenant attempts;
5. dependency failure and timeout;
6. retry, duplicate, late, and out-of-order events;
7. cancellation, reversal, compensation, and manual recovery;
8. concurrency and stale updates;
9. notification, audit, metric, and support visibility;
10. all terminal outcomes.

Check invariants before and after each state-changing path. Use representative data without exposing secrets or personal information.

## Validate the destination

Run the complete journey from the actor's entry condition to the accepted terminal outcome. Confirm that:

- the actor can understand current state and next action;
- the output is correct and usable for its business purpose;
- role handoffs and external effects complete coherently;
- recovery returns the user and system to a known safe state;
- operators can detect and diagnose critical failures;
- explicit exclusions remain excluded rather than partially implemented.

## Preserve existing behaviour in repair work

Before changing an existing system, list intended behaviours to preserve and the evidence that currently demonstrates them. Re-run that evidence after repair. Treat undocumented behaviour as evidence to investigate, not automatically as a requirement.

## Maintain `verification.md`

For every proof run, record:

```text
Date and environment:
Contract version:
Requirements and flows exercised:
Evidence surface:
Command, action, or artifact:
Expected result:
Observed result:
Coverage status changes:
Limitations or blockers:
```

Update coverage only from fresh evidence. Link artifacts directly. When evidence is indirect, retain `PARTIAL` or `UNKNOWN` and state the inference.

## Validate assumed decisions at their validation point

An `ASSUMED` decision has a named validation point; reaching it is a proof obligation like any other. When the point arrives, confirm the assumption against real behaviour or the user's answer and move the record to `RESOLVED`, or record the correction and the requirements it changes.

Evidence proves the system does what the contract says. It never proves the contract chose correctly. A green test over an assumed decision confirms the implementation, not the assumption — so an assumption stays `ASSUMED`, and stays in the completion response, until a person confirms it.

## Final closure gate

Completion requires:

- all non-deferred coverage rows are `PROVEN` at their declared surfaces;
- integrated flows reach every applicable terminal outcome;
- permissions, invariants, failures, recovery, and external reconciliation are proven;
- validation demonstrates the accepted destination;
- preservation checks pass for repair work;
- deployment, production, provider, and policy limitations remain explicitly separated;
- residual risks, deferrals, and blocked evidence are named;
- every `ASSUMED` decision is either confirmed or still listed as assumed in the completion response.

If a gate is open, report the system as incomplete at that exact boundary.
