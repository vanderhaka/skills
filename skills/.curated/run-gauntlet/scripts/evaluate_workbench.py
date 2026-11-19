#!/usr/bin/env python3
"""Validate a Gauntlet workbench and derive its honest run state."""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path
from typing import Any


TERMINAL_STATES = {"PASSED", "HUMAN_GATE", "STALLED", "BLOCKED", "BUDGET_STOP"}
ALL_STATES = TERMINAL_STATES | {"RUNNING"}
VERDICTS = {"PENDING", "PASS", "FAIL"}
GATE_STATES = {"PENDING", "APPROVED", "DENIED", "NOT_REQUIRED"}
COMPARISON_MODES = {"BLIND", "UNBLINDED", "NOT_APPLICABLE"}
PERSISTENCE_MODES = {"ACTIVE_TURN_ONLY", "DURABLE_GOAL"}
SAFE_ID = re.compile(r"^[A-Za-z0-9._-]+$")
TOLERANCE = 0.01


def is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def is_integer(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def is_nonempty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def is_string_list(value: Any, *, allow_empty: bool = True) -> bool:
    return (
        isinstance(value, list)
        and (allow_empty or bool(value))
        and all(is_nonempty_string(item) for item in value)
    )


def valid_id(value: Any) -> bool:
    return is_nonempty_string(value) and SAFE_ID.fullmatch(value) is not None


def validate_workbench(data: Any) -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["root must be a JSON object"]

    required = {
        "schema_version",
        "mission",
        "persistence",
        "quality_bar",
        "budget",
        "plateau",
        "criteria",
        "integration",
        "human_gates",
        "iterations",
        "best",
        "active_artifact_ref",
        "blockers",
    }
    for field in sorted(required - data.keys()):
        errors.append(f"missing top-level field: {field}")

    if data.get("schema_version") != "1.0":
        errors.append("schema_version must be '1.0'")
    if not is_nonempty_string(data.get("mission")):
        errors.append("mission must be a non-empty string")

    persistence = data.get("persistence")
    if not isinstance(persistence, dict):
        errors.append("persistence must be an object")
    else:
        mode = persistence.get("mode")
        goal_ref = persistence.get("goal_ref")
        if mode not in PERSISTENCE_MODES:
            errors.append(f"persistence.mode must be one of {sorted(PERSISTENCE_MODES)}")
        elif mode == "DURABLE_GOAL" and not is_nonempty_string(goal_ref):
            errors.append("DURABLE_GOAL requires a non-empty persistence.goal_ref")
        elif mode == "ACTIVE_TURN_ONLY" and goal_ref is not None:
            errors.append("ACTIVE_TURN_ONLY requires persistence.goal_ref to be null")

    quality_bar = data.get("quality_bar")
    if not isinstance(quality_bar, dict):
        errors.append("quality_bar must be an object")
    else:
        if not is_nonempty_string(quality_bar.get("name")):
            errors.append("quality_bar.name must be a non-empty string")
        if not isinstance(quality_bar.get("comparable"), bool):
            errors.append("quality_bar.comparable must be a boolean")
        pass_score = quality_bar.get("pass_score")
        if not is_number(pass_score) or not 0 <= pass_score <= 100:
            errors.append("quality_bar.pass_score must be between 0 and 100")

        evaluator = quality_bar.get("evaluator")
        if not isinstance(evaluator, dict):
            errors.append("quality_bar.evaluator must be an object")
        else:
            for field in ("id", "version"):
                if not valid_id(evaluator.get(field)):
                    errors.append(f"quality_bar.evaluator.{field} must be a safe non-empty identifier")
            if not isinstance(evaluator.get("validated"), bool):
                errors.append("quality_bar.evaluator.validated must be a boolean")
            if not is_string_list(evaluator.get("validation_evidence")):
                errors.append("quality_bar.evaluator.validation_evidence must be a list of strings")

        comparison = quality_bar.get("comparison")
        if not isinstance(comparison, dict):
            errors.append("quality_bar.comparison must be an object")
        else:
            blinding_possible = comparison.get("blinding_possible")
            comparison_mode = comparison.get("mode")
            comparison_evidence = comparison.get("evidence")
            if not isinstance(blinding_possible, bool):
                errors.append("quality_bar.comparison.blinding_possible must be a boolean")
            if comparison_mode not in COMPARISON_MODES:
                errors.append(f"quality_bar.comparison.mode must be one of {sorted(COMPARISON_MODES)}")
            if not is_string_list(comparison_evidence):
                errors.append("quality_bar.comparison.evidence must be a list of strings")
            elif comparison_mode in {"BLIND", "UNBLINDED"} and not comparison_evidence:
                errors.append(f"{comparison_mode} comparison requires evidence")
            if blinding_possible is False and comparison_mode == "BLIND":
                errors.append("comparison cannot be BLIND when blinding_possible is false")

    budget = data.get("budget")
    if not isinstance(budget, dict):
        errors.append("budget must be an object")
    else:
        max_iterations = budget.get("max_iterations")
        iterations_used = budget.get("iterations_used")
        if not is_integer(max_iterations) or max_iterations < 1:
            errors.append("budget.max_iterations must be a positive integer")
        if not is_integer(iterations_used) or iterations_used < 0:
            errors.append("budget.iterations_used must be a non-negative integer")
        if is_integer(max_iterations) and is_integer(iterations_used) and iterations_used > max_iterations:
            errors.append("budget.iterations_used cannot exceed budget.max_iterations")

    plateau = data.get("plateau")
    if not isinstance(plateau, dict):
        errors.append("plateau must be an object")
    else:
        window = plateau.get("window")
        min_delta = plateau.get("min_delta")
        strategy_changes = plateau.get("strategy_changes")
        last_change = plateau.get("last_strategy_change_iteration")
        if not is_integer(window) or window < 2:
            errors.append("plateau.window must be an integer of at least 2")
        if not is_number(min_delta) or min_delta <= 0:
            errors.append("plateau.min_delta must be a positive number")
        if strategy_changes not in {0, 1}:
            errors.append("plateau.strategy_changes must be 0 or 1")
        elif strategy_changes == 0 and last_change is not None:
            errors.append("last_strategy_change_iteration must be null before a strategy change")
        elif strategy_changes == 1 and (not is_integer(last_change) or last_change < 1):
            errors.append("one strategy change requires a positive last_strategy_change_iteration")

    criteria = data.get("criteria")
    criterion_ids: set[str] = set()
    weight_total = 0.0
    if not isinstance(criteria, list) or not criteria:
        errors.append("criteria must be a non-empty list")
    else:
        for index, criterion in enumerate(criteria):
            label = f"criteria[{index}]"
            if not isinstance(criterion, dict):
                errors.append(f"{label} must be an object")
                continue
            criterion_id = criterion.get("id")
            if not valid_id(criterion_id):
                errors.append(f"{label}.id must be a safe non-empty identifier")
            elif criterion_id in criterion_ids:
                errors.append(f"duplicate criterion id: {criterion_id}")
            else:
                criterion_ids.add(criterion_id)
            if not is_nonempty_string(criterion.get("text")):
                errors.append(f"{label}.text must be a non-empty string")
            if not isinstance(criterion.get("required"), bool):
                errors.append(f"{label}.required must be a boolean")
            if not isinstance(criterion.get("hard_gate"), bool):
                errors.append(f"{label}.hard_gate must be a boolean")
            elif criterion.get("hard_gate") and criterion.get("required") is False:
                errors.append(f"{label} cannot be a hard gate when required is false")
            weight = criterion.get("weight")
            if not is_number(weight) or weight <= 0:
                errors.append(f"{label}.weight must be a positive number")
            else:
                weight_total += float(weight)
            threshold = criterion.get("pass_threshold")
            if not is_number(threshold) or not 0 <= threshold <= 100:
                errors.append(f"{label}.pass_threshold must be between 0 and 100")
            verdict = criterion.get("verdict")
            if verdict not in VERDICTS:
                errors.append(f"{label}.verdict must be one of {sorted(VERDICTS)}")
            score = criterion.get("score")
            if verdict == "PENDING":
                if score is not None:
                    errors.append(f"{label}.score must be null while pending")
            elif not is_number(score) or not 0 <= score <= 100:
                errors.append(f"{label}.score must be between 0 and 100 after evaluation")
            if not is_string_list(criterion.get("evidence")):
                errors.append(f"{label}.evidence must be a list of strings")
            if not valid_id(criterion.get("builder_id")):
                errors.append(f"{label}.builder_id must be a safe non-empty identifier")
            critic_id = criterion.get("critic_id")
            if verdict == "PENDING":
                if critic_id is not None:
                    errors.append(f"{label}.critic_id must be null while pending")
            elif not valid_id(critic_id):
                errors.append(f"{label}.critic_id must be a safe non-empty identifier after evaluation")
        if abs(weight_total - 100.0) > TOLERANCE:
            errors.append(f"criteria weights must total 100, got {weight_total:g}")

    integration = data.get("integration")
    if not isinstance(integration, dict):
        errors.append("integration must be an object")
    else:
        verdict = integration.get("verdict")
        if verdict not in VERDICTS:
            errors.append(f"integration.verdict must be one of {sorted(VERDICTS)}")
        if not is_string_list(integration.get("evidence")):
            errors.append("integration.evidence must be a list of strings")
        if not is_string_list(integration.get("builder_ids"), allow_empty=False):
            errors.append("integration.builder_ids must be a non-empty list of strings")
        critic_id = integration.get("critic_id")
        if verdict == "PENDING":
            if critic_id is not None:
                errors.append("integration.critic_id must be null while pending")
        elif not valid_id(critic_id):
            errors.append("integration.critic_id must be a safe non-empty identifier after evaluation")

    gates = data.get("human_gates")
    gate_ids: set[str] = set()
    if not isinstance(gates, list):
        errors.append("human_gates must be a list")
    else:
        for index, gate in enumerate(gates):
            label = f"human_gates[{index}]"
            if not isinstance(gate, dict):
                errors.append(f"{label} must be an object")
                continue
            gate_id = gate.get("id")
            if not valid_id(gate_id):
                errors.append(f"{label}.id must be a safe non-empty identifier")
            elif gate_id in gate_ids:
                errors.append(f"duplicate human gate id: {gate_id}")
            else:
                gate_ids.add(gate_id)
            if not isinstance(gate.get("required"), bool):
                errors.append(f"{label}.required must be a boolean")
            if not isinstance(gate.get("blocking"), bool):
                errors.append(f"{label}.blocking must be a boolean")
            if gate.get("state") not in GATE_STATES:
                errors.append(f"{label}.state must be one of {sorted(GATE_STATES)}")
            if gate.get("required") is True and gate.get("state") == "NOT_REQUIRED":
                errors.append(f"{label} cannot be required and NOT_REQUIRED")

    iterations = data.get("iterations")
    iteration_critic_ids: set[str] = set()
    if not isinstance(iterations, list) or not iterations:
        errors.append("iterations must be a non-empty list containing the baseline")
    else:
        for index, iteration in enumerate(iterations):
            label = f"iterations[{index}]"
            if not isinstance(iteration, dict):
                errors.append(f"{label} must be an object")
                continue
            if iteration.get("number") != index:
                errors.append(f"{label}.number must be {index}")
            score = iteration.get("score")
            if not is_number(score) or not 0 <= score <= 100:
                errors.append(f"{label}.score must be between 0 and 100")
            if not is_nonempty_string(iteration.get("artifact_ref")):
                errors.append(f"{label}.artifact_ref must be a non-empty string")
            if not is_string_list(iteration.get("evidence"), allow_empty=False):
                errors.append(f"{label}.evidence must be a non-empty list of strings")
            builder_id = iteration.get("builder_id")
            critic_id = iteration.get("critic_id")
            if index == 0:
                if builder_id is not None:
                    errors.append("iterations[0].builder_id must be null for the baseline")
            elif not valid_id(builder_id):
                errors.append(f"{label}.builder_id must be a safe non-empty identifier")
            if not valid_id(critic_id):
                errors.append(f"{label}.critic_id must be a safe non-empty identifier")
            elif critic_id in iteration_critic_ids:
                errors.append(f"iteration critic must be fresh: {critic_id}")
            else:
                iteration_critic_ids.add(critic_id)
            if index > 0 and critic_id == builder_id:
                errors.append(f"{label} cannot be self-judged")
        iterations_used = budget.get("iterations_used") if isinstance(budget, dict) else None
        if is_integer(iterations_used) and iterations_used != len(iterations) - 1:
            errors.append("budget.iterations_used must equal the number of non-baseline iterations")
        last_change = plateau.get("last_strategy_change_iteration") if isinstance(plateau, dict) else None
        if is_integer(last_change) and is_integer(iterations_used) and last_change > iterations_used:
            errors.append("last_strategy_change_iteration cannot exceed iterations_used")

    best = data.get("best")
    if not isinstance(best, dict):
        errors.append("best must be an object")
    else:
        if not is_integer(best.get("iteration")) or best.get("iteration", -1) < 0:
            errors.append("best.iteration must be a non-negative integer")
        if not is_number(best.get("score")) or not 0 <= best.get("score", -1) <= 100:
            errors.append("best.score must be between 0 and 100")
        if not is_nonempty_string(best.get("artifact_ref")):
            errors.append("best.artifact_ref must be a non-empty string")

    if not is_nonempty_string(data.get("active_artifact_ref")):
        errors.append("active_artifact_ref must be a non-empty string")
    if not is_string_list(data.get("blockers")):
        errors.append("blockers must be a list of strings")

    return errors


def plateau_reached(data: dict[str, Any]) -> bool:
    plateau = data["plateau"]
    iterations = data["iterations"]
    phase_start = plateau["last_strategy_change_iteration"] or 0
    latest_iteration = iterations[-1]["number"]
    if latest_iteration - phase_start < plateau["window"]:
        return False
    # Compare against the best score before the latest full window, never
    # reaching back past the current strategy phase.
    window_start = max(phase_start, latest_iteration - plateau["window"])
    window_start_best = max(item["score"] for item in iterations[: window_start + 1])
    current_best = max(item["score"] for item in iterations)
    return current_best - window_start_best < plateau["min_delta"]


def evaluate_workbench(data: dict[str, Any]) -> dict[str, Any]:
    quality_bar = data["quality_bar"]
    evaluator = quality_bar["evaluator"]
    comparison = quality_bar["comparison"]
    iterations = data["iterations"]
    recorded_best = data["best"]
    actual_best_score = max(item["score"] for item in iterations)
    matching_best = [item for item in iterations if abs(item["score"] - actual_best_score) <= TOLERANCE]

    reasons: list[str] = []
    warnings: list[str] = []

    if not quality_bar["comparable"]:
        reasons.append("quality bar is not comparable")
    if not evaluator["validated"] or not evaluator["validation_evidence"]:
        reasons.append("evaluator is not validated with evidence")
    if comparison["blinding_possible"] and comparison["mode"] != "BLIND":
        reasons.append("blind comparison is possible but was not used")
    if comparison["mode"] == "BLIND" and not comparison["evidence"]:
        reasons.append("blind comparison has no assignment evidence")
    if not comparison["blinding_possible"] and comparison["mode"] == "UNBLINDED":
        warnings.append("comparison is unblinded; report lower confidence")
    if data["blockers"]:
        reasons.extend(f"blocker: {index}" for index, _ in enumerate(data["blockers"], start=1))

    best_matches = any(
        recorded_best["iteration"] == item["number"]
        and abs(recorded_best["score"] - item["score"]) <= TOLERANCE
        and recorded_best["artifact_ref"] == item["artifact_ref"]
        for item in matching_best
    )
    if not best_matches:
        reasons.append("recorded best does not match the highest verified iteration")

    contract_blocked = bool(reasons)
    if contract_blocked:
        return {
            "status": "BLOCKED",
            "score": actual_best_score,
            "iteration": data["budget"]["iterations_used"],
            "next_action": "FIX_CONTRACT",
            "reasons": reasons,
            "warnings": warnings,
        }

    criteria_ready = True
    criterion_gaps: list[str] = []
    for criterion in data["criteria"]:
        if not criterion["required"]:
            continue
        if criterion["verdict"] != "PASS":
            criteria_ready = False
            criterion_gaps.append(f"{criterion['id']} is {criterion['verdict']}")
            continue
        if criterion["score"] < criterion["pass_threshold"]:
            criteria_ready = False
            criterion_gaps.append(f"{criterion['id']} is below threshold")
        if not criterion["evidence"]:
            criteria_ready = False
            criterion_gaps.append(f"{criterion['id']} has no evidence")
        if criterion["critic_id"] == criterion["builder_id"]:
            criteria_ready = False
            criterion_gaps.append(f"{criterion['id']} was self-judged")

    all_criteria_scored = all(criterion["score"] is not None for criterion in data["criteria"])
    weighted_score = None
    if all_criteria_scored:
        weighted_score = sum(
            criterion["score"] * criterion["weight"] / 100 for criterion in data["criteria"]
        )
    score_consistent = (
        weighted_score is not None
        and abs(recorded_best["score"] - weighted_score) <= TOLERANCE
    )
    if not score_consistent:
        criterion_gaps.append("best score does not match the weighted criterion scores")

    integration = data["integration"]
    criterion_builder_ids = {criterion["builder_id"] for criterion in data["criteria"]}
    iteration_builder_ids = {
        iteration["builder_id"]
        for iteration in data["iterations"][1:]
    }
    iteration_critic_ids = {iteration["critic_id"] for iteration in data["iterations"]}
    all_builder_ids = criterion_builder_ids | iteration_builder_ids
    criterion_critic_ids = {
        criterion["critic_id"]
        for criterion in data["criteria"]
        if criterion["critic_id"] is not None
    }
    integration_builder_ids = set(integration["builder_ids"])
    integration_ready = (
        integration["verdict"] == "PASS"
        and bool(integration["evidence"])
        and integration_builder_ids == all_builder_ids
        and integration["critic_id"] not in integration_builder_ids
        and integration["critic_id"] not in criterion_critic_ids
        and integration["critic_id"] not in iteration_critic_ids
    )
    if not integration_ready:
        criterion_gaps.append("fresh integration review has not passed")

    threshold_ready = recorded_best["score"] >= quality_bar["pass_score"]
    if not threshold_ready:
        criterion_gaps.append("best score is below the overall pass threshold")

    active_best = data["active_artifact_ref"] == recorded_best["artifact_ref"]
    if not active_best:
        criterion_gaps.append("best verified artifact is not active")

    denied_gates = [
        gate
        for gate in data["human_gates"]
        if gate["state"] == "DENIED" and (gate["required"] or gate["blocking"])
    ]
    required_pending = [
        gate
        for gate in data["human_gates"]
        if gate["state"] == "PENDING" and gate["required"]
    ]
    blocking_pending = [
        gate
        for gate in data["human_gates"]
        if gate["state"] == "PENDING" and gate["blocking"]
    ]

    if denied_gates:
        return {
            "status": "BLOCKED",
            "score": recorded_best["score"],
            "iteration": data["budget"]["iterations_used"],
            "next_action": "RESCOPE_OR_STOP",
            "reasons": ["a required human gate was denied"],
            "warnings": warnings,
        }

    pass_ready = (
        criteria_ready
        and score_consistent
        and integration_ready
        and threshold_ready
        and active_best
    )
    if pass_ready and not required_pending and not blocking_pending:
        return {
            "status": "PASSED",
            "score": recorded_best["score"],
            "iteration": data["budget"]["iterations_used"],
            "next_action": "STOP",
            "reasons": [],
            "warnings": warnings,
        }

    if blocking_pending or (pass_ready and required_pending):
        return {
            "status": "HUMAN_GATE",
            "score": recorded_best["score"],
            "iteration": data["budget"]["iterations_used"],
            "next_action": "REQUEST_APPROVAL",
            "reasons": ["a required or blocking human gate is pending"],
            "warnings": warnings,
        }

    budget = data["budget"]
    if budget["iterations_used"] >= budget["max_iterations"]:
        return {
            "status": "BUDGET_STOP",
            "score": recorded_best["score"],
            "iteration": budget["iterations_used"],
            "next_action": "STOP_OR_REQUEST_NEW_BUDGET" if active_best else "RESTORE_BEST_THEN_STOP",
            "reasons": criterion_gaps,
            "warnings": warnings,
        }

    if plateau_reached(data):
        if data["plateau"]["strategy_changes"] == 0:
            return {
                "status": "RUNNING",
                "score": recorded_best["score"],
                "iteration": budget["iterations_used"],
                "next_action": "CHANGE_STRATEGY",
                "reasons": criterion_gaps,
                "warnings": warnings,
            }
        return {
            "status": "STALLED",
            "score": recorded_best["score"],
            "iteration": budget["iterations_used"],
            "next_action": "STOP_OR_RESCOPE" if active_best else "RESTORE_BEST_THEN_STOP",
            "reasons": criterion_gaps,
            "warnings": warnings,
        }

    next_action = "RESTORE_BEST" if not active_best else "ITERATE"
    return {
        "status": "RUNNING",
        "score": recorded_best["score"],
        "iteration": budget["iterations_used"],
        "next_action": next_action,
        "reasons": criterion_gaps,
        "warnings": warnings,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbench", type=Path, help="Path to workbench.json")
    parser.add_argument("--expect", choices=sorted(ALL_STATES), help="Require an exact derived state")
    args = parser.parse_args()

    try:
        data = json.loads(args.workbench.read_text(encoding="utf-8"))
    except FileNotFoundError:
        print(json.dumps({"status": "BLOCKED", "errors": ["workbench file not found"]}))
        return 2
    except json.JSONDecodeError as error:
        print(
            json.dumps(
                {
                    "status": "BLOCKED",
                    "errors": [f"invalid JSON at line {error.lineno}, column {error.colno}"],
                }
            )
        )
        return 2

    errors = validate_workbench(data)
    if errors:
        print(json.dumps({"status": "BLOCKED", "errors": errors}, indent=2))
        return 2

    result = evaluate_workbench(data)
    print(json.dumps(result, indent=2))
    if args.expect and result["status"] != args.expect:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
