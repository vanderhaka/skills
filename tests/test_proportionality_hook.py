from __future__ import annotations

import importlib.util
import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock


ROOT = Path(__file__).resolve().parents[1]


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


hook = load_module(
    "proportionality_hook",
    ROOT / "hooks" / "proportionality" / "user_prompt_submit.py",
)
installer = load_module(
    "proportionality_installer",
    ROOT / "hooks" / "proportionality" / "install.py",
)


class ClassificationTests(unittest.TestCase):
    def test_non_implementation_question_gets_no_context(self):
        self.assertIsNone(hook.classify_prompt("What is the difference between these two skills?"))

    def test_small_visual_fix_is_bounded(self):
        self.assertEqual("BOUNDED", hook.classify_prompt("Fix the small spacing issue in the header component"))

    def test_normal_feature_is_standard(self):
        self.assertEqual("STANDARD", hook.classify_prompt("Add validation to the contact form"))

    def test_high_risk_overrides_simple_wording(self):
        self.assertEqual("FULL", hook.classify_prompt("Just make a simple fix to the auth permission check"))

    def test_terse_high_risk_actions_are_full(self):
        prompts = (
            "Add Stripe billing",
            "Implement payments",
            "Add a webhook",
            "Rotate production credentials",
            "Create a login page",
            "Build sign-up and sign-in",
        )
        for prompt in prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual("FULL", hook.classify_prompt(prompt))

    def test_common_high_risk_action_verbs_are_full(self):
        prompts = (
            "Integrate Stripe payments",
            "Set up webhook handling",
            "Configure authentication",
            "Harden the API permissions",
            "Upgrade the database schema",
            "Connect the app to Stripe",
            "Protect the admin route with RLS",
        )
        for prompt in prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual("FULL", hook.classify_prompt(prompt))

    def test_surface_only_work_is_not_promoted_by_context_nouns(self):
        prompts = (
            "Fix a typo in the production README.md",
            "Update the copy on the checkout page",
        )
        for prompt in prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual("BOUNDED", hook.classify_prompt(prompt))

    def test_high_risk_logic_is_not_downgraded_by_surface_words(self):
        prompts = (
            "Fix a typo in the auth permission check",
            "Fix the payment calculation typo",
            "Fix typo in permission string comparison",
            "Adjust the spacing and deploy to production",
            "Update the label in the payment calculation logic",
        )
        for prompt in prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual("FULL", hook.classify_prompt(prompt))

    def test_genuinely_broad_scope_is_full(self):
        self.assertEqual("FULL", hook.classify_prompt("Refactor this across the entire codebase"))

    def test_main_emits_documented_hook_shape(self):
        stdout = io.StringIO()
        event = {"hook_event_name": "UserPromptSubmit", "prompt": "Build dashboard search"}
        with mock.patch.object(hook.sys, "stdin", io.StringIO(json.dumps(event))), redirect_stdout(stdout):
            self.assertEqual(0, hook.main())
        payload = json.loads(stdout.getvalue())
        self.assertEqual("UserPromptSubmit", payload["hookSpecificOutput"]["hookEventName"])
        self.assertIn("STANDARD", payload["hookSpecificOutput"]["additionalContext"])

    def test_malformed_input_fails_open(self):
        stdout = io.StringIO()
        with mock.patch.object(hook.sys, "stdin", io.StringIO("not-json")), redirect_stdout(stdout):
            self.assertEqual(0, hook.main())
        self.assertEqual("", stdout.getvalue())


class InstallerTests(unittest.TestCase):
    def test_install_preserves_existing_hooks_and_is_idempotent(self):
        with tempfile.TemporaryDirectory() as temp:
            codex_home = Path(temp) / ".codex"
            codex_home.mkdir()
            existing = {
                "hooks": {
                    "Stop": [{"hooks": [{"type": "command", "command": "echo done"}]}]
                }
            }
            (codex_home / "hooks.json").write_text(json.dumps(existing), encoding="utf-8")

            installer.install(codex_home)
            installer.install(codex_home)

            config = json.loads((codex_home / "hooks.json").read_text(encoding="utf-8"))
            self.assertIn("Stop", config["hooks"])
            groups = config["hooks"]["UserPromptSubmit"]
            self.assertEqual(1, len(groups))
            self.assertTrue(installer.has_handler(groups))
            self.assertTrue((codex_home / "hooks" / "vanderhaka" / "proportionality.py").is_file())


if __name__ == "__main__":
    unittest.main()
