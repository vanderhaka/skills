# Builder Packets

Builder packets translate the frozen contract into literal, dependency-ordered work. They reduce implementation judgement without hiding system context.

At `LEAN` depth, keep implementation steps inline and create packet sections only for genuine dependencies or handoff boundaries. Do not create separate packet files or waves for one coherent step.

## Build the required graph first

In `implementation-plan.md`, list every packet with:

```text
Packet ID | Outcome | Requirements owned | Dependencies | Scope | Risk | Readiness | Proof obligation
```

The graph must include foundations, vertical behaviours, migrations or backfills, integrations, operational work, and integrated validation that the contract actually requires. Give each requirement one owning implementation packet/step or an accepted deferral. At `LEAN`, combine serial work that has one outcome and proof boundary rather than manufacturing nodes. Mark dependency edges by the interface or evidence they settle.

Use dependency waves. Parallel packets must have disjoint write ownership or a defined integration owner. Shared migrations, lockfiles, schemas, and generated artifacts are serial work.

## Apply progressive compilation

Enumerate the entire graph before implementation, but fully compile only packets whose dependencies and interfaces are settled. Before a packet enters `READY`, refresh exact paths, symbols, schemas, commands, and upstream evidence from the current project state.

Readiness states:

- `OUTLINED`: outcome and graph position are known;
- `BLOCKED`: a named dependency or decision is unresolved;
- `READY`: the packet passes the contract below;
- `ACTIVE`: one builder owns it;
- `VERIFIED`: its acceptance checks and evidence are complete.

## Ready packet contract

Create `builder-packets/PKT-<id>-<slug>.md` containing:

```text
# PKT-ID: outcome-oriented title

## Outcome
One observable result and why it matters.

## Contract ownership
Owned REQ/INV/FLOW/STATE IDs and exact acceptance thresholds.

## Decisions this packet implements
`DEC-*` IDs whose answers are baked into this work, each with the chosen answer and whether it is `RESOLVED` or `ASSUMED`. A builder who disagrees with an assumption stops and reports it rather than quietly implementing a different one.

## Dependencies and inputs
Verified upstream packets, interfaces, schemas, decisions, and evidence.

## Current project evidence
Relevant files, symbols, routes, tables, tests, and observed behaviour with exact paths.

## File and component ownership
Files or bounded modules this builder may change; name shared-state constraints.

## Implementation sequence
Numbered, literal changes including state, data, permissions, errors, recovery, user feedback, side effects, and observability.

## Preserve
Behaviours, interfaces, data, and neighbouring work that must remain unchanged.

## Validation
Exact commands and checks, fixtures, expected results, and required proof surfaces.

## Completion evidence
Artifacts and coverage rows the builder must return, plus changed files and unresolved risks.

## Out of scope
Adjacent work owned elsewhere.
```

## Packet readiness gate

A packet is `READY` only when:

- every `DEC-*` it depends on is `RESOLVED`, or `ASSUMED` with the assumption stated inside the packet so the builder implements it knowingly and can flag it;
- owned contract IDs and acceptance thresholds are explicit;
- upstream interfaces exist or are included in the packet;
- paths and commands are verified against the current project;
- error, recovery, permission, and observability duties are included where applicable;
- write scope does not collide with another active packet;
- the builder can complete it without inventing architecture or policy.

If any item fails, keep the packet `OUTLINED` or `BLOCKED` and name the missing evidence. Refresh downstream packets after each dependency wave rather than asking a builder to interpret a stale plan.

## Orchestrator handoff

When `feature-orchestrator` is available, pass it the contract version, coverage ledger, decision register, graph, ready packet paths, write boundaries, and required evidence. The orchestrator owns dispatch, retries, integration order, and live progress. This skill returns after execution to reconcile evidence against the unchanged contract.
