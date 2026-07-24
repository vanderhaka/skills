# Feature Intake Grill

## Purpose

Resolve only decisions that would change scope, safety, ownership, or the dependency graph.

## Workflow

1. Read enough code, tests, schema, routes, and existing product evidence to avoid asking questions the repository answers.
2. Record in `plan.md`:
   - requested outcome
   - previous intended behaviors
   - intentional changes
   - prohibited or unsafe outcomes
   - out of scope
   - material decisions, safe defaults, and blockers
3. Check money, permissions, ownership, state transitions, destructive actions, migrations, live data, external contracts, notifications, and recovery only when relevant.
4. Ask one material question when its answer could change scope or safety. Record routine safe defaults without interrupting the user.
5. Create `decisions.md` only when material rationale will not stay concise in `plan.md`.

## Exit

Finish when every graph-changing decision is confirmed, safely defaulted, or attached to an exact blocked slice. Asking zero questions is valid.

## Rules

- Do not ask what code, docs, tests, schema, or product copy can answer.
- Do not invent product decisions for workers.
- Do not expand a routine feature into a full risk questionnaire.
- If the user asks not to be interrupted, make safe assumptions and block only the work that needs unsafe authority or a material decision.
