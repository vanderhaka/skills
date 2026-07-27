# Routing And Orchestration

## Classification

- `single-slice`: one actor/trigger, main action, invariant, acceptance signal, and narrow file surface.
- `planned-slice`: select the named slice or first dependency-ready required slice from the relevant plan.
- `needs-plan`: create/update `plans/<feature-slug>/slice-plan.md` with a working brief, risk tier, dependency graph, progress states, and per-slice proof.
- `plan-only`: load `plan-only-mode.md`; write/review plans and never implement.

If risky work could affect money, permissions, ownership, destructive writes, state, webhooks, migrations, or customer records, use `needs-plan` unless evidence proves it is one slice. Do not merge later slices into the active one. Update the plan when new required work appears.

## Interview And Risk

Ask only when missing information could change auth, ownership, money, state, destructive behavior, data model, external contracts, customer-visible behavior, migration, or deploy risk. Ask 1-5 numbered decisions with the safest default and consequence. Repo-answerable questions are not user questions.

- `T1`: money, permissions, ownership, state, destructive writes, webhooks, accepted/customer records.
- `T2`: adapters, jobs, queues, sync, admin workflows, migrations.
- `T3`: display, copy, layout, simple filters, low-risk polish.

## Plan And Worker Contract

Every slice records actor/trigger, behavior, invariant, intentional change, preserved behavior, unsafe outcomes, dependencies, expected files, write/must-not-touch boundaries, tests, runtime/boundary/migration gates, acceptance criteria, exit evidence, and parallel safety.

Delegate only when active policy permits and independent work reduces risk/time. Every brief states role, exact goal, standards, scope, write boundary, context, required evidence, and report format. Obey current model routing. Never parallelize shared git, lockfiles, migrations/DB, deploys, generated files, overlapping writes, or tests sharing mutable state. The coordinator integrates, verifies, and owns the verdict.

For a planned execution, complete the named or first selected dependency-ready slice and stop by default. Continue through all required slices only when the user explicitly asks for broad, all-slices, or keep-going execution. A blocked slice does not stop independent safe slices during an explicitly broad run.
