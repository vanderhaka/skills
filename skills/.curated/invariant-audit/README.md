# Invariant Audit

## What This Skill Does

`invariant-audit` catches cross-layer failures that ordinary code review often
misses: a global dry-run that does not reach a new side effect, a provider
mutation marked successful without proving the target changed, code and tests
that agree on the wrong business rule, a required output that never receives
the canonical result, an operational script outside the normal test harness, or
a handoff that claims more evidence than exists.

## Use It Before And After Work

Use `prevent` before risky implementation. It converts scope and approved
decisions into an invariant ledger, side-effect map, output-parity contract, and
semantic test obligations.

Use `verify` after implementation or before merge. It freezes the exact target,
reconstructs the contract independently, runs read-only evidence collection,
and tries to falsify completeness and safety.

## Automatic Triggers

Use it when a feature crosses providers, persistence, migrations, cron or queue
work, feature flags, email, generated artifacts, retention, auth/ownership,
money, state machines, or several user-visible outputs.

For a simple local code review, use `code-review`. For implementation, use
`safe-feature-slice` or `feature-orchestrator`; both should call this skill at
the appropriate boundaries.

## Deterministic Helper

The bundled `scripts/audit_repo.py` collector reports target integrity, changed
risk surfaces, side-effect candidates and observed gates, environment-example
drift, production imports from development-only dependencies, executable proof
harness gaps, weak test-oracle indicators, and evidence-heavy documentation
claims. It is read-only and never reads secret-bearing `.env` files.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/invariant-audit
```

Restart Codex after installing new skills.
