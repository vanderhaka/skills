---
name: systems-workflow-engineer
description: Design, diagnose, or repair end-to-end web and software systems through researched requirements, complete lifecycle models, traceable coverage, and dependency-ordered builder packets.
---

# Systems & Workflow Engineer

Use one **contract** to connect the business destination, system behaviour, implementation work, and proof. The result is scope-complete: every selected capability and terminal outcome is handled, while exclusions stay explicit.

## Select the mode

- `DESIGN`: turn a concept or incomplete specification into a builder-ready system contract.
- `DIAGNOSE`: compare an existing system with its required contract. Treat this mode as read-only.
- `REPAIR`: diagnose first, then implement only the authorised gaps.

If the user does not name a mode, infer it from the requested outcome and record the choice. Planning does not authorise implementation; diagnosis does not authorise mutation.

## Maintain one canonical workspace

Create `plans/systems-workflow/<system-slug>/` in the project and maintain:

```text
research.md
domain.md
contract.md
coverage.md
implementation-plan.md
builder-packets/
verification.md
```

Stable IDs connect the files: `REQ-*`, `FLOW-*`, `STATE-*`, `INV-*`, and `PKT-*`. The contract owns required behaviour. The coverage ledger owns traceability. An execution orchestrator may own live task status, but it must not redefine either.

## Run the pipeline

### 1. Frame the destination

Record the mode, users, accepted destination, selected capabilities, exclusions, environments, jurisdictions, providers, data sensitivity, constraints, proof required, and action authority. Distinguish a factual unknown from a product decision.

**Exit:** the scope boundary and required terminal outcomes are explicit enough to research.

### 2. Research the applicable system

Read [references/research-protocol.md](references/research-protocol.md) before researching. Build an applicability profile, question register, and source record. Use current primary sources for laws, standards, protocols, and provider behaviour. Research factual questions; ask the user only for material product or business choices.

**Exit:** every relevant completeness dimension has sourced requirements, project requirements, an explicit `NOT_APPLICABLE` rationale, or a named blocker.

### 3. Model the domain and lifecycle

Read [references/completeness-model.md](references/completeness-model.md) and [references/contract-and-coverage.md](references/contract-and-coverage.md). Define actors, permissions, entities, ownership, states, transitions, invariants, external effects, and end-to-end flows. Cover happy, alternate, failure, retry, duplicate, timeout, cancellation, recovery, and terminal paths where applicable.

**Exit:** every selected capability reaches a valid terminal outcome without an unexplained state or side effect.

### 4. Compile the contract and coverage ledger

Make requirements atomic and testable. Trace each requirement and invariant to its flows, states, evidence, implementation owner, tests, and proof. In `DESIGN`, unbuilt behaviour remains `MISSING`; a plan is not evidence. In `DIAGNOSE` and `REPAIR`, preserve conflicts between intended and observed behaviour as `CONTRADICTED` until resolved.

**Exit:** every in-scope requirement has exactly one accountable implementation owner or an accepted deferral, plus a defined proof method.

### 5. Produce the dependency graph and builder packets

Read [references/builder-packets.md](references/builder-packets.md). Enumerate the full dependency graph before implementation. Give every node a bounded outcome, requirements, dependencies, file or component scope, acceptance checks, and proof obligation. Fully compile packets only when their dependencies and interfaces are settled; refresh downstream packets after each completed wave.

**Exit:** each ready packet contains no unresolved product decision and can be executed literally by a low-capability builder.

### 6. Execute authorised work

For an implementation request, hand the frozen contract and delivery graph to `$feature-orchestrator` when available; it owns dispatch and live execution state. Otherwise execute ready packets in dependency order. Use a focused feature-slice workflow for individual risky packets. After every packet, update observed evidence and coverage without weakening the contract to match the implementation.

**Exit:** all non-deferred packets are implemented and locally verified, or the exact blocker is recorded.

### 7. Validate the integrated system

Read [references/evidence-and-validation.md](references/evidence-and-validation.md). Verify each requirement, transition, invariant, permission boundary, integration effect, recovery path, and intended preserved behaviour. Keep specification conformance, user-goal validation, deployment state, production proof, provider proof, and policy proof distinct.

**Exit:** every non-deferred requirement is `PROVEN` at the required evidence surfaces, or the final report names the precise residual gap without claiming completion.

## Completion response

Lead with the achieved outcome. State the mode and accepted destination, coverage counts by status, critical risks or deferrals, implementation state, evidence surfaces actually proven, and the canonical workspace path. For `DIAGNOSE`, rank gaps by user harm, integrity risk, and dependency leverage. For `DESIGN`, name the first ready packet and the decisions that remain genuinely blocked.
