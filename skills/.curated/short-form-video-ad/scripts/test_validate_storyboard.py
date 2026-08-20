#!/usr/bin/env python3
"""Focused tests for the storyboard validator."""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path


SCRIPT_DIR = Path(__file__).resolve().parent
SKILL_DIR = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

from validate_storyboard import validate_storyboard  # noqa: E402


class ValidateStoryboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        example_path = SKILL_DIR / "references" / "example-storyboard.json"
        cls.example = json.loads(example_path.read_text(encoding="utf-8"))

    def test_example_storyboard_passes(self) -> None:
        self.assertEqual(validate_storyboard(copy.deepcopy(self.example)), [])

    def test_timing_gap_fails(self) -> None:
        storyboard = copy.deepcopy(self.example)
        storyboard["shots"][1]["start_s"] = 4
        errors = validate_storyboard(storyboard)
        self.assertTrue(any("has a gap" in error for error in errors), errors)

    def test_exact_copy_must_use_composition(self) -> None:
        storyboard = copy.deepcopy(self.example)
        storyboard["shots"][0]["on_screen_text"]["composition_only"] = False
        errors = validate_storyboard(storyboard)
        self.assertTrue(any("composition_only: true" in error for error in errors), errors)

    def test_missing_rights_reference_fails(self) -> None:
        storyboard = copy.deepcopy(self.example)
        storyboard["shots"][0]["required_rights"] = ["missing-asset"]
        errors = validate_storyboard(storyboard)
        self.assertTrue(any("missing rights asset_id" in error for error in errors), errors)


if __name__ == "__main__":
    unittest.main()
