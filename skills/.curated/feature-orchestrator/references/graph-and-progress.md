# Graph And State Contract

Use this reference when creating or updating `plans/<feature-slug>/`.

`plan.md` is the only required state file. It owns the brief, material decisions, dependency graph, live slice status, blockers, and accepted evidence. Workers never edit it.

Create optional files only when the information cannot stay concise in `plan.md`:

- `decisions.md` for material product, security, data, migration, money, or provider decisions that need durable rationale.
- `verification.md` for a durable final audit or unusually broad proof.
- `agent-runs/` for multi-session continuity, audit-sensitive work, or repository-required worker receipts.

Do not create optional files merely because a template exists. Existing feature folders may keep their established state files, but one file must remain the named live source of truth.

## Lean `plan.md`

```markdown
# Feature Plan: {feature}

Status: PLANNING | READY | IN_PROGRESS | BLOCKED | COMPLETE | RETIRED
Last updated: YYYY-MM-DD

## Outcome
- Requested result:
- Must preserve:
- Must not:
- Out of scope:

## Material Decisions
- None, or concise decisions and blockers.

## Dependency Graph
| Slice | Outcome | Depends On | Owns / Conflicts | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| S1 | When X, then Y | none | `src/example.ts`; no shared state | unassigned | PENDING |

## Slice Cards

### S1 — {short outcome}
Outcome: When [actor/trigger], then [observable result].
Must preserve:
Must not:
Depends on:
Owns:
Proof loop:
Accepted when:

## Accepted Evidence
| Slice | Fresh evidence | Result | Remaining risk |
| --- | --- | --- | --- |

## Blockers
- None.

## Final Proof
- Previous intended behaviors:
- Intentional changes:
- Skipped checks and consequences:
- Preservation confidence: TBD
```

Allowed statuses: `PENDING`, `IN_PROGRESS`, `VERIFYING`, `DONE`, `BLOCKED`, `SKIPPED`, `ALREADY_RESOLVED`.

## Slice Rules

- A slice is independently completable and acceptable. A file, test, fixture, review pass, or implementation phase is not automatically a slice.
- Keep serial steps that share context, files, or proof inside one slice.
- Split only when each part can be independently accepted or the first completion unlocks parallel downstream work.
- `Owns` names exclusive files and mutable resources, including schemas, lockfiles, generated outputs, test databases, deploy targets, or provider state.
- `Accepted when` is one falsifiable command, browser flow, or boundary read-back, plus any risk-required checks.
- Add risk fields only when relevant; do not make low-risk slices complete unused templates.

## Dynamic Scheduling

Do not store static parallel groups. At each scheduling point, derive each wave from current dependencies and conflicts:

1. Select incomplete slices whose hard dependencies are accepted.
2. Remove slices blocked by unresolved decisions or unsafe authority.
3. Choose the largest useful set with disjoint files and mutable resources.
4. Prefer slices that unblock the longest remaining dependency path.
5. Leave unused worker capacity idle, up to a default soft cap of 4 concurrent workers.
6. Reschedule as soon as any slice is accepted. Waves are a dispatch convenience, not a barrier: a newly unblocked conflict-free slice starts immediately rather than waiting for its wave to drain.

## Update Rules

- Set a slice `IN_PROGRESS` before worker launch and keep its owner until accepted, blocked, or materially reassigned.
- Mark `DONE` only after the coordinator independently verifies the required acceptance evidence.
- Mark `BLOCKED` with the exact missing decision, unsafe shared state, authority, or failing check.
- Keep skipped work visible with the reason and consequence.
- Add newly discovered work as a slice only when it is independently completable.
- Do not turn corrections, command mistakes, reviews, reports, or internal implementation steps into graph nodes.
- Do not let a worker recommendation, stale command, expected outcome, or confidence count as evidence.
