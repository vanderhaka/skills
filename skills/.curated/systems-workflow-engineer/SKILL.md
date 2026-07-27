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

- `FULL`: money movement, regulated data (health, identity, tax), multi-tenant permission boundaries, several external providers, or irreversible operations. Maintain every canonical artifact, claim-level source records, the complete twelve-dimension and thirteen-seam sweeps, applicable lifecycle diagrams, and the compiled HTML report.
- `STANDARD`: typical multi-step product systems. Maintain the contract, coverage, implementation plan, and verification record; use terse twelve-dimension and thirteen-seam ledgers. Keep separate research/domain files and lifecycle diagrams only where they improve a real workflow decision. Compile HTML when the user requests a durable audit/handoff report or multi-session delivery needs it.
- `LEAN`: small or internal tools with one tenant, no regulated data, no money or permission boundary, and at most one simple provider. Require only `contract.md` and `coverage.md`; merge research/domain notes into the contract, keep applicable implementation steps inline, and record only dimensions and seams that materially apply. Do not create exhaustive ledgers, diagrams, builder-packet files, verification files, or HTML unless the user requests them or a concrete handoff/proof need justifies them.

Four things never scale down: the coverage ledger, the decision register, the mode-authority rules, and honest separation of evidence surfaces. Every other artifact must earn its keep. Never use `LEAN` to avoid a `FULL` safety boundary.

## Surface every decision

The recurring failure of system specs is not a missing requirement. It is a decision that someone quietly made — a default, a rounding rule, a who-can-do-this, a what-happens-on-failure — that nobody saw until the build was wrong. This skill exists to make that impossible.

**Inferring is allowed. Inferring silently is not.** Keep moving: decide routine matters yourself from evidence, convention, or best practice rather than interrogating the user. But every decision you make on their behalf becomes a `DEC-*` record with status `ASSUMED`, and every `ASSUMED` decision is named in the completion response. The user must be able to read one list and see everything that was chosen for them.

A decision is any choice where a competent engineer could reasonably have gone the other way and the difference is observable in the system's behaviour, data, money, permissions, or user experience. If reversing it later would mean a migration, a refund, a re-consent, or a customer conversation, it is a decision — record it even when the answer feels obvious.

Three rules hold at every depth tier and in every mode:

- Never resolve a decision by omission. A choice the contract does not mention is not settled; it is hidden.
- Never let a decision live only in prose, a commit message, or this conversation. `contract.md` holds the register.
- Never mark a decision `RESOLVED` on your own authority. Only the user resolves, and only by affirmatively saying something you can quote. Their silence on a constraint is not an answer — reading "they never mentioned expiry, so nothing expires" as `RESOLVED` is the same omission this section bans, just better dressed. When the evidence is silence, the status is `ASSUMED`.

The **decision register** is mandatory at every tier. `FULL` and `STANDARD` also carry the thirteen-row **seam ledger**, with every row marked `SWEPT` or `NOT_APPLICABLE` with a specific reason. At `LEAN`, record each applicable seam decision inline with the affected flow or requirement and add one short applicability note; do not create empty rows for seams that the recorded scope cannot plausibly reach.

Read [references/contract-and-coverage.md](references/contract-and-coverage.md) for the register schema, the decision lifecycle, and the seam ledger.

## Maintain one canonical workspace

Use `plans/systems-workflow/<system-slug>/` as the canonical workspace. The complete artifact set is:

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

At `FULL`, maintain the complete set. At `STANDARD`, `contract.md`, `coverage.md`, `implementation-plan.md`, and `verification.md` are the normal core; keep the other files only when the workflow needs them. At `LEAN`, only `contract.md` and `coverage.md` always exist; add an implementation or verification section/file only when the run actually plans or proves work. `contract.md` always carries the decision register.

Stable IDs connect the files: `REQ-*`, `FLOW-*`, `STATE-*`, `TRN-*`, `INV-*`, `DEC-*`, and `PKT-*`. The contract owns required behaviour and the decision register. The coverage ledger owns traceability. An execution orchestrator may own live task status, but it must not redefine either.

`system-contract.html` is required at `FULL`. At `STANDARD`, compile it when the user requests a durable audit/handoff report or multi-session delivery needs one. At `LEAN`, omit it unless explicitly requested or required by the host. Whenever generated, it is a self-contained compiled view of the canonical Markdown artifacts, never a second source of truth; the complete structured-output validation contract still applies.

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

**Exit:** at `FULL` and `STANDARD`, the dimension ledger has a verdict for all twelve dimensions and every `APPLICABLE` dimension has emitted its decisions or stated that it forces none. At `LEAN`, the applicability profile records the dimensions that materially apply, their requirements and decisions, plus a short rationale for the bounded scope; no twelve-row ledger is required.

### 3. Model the domain and lifecycle

Read [references/completeness-model.md](references/completeness-model.md) and [references/contract-and-coverage.md](references/contract-and-coverage.md). Define actors, permissions, entities, ownership, states, transitions, invariants, external effects, and end-to-end flows. Cover happy, alternate, failure, retry, duplicate, timeout, cancellation, recovery, and terminal paths where applicable.

At `FULL`, render every material entity state machine as a Mermaid diagram derived from the authoritative transition table. At `STANDARD`, render diagrams only for stateful workflows where the visual catches a real lifecycle gap. At `LEAN`, a compact transition table or flow description is sufficient and a diagram is optional. Whenever a diagram exists, regenerate it after `TRN-*` changes and keep its IDs aligned with the table.

**Exit:** every selected capability reaches a valid terminal outcome without an unexplained state or side effect, demonstrated by the closure walk in the completeness model.

### 4. Compile the contract and coverage ledger

Make requirements atomic and testable. Trace each requirement and invariant to its flows, states, evidence, implementation owner, tests, and proof. In `DESIGN`, unbuilt behaviour remains `MISSING`; a plan is not evidence. In `DIAGNOSE` and `REPAIR`, preserve conflicts between intended and observed behaviour as `CONTRADICTED` until resolved.

**Exit:** every in-scope requirement has exactly one accountable implementation owner or an accepted deferral, plus a defined proof method; every requirement whose shape depends on a decision cites that `DEC-*`; `FULL` and `STANDARD` carry all thirteen seam rows while `LEAN` carries its applicable-seam notes; no `OPEN` decision blocks an in-scope requirement without a named blocker; and the cross-reference check passes.

### 5. Produce the dependency graph and builder packets

Read [references/builder-packets.md](references/builder-packets.md). Enumerate the required dependency graph before implementation. `FULL` and `STANDARD` map every in-scope requirement to a bounded node or deferral. At `LEAN`, keep one coherent step as one step and add nodes only for genuine dependencies; do not manufacture packets or waves. Fully compile packets only when their dependencies and interfaces are settled.

**Exit:** each ready packet contains no unresolved product decision and can be executed literally by a low-capability builder.

### 6. Execute authorised work

For a broad multi-slice implementation request, hand the frozen contract and delivery graph to `feature-orchestrator` when available; it owns dispatch and live execution state. Execute one bounded low-risk `LEAN` step directly when it is independently verifiable. Use a focused feature-slice workflow for individual risky packets. After every executed step, update observed evidence and coverage without weakening the contract to match the implementation.

**Exit:** all non-deferred packets are implemented and locally verified, or the exact blocker is recorded.

### 7. Validate the integrated system

Read [references/evidence-and-validation.md](references/evidence-and-validation.md). Verify each requirement, transition, invariant, permission boundary, integration effect, recovery path, and intended preserved behaviour. Keep specification conformance, user-goal validation, deployment state, production proof, provider proof, and policy proof distinct.

**Exit:** every non-deferred requirement is `PROVEN` at the required evidence surfaces, or the completion response and any generated report name the precise residual gap without claiming completion.

### 8. Compile the structured HTML deliverable when required

Compile `system-contract.html` at `FULL`, or at `STANDARD`/`LEAN` when the report rule above requires it. Use [references/structured-html-output.md](references/structured-html-output.md), reconcile it against `contract.md` and `coverage.md`, and apply the complete fixed-section, offline, accessibility, secret-scan, and final-file validation contract. If HTML is not required for this run, skip this stage rather than producing a substitute artifact.

**Exit:** when HTML is required, the final canonical HTML and any delivery copy pass the structured-output contract. Otherwise record `HTML: none` with the tier and reason.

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
**HTML:** plans/systems-workflow/<slug>/system-contract.html<and delivery-copy path when applicable> | none (<tier>, not required)
**Next:** <see below>
```

Never collapse the assumed-decision list into a count, summarise it as "standard defaults", or move it below the fold. It is the single line most likely to catch an error before it is built, and a long list is a sign the skill is working rather than a sign of failure.

For `Next`: recommend exactly one step, and name the skill that owns it. In `DESIGN`, that is normally `feature-orchestrator` with the frozen contract and first ready packet, unless a blocking decision must land first. In `DIAGNOSE`, rank gaps by user harm, integrity risk, and dependency leverage, then recommend either `issue-fix-strategy` for triage or a `REPAIR` run once the user authorises mutation. In `REPAIR`, name residual gaps or the exact completion boundary, then offer `cap` when the work is shippable. List at most two alternatives, each with a one-line tradeoff.
