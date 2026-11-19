# Workbench Contract

Use `workbench.json` as the canonical state for a running Gauntlet. Update it only from inspected artifacts and fresh evidence. The executable gate checks structure and stopping logic; it cannot prove that an evidence reference is truthful.

## Minimal state

```json
{
  "schema_version": "1.0",
  "mission": "Observable outcome for a named actor",
  "persistence": {
    "mode": "ACTIVE_TURN_ONLY",
    "goal_ref": null
  },
  "quality_bar": {
    "name": "Named reference or benchmark",
    "comparable": true,
    "pass_score": 85,
    "evaluator": {
      "id": "ui-rubric",
      "version": "1",
      "validated": true,
      "validation_evidence": ["evidence/evaluator-calibration.json"]
    },
    "comparison": {
      "blinding_possible": true,
      "mode": "BLIND",
      "evidence": ["evidence/a-b-assignment.json"]
    }
  },
  "budget": {
    "max_iterations": 6,
    "iterations_used": 1
  },
  "plateau": {
    "window": 2,
    "min_delta": 1,
    "strategy_changes": 0,
    "last_strategy_change_iteration": null
  },
  "criteria": [
    {
      "id": "C1",
      "text": "A measurable acceptance condition",
      "required": true,
      "hard_gate": true,
      "weight": 100,
      "pass_threshold": 85,
      "verdict": "PASS",
      "score": 90,
      "evidence": ["evidence/criterion-c1.json"],
      "builder_id": "builder-1",
      "critic_id": "critic-1"
    }
  ],
  "integration": {
    "verdict": "PASS",
    "evidence": ["evidence/integration.json"],
    "builder_ids": ["builder-1"],
    "critic_id": "integration-critic"
  },
  "human_gates": [],
  "iterations": [
    {
      "number": 0,
      "score": 55,
      "artifact_ref": "artifacts/baseline",
      "evidence": ["evidence/baseline.json"],
      "builder_id": null,
      "critic_id": "baseline-critic"
    },
    {
      "number": 1,
      "score": 90,
      "artifact_ref": "artifacts/candidate-1",
      "evidence": ["evidence/iteration-1.json"],
      "builder_id": "builder-1",
      "critic_id": "round-critic-1"
    }
  ],
  "best": {
    "iteration": 1,
    "score": 90,
    "artifact_ref": "artifacts/candidate-1"
  },
  "active_artifact_ref": "artifacts/candidate-1",
  "blockers": []
}
```

## Field rules

- Criteria weights total `100`. The best score equals their weighted score. A `PASS` must meet its threshold, cite evidence, and use different builder and critic identities.
- Iteration `0` is the baseline. Iteration numbers are contiguous, `iterations_used` excludes the baseline, and it cannot exceed `max_iterations`. Every iteration cites evidence; non-baseline iterations name separate builders and fresh critics.
- `best` must identify the highest verified score. The active artifact must be the best artifact before the run can pass.
- Use `BLIND` only for randomized, label-stripped comparison when `blinding_possible` is true. Use `UNBLINDED` with evidence explaining the constraint when true blinding is impossible, and `NOT_APPLICABLE` when no reference comparison exists.
- A durable goal uses `DURABLE_GOAL` and a non-empty `goal_ref`. Otherwise use `ACTIVE_TURN_ONLY` and `null`.
- The integration review names every criterion and iteration builder and uses a critic that was neither a builder nor an earlier iteration or criterion critic.
- A human gate has `id`, `required`, `blocking`, and `state`: `PENDING`, `APPROVED`, `DENIED`, or `NOT_REQUIRED`. A blocking pending gate returns `HUMAN_GATE` immediately; a required pending gate prevents final passage. A required or blocking denial returns `BLOCKED` until the run is stopped or explicitly rescoped.
- `blockers` contains short non-secret reasons. Never place credentials, private payloads, customer data, or raw secret-bearing diagnostics in the workbench.

## Gate command

Run after every judged iteration:

```bash
python3 <skill-directory>/scripts/evaluate_workbench.py workbench.json
```

For the final assertion:

```bash
python3 <skill-directory>/scripts/evaluate_workbench.py workbench.json --expect PASSED
```

Without `--expect`, valid non-passing states return exit code `0` so the loop can continue. A malformed workbench returns `2`. With `--expect`, a different valid state returns `1`.
