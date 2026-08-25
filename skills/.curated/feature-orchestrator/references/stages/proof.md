# Feature Proof

## Purpose

Prove the original requested outcome and invariant contract, not merely that the final worker stopped.

## Workflow

1. Freeze the exact verification target: repository, branch, base/head or accepted slice commits, merge base, and pre-proof worktree status.
2. Read the original request, authoritative scope/decisions, `plan.md`, changed files, and relevant durable reports.
3. Reconcile every accepted requirement, issue, and invariant ID with a terminal slice and an observable outcome.
4. Identify authoritative evidence for each claim: source, commands, semantic tests, browser flow, generated-artifact recalculation/render, database or migration state, API/provider read-back, logs, or an explicit skipped consequence.
5. Run the relevant final checks:
   - targeted semantic tests
   - broader suite, typecheck, lint, or build when practical
   - operational/proof commands outside the normal build graph
   - real browser smoke for user-visible work
   - generated artifact parsing, recalculation, rendering, and compatibility where required
   - boundary checks for data, API, filesystem, auth, payment, provider, email, storage, or retention work
   - disposable non-destructive migrations and state-machine execution when required
6. For T1/T2 or cross-layer work, invoke `invariant-audit` in `verify` mode against the frozen target. It must independently reconstruct authority and apply gate, acknowledgement, state, contract, coverage, parity, identity, harness, oracle, presentation, dependency, evidence, and live-boundary detectors. Do not accept the prevention ledger, worker reports, or handoff as proof by themselves.
7. Resolve every confirmed invariant-audit finding before `PASS`, or record the exact blocked/accepted consequence.
8. Compare post-proof worktree status and disclose generated changes.
9. Record final status, evidence, skipped checks, residual risk, previous behaviors, intentional changes, approved deferrals, and preservation confidence in `plan.md`.
10. Create `verification.md` only when the evidence is too broad for the plan or durable auditability is required.

## Verdicts

- `PASS`: fresh semantic evidence proves every in-scope requirement and hard invariant.
- `PASS WITH RISKS`: no confirmed merge-blocking defect, but explicit non-critical findings or proof gaps remain.
- `BLOCKED`: proof cannot safely proceed because of an exact missing decision, authority, credential, target, or environment.
- `FAIL`: current evidence shows a requirement missing, an invariant broken, an unsafe side-effect/state path, or a materially false completion claim.

## Rules

- Do not redefine success around completed work.
- Do not use narrow tests as broad proof.
- Do not treat source-string assertions, cached values, diagnostic logs, worker summaries, memory, or confidence as semantic pass evidence by themselves.
- Do not run live probes, apply migrations, send, delete, deploy, schedule, or enable flags without separate authority.
- Record every skipped check and consequence plainly.
- Do not create verification ceremony for claims already proven by concise authoritative evidence.
