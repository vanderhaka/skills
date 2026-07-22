---
name: systems-workflow-engineer
description: Design, diagnose, or repair end-to-end web and software systems through researched requirements, complete lifecycle models, traceable coverage, and dependency-ordered builder packets. Use whenever whole-lifecycle correctness is the point — multi-step workflows, money movement, permissions or tenancy, external providers, webhooks, or compliance — including requests like "design this system end to end", "what is this system missing", "audit this workflow", or "spec this so builders can implement it". Do not use for a single bounded feature (safe-feature-slice), product discovery conversations (prd, grill-me), merge-readiness code review (code-review), or dispatching an already-planned build (feature-orchestrator).
---

# Systems & Workflow Engineer

Use one **contract** to connect the business destination, system behaviour, implementation work, and proof. The result is scope-complete: every selected capability and terminal outcome is handled, while exclusions stay explicit.

Before producing any artifact, read [references/worked-example.md](references/worked-example.md) once. It shows one filled-in record of each type and calibrates the fidelity expected; without it, record quality varies widely between runs.

## Select the mode

- `DESIGN`: turn a concept or incomplete specification into a builder-ready system contract.
- `DIAGNOSE`: compare an existing system with its required contract. Read-only toward the product: write nothing outside the skill workspace.
- `REPAIR`: diagnose first, then implement only the authorised gaps.

If the user does not name a mode, infer `DESIGN` or `DIAGNOSE` from the requested outcome and record the choice. Never infer `REPAIR`: mutation requires the user explicitly asking for implementation, and the grant is recorded in `contract.md` — who authorised it, when, and which gaps it covers. Planning does not authorise implementation; diagnosis does not authorise mutation. When diagnostic language ("what's wrong", "figure out why", "audit") arrives without an implementation request, the deliverable is the diagnosis.

## Calibrate the depth

Ceremony must earn its keep: over-process on a small system is a defect, exactly as under-process on a regulated one is. Record the chosen tier and a one-line rationale in `contract.md` before researching — the rationale sentence itself, inline, not a pointer to another file.

- `FULL`: money movement, regulated data (health, identity, tax), multi-tenant permission boundaries, several external providers, or irreversible operations. All artifacts, claim-level source records, complete dimension sweep.
- `STANDARD`: typical product systems. All artifacts; source records only for claims sourced from law, standards, or provider contracts; dimension sweep with terse entries.
- `LEAN`: small or internal tools with one tenant, no regulated data, and at most one simple provider. Merge `research.md` and `domain.md` into `contract.md`; builder packets may be sections of `implementation-plan.md` rather than separate files; keep source records only where an external claim materially sets a requirement.

Two things never scale down, because they are the point of this skill: the coverage ledger and the mode-authority rules. Depth changes how much you write, never how honestly you report.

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

At `LEAN` depth, merged files may be omitted; `contract.md` and `coverage.md` always exist.

Stable IDs connect the files: `REQ-*`, `FLOW-*`, `STATE-*`, `TRN-*`, `INV-*`, and `PKT-*`. The contract owns required behaviour. The coverage ledger owns traceability. An execution orchestrator may own live task status, but it must not redefine either.

Keep the workspace coherent — the ledger only prevents drift if the ledger itself cannot drift:

- `contract.md` owns all IDs. Never renumber or reuse a retired ID; mark it `RETIRED` with a pointer to its replacement.
- On resume, reload `contract.md` and `coverage.md` before any other artifact or any new work.
- Before freezing the contract, and again before the completion response, verify that every referenced ID resolves and every in-scope requirement and invariant has exactly one coverage row. A broken cross-reference is a defect to fix immediately, not a note.

## Run the pipeline

### 1. Frame the destination

Record the mode, depth tier, users, accepted destination, selected capabilities, exclusions, environments, jurisdictions, providers, data sensitivity, constraints, proof required, and action authority. Distinguish a factual unknown from a product decision.

**Exit:** the scope boundary and required terminal outcomes are explicit enough to research.

### 2. Research the applicable system

Read [references/research-protocol.md](references/research-protocol.md) before researching. Build an applicability profile, question register, and source record at the recorded depth tier. Use current primary sources for laws, standards, protocols, and provider behaviour. Research factual questions; ask the user only for material product or business choices.

**Exit:** the dimension ledger (see the completeness model) has a verdict for all twelve dimensions — sourced requirements, project requirements, an explicit `NOT_APPLICABLE` rationale, or a named blocker.

### 3. Model the domain and lifecycle

Read [references/completeness-model.md](references/completeness-model.md) and [references/contract-and-coverage.md](references/contract-and-coverage.md). Define actors, permissions, entities, ownership, states, transitions, invariants, external effects, and end-to-end flows. Cover happy, alternate, failure, retry, duplicate, timeout, cancellation, recovery, and terminal paths where applicable.

Render every entity state machine as a Mermaid state diagram in `domain.md` (`contract.md` at `LEAN` depth), derived from the transition table — the table stays authoritative, so regenerate the diagram after any `TRN-*` change rather than hand-editing it. Every node's display text carries a quick reference alias (`n1`, `n2`, …; a one-letter entity prefix like `b1` when the workspace holds more than one diagram), and every edge label starts with its `TRN-*` ID, so a human can point at any node or edge in one breath. Aliases are append-only, like every other ID. A dead end you can read in the diagram — a node with no exit that isn't terminal — is a contract gap.

**Exit:** every selected capability reaches a valid terminal outcome without an unexplained state or side effect, demonstrated by the closure walk in the completeness model.

### 4. Compile the contract and coverage ledger

Make requirements atomic and testable. Trace each requirement and invariant to its flows, states, evidence, implementation owner, tests, and proof. In `DESIGN`, unbuilt behaviour remains `MISSING`; a plan is not evidence. In `DIAGNOSE` and `REPAIR`, preserve conflicts between intended and observed behaviour as `CONTRADICTED` until resolved.

**Exit:** every in-scope requirement has exactly one accountable implementation owner or an accepted deferral, plus a defined proof method, and the cross-reference check passes.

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

Use exactly this template, so results stay comparable across systems, sessions, and operators. Fill every field; write `none` rather than omitting a line.

```markdown
## <MODE> complete — <system name>

**Outcome:** <the achieved result in one sentence>
**Mode & depth:** <mode>, <tier> — <one-line tier rationale>
**Destination:** <the accepted destination>
**Coverage:** <n> PROVEN / <n> PARTIAL / <n> MISSING / <n> CONTRADICTED / <n> UNKNOWN / <n> OUT_OF_SCOPE
**Critical risks & deferrals:** <ranked list, or none>
**Evidence surfaces proven:** <surfaces actually exercised, or none>
**Workspace:** plans/systems-workflow/<slug>/
**Next:** <see below>
```

For `Next`: in `DESIGN`, name the first ready packet and the decisions that remain genuinely blocked. In `DIAGNOSE`, rank gaps by user harm, integrity risk, and dependency leverage. In `REPAIR`, name residual gaps or the exact completion boundary.
