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

Four things never scale down, because they are the point of this skill: the coverage ledger, the decision register, the mode-authority rules, and the compiled HTML report. Depth changes how much you write, never how honestly you report and never whether a decision is surfaced.

## Surface every decision

The recurring failure of system specs is not a missing requirement. It is a decision that someone quietly made — a default, a rounding rule, a who-can-do-this, a what-happens-on-failure — that nobody saw until the build was wrong. This skill exists to make that impossible.

**Inferring is allowed. Inferring silently is not.** Keep moving: decide routine matters yourself from evidence, convention, or best practice rather than interrogating the user. But every decision you make on their behalf becomes a `DEC-*` record with status `ASSUMED`, and every `ASSUMED` decision is named in the completion response. The user must be able to read one list and see everything that was chosen for them.

A decision is any choice where a competent engineer could reasonably have gone the other way and the difference is observable in the system's behaviour, data, money, permissions, or user experience. If reversing it later would mean a migration, a refund, a re-consent, or a customer conversation, it is a decision — record it even when the answer feels obvious.

Three rules hold at every depth tier and in every mode:

- Never resolve a decision by omission. A choice the contract does not mention is not settled; it is hidden.
- Never let a decision live only in prose, a commit message, or this conversation. `contract.md` holds the register.
- Never mark a decision `RESOLVED` on your own authority. Only the user resolves, and only by affirmatively saying something you can quote. Their silence on a constraint is not an answer — reading "they never mentioned expiry, so nothing expires" as `RESOLVED` is the same omission this section bans, just better dressed. When the evidence is silence, the status is `ASSUMED`.

Two ledgers make this checkable rather than aspirational, and neither is optional at any depth: the **decision register** (every `DEC-*`) and the **seam ledger** (a row for each of the thirteen seams where decisions hide, marked `SWEPT` with its decisions or `NOT_APPLICABLE` with a specific reason). A seam with no row is unswept, not inapplicable. Prose reminders get skipped on long runs; a table with required rows does not — which is exactly why the twelve-dimension ledger has never been the thing that goes missing.

Read [references/contract-and-coverage.md](references/contract-and-coverage.md) for the register schema, the decision lifecycle, and the seam ledger.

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
system-contract.html
```

At `LEAN` depth, merged files may be omitted; `contract.md`, `coverage.md`, and `system-contract.html` always exist, and `contract.md` always carries the decision register.

Stable IDs connect the files: `REQ-*`, `FLOW-*`, `STATE-*`, `TRN-*`, `INV-*`, `DEC-*`, and `PKT-*`. The contract owns required behaviour and the decision register. The coverage ledger owns traceability. An execution orchestrator may own live task status, but it must not redefine either.

`system-contract.html` is required in every mode and at every depth. It is a compiled, self-contained view of the canonical Markdown artifacts, never a second source of truth. Generate it only after the current contract, coverage, plan, and verification records are coherent; regenerate it after any later canonical change. If the host environment has a designated user-facing output directory, copy the same final HTML there as a delivery artifact while keeping the canonical copy in this workspace.

Read [references/structured-html-output.md](references/structured-html-output.md) before compiling the HTML. Its fixed section order, semantic structure, accessibility rules, and validation checks define the expected output.

Keep the workspace coherent — the ledger only prevents drift if the ledger itself cannot drift:

- `contract.md` owns all IDs. Never renumber or reuse a retired ID; mark it `RETIRED` with a pointer to its replacement.
- On resume, reload `contract.md` and `coverage.md` before any other artifact or any new work.
- Before freezing the contract, and again before the completion response, verify that every referenced ID resolves, every in-scope requirement and invariant has exactly one coverage row, and every `DEC-*` is `RESOLVED`, `ASSUMED`, `DEFERRED`, or `OPEN` with a named blocker. A broken cross-reference is a defect to fix immediately, not a note.
- A decision discovered late is normal and is never a reason to leave it unrecorded. Append a new `DEC-*`, mark what it affects, and carry it into the completion response like any other.

## Run the pipeline

### 1. Frame the destination

Record the mode, depth tier, users, accepted destination, selected capabilities, exclusions, environments, jurisdictions, providers, data sensitivity, constraints, proof required, and action authority. Distinguish a factual unknown from a product decision, and open a `DEC-*` record the moment a product decision appears — including the ones you intend to assume.

**Exit:** the scope boundary and required terminal outcomes are explicit enough to research, and every scoping choice made on the user's behalf already has a `DEC-*` record.

### 2. Research the applicable system

Read [references/research-protocol.md](references/research-protocol.md) before researching. Build an applicability profile, question register, and source record at the recorded depth tier. Use current primary sources for laws, standards, protocols, and provider behaviour. Research factual questions; ask the user only for material product or business choices.

**Exit:** the dimension ledger (see the completeness model) has a verdict for all twelve dimensions — sourced requirements, project requirements, an explicit `NOT_APPLICABLE` rationale, or a named blocker — and every `APPLICABLE` dimension has emitted its decisions as `DEC-*` records or stated that it forces none. A dimension that produced requirements but no decisions is a claim worth re-checking, not a result to accept quietly.

### 3. Model the domain and lifecycle

Read [references/completeness-model.md](references/completeness-model.md) and [references/contract-and-coverage.md](references/contract-and-coverage.md). Define actors, permissions, entities, ownership, states, transitions, invariants, external effects, and end-to-end flows. Cover happy, alternate, failure, retry, duplicate, timeout, cancellation, recovery, and terminal paths where applicable.

Render every entity state machine as a Mermaid state diagram in `domain.md` (`contract.md` at `LEAN` depth), derived from the transition table — the table stays authoritative, so regenerate the diagram after any `TRN-*` change rather than hand-editing it. Every node's display text carries a quick reference alias (`n1`, `n2`, …; a one-letter entity prefix like `b1` when the workspace holds more than one diagram), and every edge label starts with its `TRN-*` ID, so a human can point at any node or edge in one breath. Aliases are append-only, like every other ID. A dead end you can read in the diagram — a node with no exit that isn't terminal — is a contract gap.

**Exit:** every selected capability reaches a valid terminal outcome without an unexplained state or side effect, demonstrated by the closure walk in the completeness model.

### 4. Compile the contract and coverage ledger

Make requirements atomic and testable. Trace each requirement and invariant to its flows, states, evidence, implementation owner, tests, and proof. In `DESIGN`, unbuilt behaviour remains `MISSING`; a plan is not evidence. In `DIAGNOSE` and `REPAIR`, preserve conflicts between intended and observed behaviour as `CONTRADICTED` until resolved.

**Exit:** every in-scope requirement has exactly one accountable implementation owner or an accepted deferral, plus a defined proof method; every requirement whose shape depends on a decision cites that `DEC-*`; the seam ledger carries a row for all thirteen seams; no `OPEN` decision blocks an in-scope requirement without a named blocker; and the cross-reference check passes.

### 5. Produce the dependency graph and builder packets

Read [references/builder-packets.md](references/builder-packets.md). Enumerate the full dependency graph before implementation. Give every node a bounded outcome, requirements, dependencies, file or component scope, acceptance checks, and proof obligation. Fully compile packets only when their dependencies and interfaces are settled; refresh downstream packets after each completed wave.

**Exit:** each ready packet contains no unresolved product decision and can be executed literally by a low-capability builder.

### 6. Execute authorised work

For an implementation request, hand the frozen contract and delivery graph to `feature-orchestrator` when available; it owns dispatch and live execution state. Otherwise execute ready packets in dependency order. Use a focused feature-slice workflow for individual risky packets. After every packet, update observed evidence and coverage without weakening the contract to match the implementation.

**Exit:** all non-deferred packets are implemented and locally verified, or the exact blocker is recorded.

### 7. Validate the integrated system

Read [references/evidence-and-validation.md](references/evidence-and-validation.md). Verify each requirement, transition, invariant, permission boundary, integration effect, recovery path, and intended preserved behaviour. Keep specification conformance, user-goal validation, deployment state, production proof, provider proof, and policy proof distinct.

**Exit:** every non-deferred requirement is `PROVEN` at the required evidence surfaces, or the final report names the precise residual gap without claiming completion.

### 8. Compile the structured HTML deliverable

Compile a candidate `system-contract.html` from the current canonical artifacts using [references/structured-html-output.md](references/structured-html-output.md). Reconcile its coverage totals, IDs, statuses, risks, evidence surfaces, packet readiness, and next action against `contract.md` and `coverage.md`; the HTML must not improve or reinterpret any status. Validate the candidate, record those results in `verification.md`, then regenerate the final HTML once from the updated canonical workspace, run the final checks, and record them as one short entry keyed to the final file's timestamp. It must open locally, require no network connection, remain usable at mobile and desktop widths, and contain no secret or sensitive values.

**Exit:** the final canonical HTML and any required delivery copy are byte-equivalent, every required section is present, every internal ID link resolves, every `DEC-*` appears with its status, and the report states its generation time plus canonical source files.

## Completion response

Use exactly this template, so results stay comparable across systems, sessions, and operators. Fill every field; write `none` rather than omitting a line.

```markdown
## <MODE> complete — <system name>

**Outcome:** <the achieved result in one sentence>
**Mode & depth:** <mode>, <tier> — <one-line tier rationale>
**Destination:** <the accepted destination>
**Coverage:** <n> PROVEN / <n> PARTIAL / <n> MISSING / <n> CONTRADICTED / <n> UNKNOWN / <n> OUT_OF_SCOPE
**Decisions:** <n> RESOLVED / <n> ASSUMED / <n> OPEN / <n> DEFERRED
**Decided for you — confirm or correct:** <every ASSUMED decision, one line each: `DEC-ID` — the choice made, and what changes if it is wrong. Write `none` only when you genuinely assumed nothing.>
**Open decisions blocking work:** <each `DEC-ID` with what it blocks, or none>
**Critical risks & deferrals:** <ranked list, or none>
**Evidence surfaces proven:** <surfaces actually exercised, or none>
**Workspace:** plans/systems-workflow/<slug>/
**HTML:** plans/systems-workflow/<slug>/system-contract.html<and delivery-copy path when applicable>
**Next:** <see below>
```

Never collapse the assumed-decision list into a count, summarise it as "standard defaults", or move it below the fold. It is the single line most likely to catch an error before it is built, and a long list is a sign the skill is working rather than a sign of failure.

For `Next`: recommend exactly one step, and name the skill that owns it. In `DESIGN`, that is normally `feature-orchestrator` with the frozen contract and first ready packet, unless a blocking decision must land first. In `DIAGNOSE`, rank gaps by user harm, integrity risk, and dependency leverage, then recommend either `issue-fix-strategy` for triage or a `REPAIR` run once the user authorises mutation. In `REPAIR`, name residual gaps or the exact completion boundary, then offer `cap` when the work is shippable. List at most two alternatives, each with a one-line tradeoff.
