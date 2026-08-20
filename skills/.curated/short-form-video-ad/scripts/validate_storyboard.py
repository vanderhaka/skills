#!/usr/bin/env python3
"""Validate the portable short-form video ad storyboard contract."""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any


TOP_LEVEL_FIELDS = {
    "schema_version",
    "storyboard_id",
    "status",
    "concept",
    "master",
    "platforms",
    "claims",
    "rights",
    "shots",
    "approvals",
    "open_questions",
}

SHOT_FIELDS = {
    "shot_id",
    "start_s",
    "end_s",
    "purpose",
    "source_strategy",
    "visual_action",
    "framing_camera_motion",
    "voiceover_dialogue",
    "on_screen_text",
    "sound",
    "safe_zone_notes",
    "required_rights",
    "qa_intent",
}

SOURCE_STRATEGIES = {
    "supplied",
    "commissioned",
    "stock",
    "generate",
    "motion-graphics",
}

CLAIM_STATUSES = {"supported", "substantiation-pending", "remove"}
RIGHTS_STATUSES = {"approved", "unknown", "blocked", "expired"}
TOLERANCE = 0.01


def is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def missing_fields(value: Any, required: set[str]) -> list[str]:
    if not isinstance(value, dict):
        return sorted(required)
    return sorted(field for field in required if field not in value)


def validate_storyboard(data: Any) -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["root must be a JSON object"]

    for field in missing_fields(data, TOP_LEVEL_FIELDS):
        errors.append(f"missing top-level field: {field}")

    if data.get("schema_version") != "1.0":
        errors.append("schema_version must be '1.0'")

    master = data.get("master")
    for field in missing_fields(master, {"ratio", "width", "height", "fps", "duration_s"}):
        errors.append(f"master missing field: {field}")

    duration = master.get("duration_s") if isinstance(master, dict) else None
    if not is_number(duration) or duration <= 0:
        errors.append("master.duration_s must be a positive number")

    platforms = data.get("platforms")
    if not isinstance(platforms, list) or not platforms or not all(isinstance(item, str) and item for item in platforms):
        errors.append("platforms must be a non-empty list of strings")

    rights = data.get("rights")
    rights_ids: set[str] = set()
    if not isinstance(rights, list):
        errors.append("rights must be a list")
    else:
        for index, entry in enumerate(rights):
            if not isinstance(entry, dict):
                errors.append(f"rights[{index}] must be an object")
                continue
            asset_id = entry.get("asset_id")
            if not isinstance(asset_id, str) or not asset_id:
                errors.append(f"rights[{index}].asset_id must be a non-empty string")
            elif asset_id in rights_ids:
                errors.append(f"duplicate rights asset_id: {asset_id}")
            else:
                rights_ids.add(asset_id)
            if entry.get("status") not in RIGHTS_STATUSES:
                errors.append(f"rights[{index}].status must be one of {sorted(RIGHTS_STATUSES)}")

    claims = data.get("claims")
    if not isinstance(claims, list):
        errors.append("claims must be a list")
    else:
        claim_ids: set[str] = set()
        for index, claim in enumerate(claims):
            if not isinstance(claim, dict):
                errors.append(f"claims[{index}] must be an object")
                continue
            claim_id = claim.get("claim_id")
            if not isinstance(claim_id, str) or not claim_id:
                errors.append(f"claims[{index}].claim_id must be a non-empty string")
            elif claim_id in claim_ids:
                errors.append(f"duplicate claim_id: {claim_id}")
            else:
                claim_ids.add(claim_id)
            if claim.get("status") not in CLAIM_STATUSES:
                errors.append(f"claims[{index}].status must be one of {sorted(CLAIM_STATUSES)}")

    shots = data.get("shots")
    if not isinstance(shots, list) or not shots:
        errors.append("shots must be a non-empty list")
        return errors

    previous_end = 0.0
    shot_ids: set[str] = set()
    for index, shot in enumerate(shots):
        label = f"shots[{index}]"
        if not isinstance(shot, dict):
            errors.append(f"{label} must be an object")
            continue
        for field in missing_fields(shot, SHOT_FIELDS):
            errors.append(f"{label} missing field: {field}")

        shot_id = shot.get("shot_id")
        if not isinstance(shot_id, str) or not shot_id:
            errors.append(f"{label}.shot_id must be a non-empty string")
        elif shot_id in shot_ids:
            errors.append(f"duplicate shot_id: {shot_id}")
        else:
            shot_ids.add(shot_id)

        start = shot.get("start_s")
        end = shot.get("end_s")
        if not is_number(start) or not is_number(end):
            errors.append(f"{label} start_s and end_s must be finite numbers")
        else:
            if start < 0 or end <= start:
                errors.append(f"{label} must have 0 <= start_s < end_s")
            if abs(start - previous_end) > TOLERANCE:
                relation = "gap" if start > previous_end else "overlap"
                errors.append(f"{label} has a {relation}: expected start_s {previous_end:g}, got {start:g}")
            previous_end = float(end)

        if shot.get("source_strategy") not in SOURCE_STRATEGIES:
            errors.append(f"{label}.source_strategy must be one of {sorted(SOURCE_STRATEGIES)}")

        text = shot.get("on_screen_text")
        if not isinstance(text, dict) or "exact_copy" not in text or "composition_only" not in text:
            errors.append(f"{label}.on_screen_text must include exact_copy and composition_only")
        elif text.get("exact_copy") and text.get("composition_only") is not True:
            errors.append(f"{label} exact on-screen copy must use composition_only: true")

        required_rights = shot.get("required_rights")
        if not isinstance(required_rights, list) or not all(isinstance(item, str) for item in required_rights):
            errors.append(f"{label}.required_rights must be a list of asset IDs")
        else:
            for asset_id in required_rights:
                if asset_id not in rights_ids:
                    errors.append(f"{label} references missing rights asset_id: {asset_id}")

        qa_intent = shot.get("qa_intent")
        if not isinstance(qa_intent, list) or not qa_intent:
            errors.append(f"{label}.qa_intent must be a non-empty list")

        if shot.get("source_strategy") == "generate":
            spec = shot.get("generation_spec")
            for field in missing_fields(spec, {"positive_prompt", "negative_constraints", "minimum_duration_s"}):
                errors.append(f"{label}.generation_spec missing field: {field}")
            if isinstance(spec, dict):
                if not isinstance(spec.get("positive_prompt"), str) or not spec.get("positive_prompt", "").strip():
                    errors.append(f"{label}.generation_spec.positive_prompt must be non-empty")
                constraints = spec.get("negative_constraints")
                if not isinstance(constraints, list) or not all(isinstance(item, str) for item in constraints):
                    errors.append(f"{label}.generation_spec.negative_constraints must be a list of strings")
                minimum_duration = spec.get("minimum_duration_s")
                if not is_number(minimum_duration) or minimum_duration <= 0:
                    errors.append(f"{label}.generation_spec.minimum_duration_s must be positive")
                elif is_number(start) and is_number(end) and minimum_duration > (end - start) + TOLERANCE:
                    errors.append(f"{label}.generation_spec.minimum_duration_s exceeds the shot duration")

    if is_number(duration) and abs(previous_end - duration) > TOLERANCE:
        errors.append(f"last shot must end at master.duration_s {duration:g}, got {previous_end:g}")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("storyboard", type=Path, help="Path to storyboard JSON")
    args = parser.parse_args()

    try:
        data = json.loads(args.storyboard.read_text(encoding="utf-8"))
    except FileNotFoundError:
        print(f"FAIL {args.storyboard}: file not found", file=sys.stderr)
        return 2
    except json.JSONDecodeError as error:
        print(f"FAIL {args.storyboard}: invalid JSON at line {error.lineno}, column {error.colno}", file=sys.stderr)
        return 2

    errors = validate_storyboard(data)
    if errors:
        print(f"FAIL {args.storyboard}: {len(errors)} validation error(s)", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1

    shots = data["shots"]
    print(f"PASS {args.storyboard}: {len(shots)} shots, {data['master']['duration_s']:g}s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
