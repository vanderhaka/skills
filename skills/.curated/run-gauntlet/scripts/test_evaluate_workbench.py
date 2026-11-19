#!/usr/bin/env python3
"""Focused tests for the Gauntlet workbench state gate."""

from __future__ import annotations

import copy
import sys
import unittest
from pathlib import Path


SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from evaluate_workbench import evaluate_workbench, validate_workbench  # noqa: E402


def passing_workbench() -> dict:
    return {
        "schema_version": "1.0",
        "mission": "Let a buyer complete checkout without assistance",
        "persistence": {"mode": "ACTIVE_TURN_ONLY", "goal_ref": None},
        "quality_bar": {
            "name": "Checkout acceptance rubric v1",
            "comparable": True,
            "pass_score": 85,
            "evaluator": {
                "id": "checkout-rubric",
                "version": "1",
                "validated": True,
                "validation_evidence": ["evidence/calibration.json"],
            },
            "comparison": {
                "blinding_possible": True,
                "mode": "BLIND",
                "evidence": ["evidence/a-b-map.json"],
            },
        },
        "budget": {"max_iterations": 6, "iterations_used": 1},
        "plateau": {
            "window": 2,
            "min_delta": 1,
            "strategy_changes": 0,
            "last_strategy_change_iteration": None,
        },
        "criteria": [
            {
                "id": "C1",
                "text": "Buyer completes checkout",
                "required": True,
                "hard_gate": True,
                "weight": 60,
                "pass_threshold": 85,
                "verdict": "PASS",
                "score": 92,
                "evidence": ["evidence/task-run.json"],
                "builder_id": "builder-1",
                "critic_id": "critic-1",
            },
            {
                "id": "C2",
                "text": "Interface meets the reference bar",
                "required": True,
                "hard_gate": False,
                "weight": 40,
                "pass_threshold": 80,
                "verdict": "PASS",
                "score": 88,
                "evidence": ["evidence/visual-review.json"],
                "builder_id": "builder-1",
                "critic_id": "critic-2",
            },
        ],
        "integration": {
            "verdict": "PASS",
            "evidence": ["evidence/integration.json"],
            "builder_ids": ["builder-1"],
            "critic_id": "integration-critic",
        },
        "human_gates": [],
        "iterations": [
            {
                "number": 0,
                "score": 55,
                "artifact_ref": "artifacts/baseline",
                "evidence": ["evidence/baseline.json"],
                "builder_id": None,
                "critic_id": "baseline-critic",
            },
            {
                "number": 1,
                "score": 90.4,
                "artifact_ref": "artifacts/candidate-1",
                "evidence": ["evidence/iteration-1.json"],
                "builder_id": "builder-1",
                "critic_id": "round-critic-1",
            },
        ],
        "best": {"iteration": 1, "score": 90.4, "artifact_ref": "artifacts/candidate-1"},
        "active_artifact_ref": "artifacts/candidate-1",
        "blockers": [],
    }


def set_failing_evaluation(workbench: dict) -> None:
    workbench["criteria"][0].update(
        {"verdict": "FAIL", "score": 50, "evidence": ["evidence/failure.json"]}
    )
    workbench["integration"] = {
        "verdict": "PENDING",
        "evidence": [],
        "builder_ids": ["builder-1"],
        "critic_id": None,
    }


def set_iterations(workbench: dict, scores: list[float]) -> None:
    workbench["iterations"] = [
        {
            "number": index,
            "score": score,
            "artifact_ref": f"artifacts/candidate-{index}",
            "evidence": [f"evidence/iteration-{index}.json"],
            "builder_id": None if index == 0 else "builder-1",
            "critic_id": f"round-critic-{index}",
        }
        for index, score in enumerate(scores)
    ]
    best_iteration = max(range(len(scores)), key=scores.__getitem__)
    workbench["best"] = {
        "iteration": best_iteration,
        "score": scores[best_iteration],
        "artifact_ref": f"artifacts/candidate-{best_iteration}",
    }
    workbench["active_artifact_ref"] = f"artifacts/candidate-{best_iteration}"
    workbench["budget"]["iterations_used"] = len(scores) - 1


class WorkbenchGateTests(unittest.TestCase):
    def evaluate(self, workbench: dict) -> dict:
        errors = validate_workbench(workbench)
        self.assertEqual(errors, [])
        return evaluate_workbench(workbench)

    def test_complete_independent_evidence_passes(self) -> None:
        result = self.evaluate(passing_workbench())
        self.assertEqual(result["status"], "PASSED")
        self.assertEqual(result["next_action"], "STOP")

    def test_unvalidated_evaluator_blocks_false_pass(self) -> None:
        workbench = passing_workbench()
        workbench["quality_bar"]["evaluator"]["validated"] = False
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "BLOCKED")
        self.assertIn("evaluator is not validated with evidence", result["reasons"])

    def test_available_blinding_is_required(self) -> None:
        workbench = passing_workbench()
        workbench["quality_bar"]["comparison"]["mode"] = "UNBLINDED"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "BLOCKED")

    def test_impossible_blinding_cannot_claim_blind(self) -> None:
        workbench = passing_workbench()
        workbench["quality_bar"]["comparison"]["blinding_possible"] = False
        errors = validate_workbench(workbench)
        self.assertTrue(any("cannot be BLIND" in error for error in errors), errors)

    def test_self_judged_criterion_cannot_pass(self) -> None:
        workbench = passing_workbench()
        workbench["criteria"][0]["critic_id"] = "builder-1"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertTrue(any("self-judged" in reason for reason in result["reasons"]))

    def test_pending_required_gate_returns_human_gate(self) -> None:
        workbench = passing_workbench()
        workbench["human_gates"] = [
            {"id": "deploy", "required": True, "blocking": False, "state": "PENDING"}
        ]
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "HUMAN_GATE")

    def test_pending_blocking_gate_cannot_hide_as_optional(self) -> None:
        workbench = passing_workbench()
        workbench["human_gates"] = [
            {"id": "deploy", "required": False, "blocking": True, "state": "PENDING"}
        ]
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "HUMAN_GATE")

    def test_optional_nonblocking_gate_does_not_block_pass(self) -> None:
        workbench = passing_workbench()
        workbench["human_gates"] = [
            {"id": "nice-to-have", "required": False, "blocking": False, "state": "PENDING"}
        ]
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "PASSED")

    def test_expired_budget_stops_without_false_success(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        workbench["budget"]["max_iterations"] = 1
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "BUDGET_STOP")

    def test_success_on_final_budgeted_iteration_still_passes(self) -> None:
        workbench = passing_workbench()
        workbench["budget"]["max_iterations"] = 1
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "PASSED")

    def test_iterations_cannot_exceed_budget(self) -> None:
        workbench = passing_workbench()
        set_iterations(workbench, [55, 80, 90.4])
        workbench["budget"]["max_iterations"] = 1
        errors = validate_workbench(workbench)
        self.assertTrue(any("cannot exceed" in error for error in errors), errors)

    def test_first_plateau_requests_strategy_change(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [50, 50.2, 50.5])
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertEqual(result["next_action"], "CHANGE_STRATEGY")

    def test_post_strategy_plateau_stalls(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [50, 50.2, 50.5, 50.6, 50.7])
        workbench["plateau"].update(
            {
                "strategy_changes": 1,
                "last_strategy_change_iteration": 2,
            }
        )
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "STALLED")

    def test_worse_active_candidate_must_restore_best(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [55, 70, 60])
        workbench["active_artifact_ref"] = "artifacts/candidate-2"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertEqual(result["next_action"], "RESTORE_BEST")

    def test_plateau_uses_latest_window_after_early_gain(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [50, 60, 60, 60])
        workbench["plateau"].update({"window": 2, "min_delta": 1})
        workbench["budget"]["max_iterations"] = 6
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertEqual(result["next_action"], "CHANGE_STRATEGY")

    def test_budget_stop_restores_best_before_stopping(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [55, 70, 60])
        workbench["budget"]["max_iterations"] = 2
        workbench["active_artifact_ref"] = "artifacts/candidate-2"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "BUDGET_STOP")
        self.assertEqual(result["next_action"], "RESTORE_BEST_THEN_STOP")

    def test_stalled_restores_best_before_stopping(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [50, 50.2, 50.5, 50.6, 50.4])
        workbench["plateau"].update({"strategy_changes": 1, "last_strategy_change_iteration": 2})
        workbench["budget"]["max_iterations"] = 6
        workbench["active_artifact_ref"] = "artifacts/candidate-4"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "STALLED")
        self.assertEqual(result["next_action"], "RESTORE_BEST_THEN_STOP")

    def test_overall_score_must_match_weighted_criteria(self) -> None:
        workbench = passing_workbench()
        workbench["iterations"][1]["score"] = 99
        workbench["best"]["score"] = 99
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertTrue(any("weighted criterion" in reason for reason in result["reasons"]))

    def test_integration_must_name_every_builder(self) -> None:
        workbench = passing_workbench()
        workbench["criteria"][1]["builder_id"] = "builder-2"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertTrue(any("integration review" in reason for reason in result["reasons"]))

    def test_integration_critic_must_be_fresh(self) -> None:
        workbench = passing_workbench()
        workbench["integration"]["critic_id"] = "critic-1"
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "RUNNING")
        self.assertTrue(any("integration review" in reason for reason in result["reasons"]))

    def test_retry_critics_must_be_fresh(self) -> None:
        workbench = passing_workbench()
        set_failing_evaluation(workbench)
        set_iterations(workbench, [55, 60, 65])
        workbench["iterations"][2]["critic_id"] = workbench["iterations"][1]["critic_id"]
        errors = validate_workbench(workbench)
        self.assertTrue(any("critic must be fresh" in error for error in errors), errors)

    def test_explicit_blocker_returns_blocked_without_echoing_it(self) -> None:
        workbench = passing_workbench()
        workbench["blockers"] = ["private dependency detail"]
        result = self.evaluate(workbench)
        self.assertEqual(result["status"], "BLOCKED")
        self.assertNotIn("private dependency detail", " ".join(result["reasons"]))

    def test_invalid_weight_total_fails_schema(self) -> None:
        workbench = passing_workbench()
        workbench["criteria"][0]["weight"] = 50
        errors = validate_workbench(workbench)
        self.assertTrue(any("weights must total 100" in error for error in errors), errors)

    def test_durable_goal_requires_reference(self) -> None:
        workbench = passing_workbench()
        workbench["persistence"] = {"mode": "DURABLE_GOAL", "goal_ref": None}
        errors = validate_workbench(workbench)
        self.assertTrue(any("DURABLE_GOAL requires" in error for error in errors), errors)


if __name__ == "__main__":
    unittest.main()
