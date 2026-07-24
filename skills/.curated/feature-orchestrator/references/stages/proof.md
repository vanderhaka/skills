# Feature Proof

## Purpose

Prove the original requested outcome, not merely that the final worker stopped.

## Workflow

1. Read the original request, `plan.md`, changed files, and relevant durable reports.
2. Reconcile every accepted requirement and issue with a terminal slice.
3. Identify authoritative evidence for each claim: source, commands, tests, browser flow, database or migration state, API/provider read-back, logs, or an explicit skipped consequence.
4. Run the relevant final checks:
   - targeted tests
   - broader suite, typecheck, lint, or build when practical
   - real browser smoke for user-visible work
   - boundary checks for data, API, filesystem, auth, payment, or provider work
   - non-destructive migrations when required
5. Record final status, evidence, skipped checks, residual risk, previous behaviors, intentional changes, and preservation confidence in `plan.md`.
6. Create `verification.md` only when the evidence is too broad for the plan or durable auditability is required.

## Verdicts

- `PASS`: fresh evidence proves every in-scope requirement.
- `PASS WITH RISKS`: implementation appears correct but material proof is incomplete.
- `BLOCKED`: proof cannot safely proceed because of an exact missing decision, authority, credential, or environment.
- `FAIL`: current evidence shows a requirement unmet or invariant broken.

## Rules

- Do not redefine success around completed work.
- Do not use narrow tests as broad proof.
- Do not treat missing evidence, a worker summary, memory, or confidence as pass.
- Record every skipped check and consequence plainly.
- Do not create verification ceremony for claims already proven by concise authoritative evidence.
