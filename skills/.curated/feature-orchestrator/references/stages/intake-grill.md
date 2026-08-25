# Feature Intake Grill

## Purpose

Resolve only decisions that would change scope, safety, ownership, the invariant contract, or the dependency graph.

## Workflow

1. Read enough code, tests, schema, routes, provider contracts, generated outputs, and existing product evidence to avoid asking questions the repository answers.
2. Record in `plan.md`:
   - requested outcome
   - authority precedence
   - previous intended behaviors
   - intentional changes
   - prohibited or unsafe outcomes
   - out of scope
   - material decisions, safe defaults, and blockers
3. Check money, permissions, ownership, state transitions, destructive actions, migrations, live data, external contracts, notifications, generated artifacts, delivery, retention, retries, and recovery only when relevant.
4. When the feature is T1/T2 or crosses two or more configuration, provider, persistence, state, generated-output, delivery, retention, build-harness, or completion-claim boundaries, invoke `invariant-audit` in `prevent` mode. Record its invariant ledger, side-effect matrix, output-parity contract, and semantic proof obligations in this same `plan.md`; do not create competing state.
5. Ask one material question when its answer could change scope, safety, or an invariant. Record routine safe defaults without interrupting the user.
6. Create `decisions.md` only when material rationale will not stay concise in `plan.md`.

## Exit

Finish when every graph-changing decision is confirmed, safely defaulted, or attached to an exact blocked slice, and every material hard invariant has an authoritative source, canonical owner, unsafe case, and required proof. Asking zero questions is valid.

## Rules

- Do not ask what code, docs, tests, schema, or product copy can answer.
- Do not invent product decisions for workers.
- Do not expand a routine feature into a full risk questionnaire.
- Start from required outputs and side-effect sinks for cross-layer work; do not assume existing gate references prove coverage.
- If the user asks not to be interrupted, make safe assumptions and block only the work that needs unsafe authority or a material decision.
