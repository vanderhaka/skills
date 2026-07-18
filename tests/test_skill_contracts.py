from __future__ import annotations

import importlib.util
import io
import json
import os
import subprocess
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


validator = load_module("validate_skills", ROOT / "scripts" / "validate_skills.py")
snapshot = load_module(
    "skill_audit_snapshot",
    ROOT / "skills" / ".curated" / "skill-rev" / "scripts" / "skill_audit_snapshot.py",
)
public_audit = load_module(
    "audit_skill_repo",
    ROOT / "skills" / ".curated" / "skill-repo-maintainer" / "scripts" / "audit_skill_repo.py",
)


class InvocationMetadataTests(unittest.TestCase):
    def test_user_invoked_skill_accepts_concise_description(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "manual-skill"
            folder.mkdir()
            agents = folder / "agents"
            agents.mkdir()
            skill = folder / "SKILL.md"
            skill.write_text(
                "---\nname: manual-skill\ndescription: Explicit manual helper.\n"
                "---\n\n# Manual\n",
                encoding="utf-8",
            )
            (agents / "openai.yaml").write_text(
                "policy:\n  allow_implicit_invocation: false\n",
                encoding="utf-8",
            )
            self.assertEqual([], validator.validate_skill(skill))

    def test_model_invoked_skill_rejects_concise_description(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "model-skill"
            folder.mkdir()
            skill = folder / "SKILL.md"
            skill.write_text(
                "---\nname: model-skill\ndescription: Too short.\n---\n\n# Model\n",
                encoding="utf-8",
            )
            self.assertIn(
                "model-invoked description is too short to trigger reliably",
                validator.validate_skill(skill),
            )

    def test_unsupported_invocation_flag_fails(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "bad-skill"
            folder.mkdir()
            skill = folder / "SKILL.md"
            skill.write_text(
                "---\nname: bad-skill\ndescription: A sufficiently long model trigger description for validation.\n"
                "disable-model-invocation: sometimes\n---\n",
                encoding="utf-8",
            )
            self.assertTrue(
                any("unsupported keys: disable-model-invocation" in error for error in validator.validate_skill(skill))
            )


class SnapshotTests(unittest.TestCase):
    def test_fetch_command_failure_is_fatal(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaises(SystemExit):
                snapshot.run(["git", "fetch", "origin", "main"], Path(temp), check=True)

    def test_installed_extra_file_breaks_parity(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            repo = root / "repo"
            installed = root / "installed"
            repo.mkdir()
            installed.mkdir()
            (repo / "SKILL.md").write_text("same", encoding="utf-8")
            (installed / "SKILL.md").write_text("same", encoding="utf-8")
            (installed / "stale.md").write_text("extra", encoding="utf-8")
            self.assertEqual("extra 1", snapshot.compare_installed(repo, installed))

    def test_fetch_failure_does_not_echo_subprocess_secret(self):
        completed = subprocess.CompletedProcess(
            ["git", "fetch", "origin", "main"],
            128,
            stdout="",
            stderr="fatal: https://token-secret@example.invalid/repo failed",
        )
        with tempfile.TemporaryDirectory() as temp, mock.patch.object(
            snapshot.subprocess, "run", return_value=completed
        ):
            with self.assertRaises(SystemExit) as raised:
                snapshot.run(["git", "fetch", "origin", "main"], Path(temp), check=True)
        self.assertNotIn("token-secret", str(raised.exception))


class InventoryTests(unittest.TestCase):
    def test_duplicate_inventory_row_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            skill = root / "skills" / ".curated" / "one"
            router = root / "skills" / ".curated" / "ask-james"
            skill.mkdir(parents=True)
            router.mkdir(parents=True)
            (skill / "SKILL.md").write_text("skill", encoding="utf-8")
            (router / "SKILL.md").write_text(
                "- `one` — first\n- `one` — duplicate\n- `ask-james` — router\n",
                encoding="utf-8",
            )
            (root / "README.md").write_text(
                "- `one` — first\n- `ask-james` — router\n",
                encoding="utf-8",
            )
            previous_root = validator.ROOT
            validator.ROOT = root
            try:
                errors = validator.validate_inventory()
            finally:
                validator.ROOT = previous_root
            self.assertTrue(any("exactly once: one" in error for error in errors))


class PublicSafetyTests(unittest.TestCase):
    def test_env_and_mjs_are_scanned_without_echoing_values(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            secret = "super-" + "secret-value-12345"
            (root / ".env.local").write_text(f"API_KEY={secret}\n", encoding="utf-8")
            (root / "config.mjs").write_text(f"const token = '{secret}'\n", encoding="utf-8")
            (root / "config.yaml").write_text(f"api_key: {secret}\n", encoding="utf-8")
            output = io.StringIO()
            with redirect_stdout(output):
                result = public_audit.main(["audit", str(root)])
            rendered = output.getvalue()
            self.assertEqual(1, result)
            self.assertIn(".env.local", rendered)
            self.assertIn("config.mjs", rendered)
            self.assertIn("config.yaml", rendered)
            self.assertNotIn(secret, rendered)

    def test_variable_assignment_is_not_an_unquoted_secret(self):
        pattern = public_audit.RISK_PATTERNS["possible_unquoted_secret"]
        self.assertIsNone(pattern.search("API_KEY = values.API_KEY"))
        self.assertIsNotNone(pattern.search("api_key: abcdefghijklmnop"))


class CapContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cap = ROOT / "skills" / ".curated" / "cap"

    def read(self, relative: str) -> str:
        return (self.cap / relative).read_text(encoding="utf-8")

    def test_plain_cap_loads_deploy_reference(self):
        skill = self.read("SKILL.md")
        self.assertRegex(
            skill,
            r"\| plain \|[^\n]*\bdeploy\b",
        )

    def test_partial_staging_contract_protects_mixed_files(self):
        preflight = self.read("references/preflight-and-scope.md")
        commit = self.read("references/commit-and-memory.md")
        self.assertIn("Classify each candidate file as whole-file safe or mixed-hunk", preflight)
        self.assertIn("git apply --cached --check", commit)
        self.assertIn("Do not use zero-context patches", commit)
        self.assertIn("unrelated staged content", commit)

    def test_plain_release_watch_does_not_grant_recovery_authority(self):
        deploy = self.read("references/deploy-watch-and-recovery.md")
        self.assertIn("release-sensitive plain, `only`, or `cleanup` runs are observation-only", deploy)
        self.assertIn("does not gain recovery authority", deploy)
        self.assertIn("pushed commit and target branch", deploy)


class SeoProviderTests(unittest.TestCase):
    def run_check(self, mode: str, extra_env: dict[str, str] | None = None):
        with tempfile.TemporaryDirectory() as temp:
            env = {
                "HOME": temp,
                "PATH": os.environ.get("PATH", ""),
                **(extra_env or {}),
            }
            result = subprocess.run(
                [
                    "node",
                    str(ROOT / "skills" / ".curated" / "seo-loop" / "scripts" / "search-env.mjs"),
                    "--check",
                    "--mode",
                    mode,
                ],
                cwd=temp,
                env=env,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=False,
            )
            self.assertNotIn(temp, result.stdout)
            return result, json.loads(result.stdout)

    def test_measure_remains_runnable_with_provider_specific_holds(self):
        result, status = self.run_check("MEASURE", {"SERPAPI_KEY": "test-only-value"})
        self.assertEqual(0, result.returncode)
        self.assertTrue(status["modeReady"])
        self.assertEqual([], status["missingForMode"])
        self.assertTrue(status["capabilities"]["serp"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["gscMeasurement"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["volumeDemand"])
        self.assertIsNone(status["laneHolds"]["serpShape"])

    def test_bare_check_preserves_legacy_serp_requirement(self):
        with tempfile.TemporaryDirectory() as temp:
            result = subprocess.run(
                [
                    "node",
                    str(ROOT / "skills" / ".curated" / "seo-loop" / "scripts" / "search-env.mjs"),
                    "--check",
                ],
                cwd=temp,
                env={"HOME": temp, "PATH": os.environ.get("PATH", "")},
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=False,
            )
            status = json.loads(result.stdout)
            self.assertEqual(2, result.returncode)
            self.assertEqual(["serp"], status["missingForMode"])

    def test_strategy_remains_runnable_with_configured_but_unverified_gsc(self):
        result, status = self.run_check(
            "STRATEGY",
            {
                "GOOGLE_GSC_CLIENT_EMAIL": "test@example.invalid",
                "GOOGLE_GSC_PRIVATE_KEY": "test-only-key",
                "GOOGLE_GSC_SITE_URL": "sc-domain:example.invalid",
            },
        )
        self.assertEqual(0, result.returncode)
        self.assertEqual([], status["missingForMode"])
        self.assertEqual("configured-unverified", status["providerStates"]["gsc"]["status"])
        self.assertEqual("expected-property-missing", status["laneHolds"]["gscMeasurement"])

    def test_partial_gsc_is_a_strategy_lane_hold_not_a_global_blocker(self):
        result, status = self.run_check(
            "STRATEGY", {"GOOGLE_GSC_CLIENT_EMAIL": "test@example.invalid"}
        )
        self.assertEqual(0, result.returncode)
        self.assertTrue(status["modeReady"])
        self.assertEqual([], status["missingForMode"])
        self.assertEqual("unknown", status["providerStates"]["gsc"]["status"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["gscMeasurement"])

    def test_partial_volume_is_a_measure_lane_hold_not_a_global_blocker(self):
        result, status = self.run_check(
            "MEASURE", {"DATAFORSEO_LOGIN": "test-only-login"}
        )
        self.assertEqual(0, result.returncode)
        self.assertTrue(status["modeReady"])
        self.assertEqual([], status["missingForMode"])
        self.assertEqual("unknown", status["providerStates"]["volume"]["status"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["volumeDemand"])

    def test_complete_measure_capabilities_pass_without_secret_or_home_path(self):
        secrets = {
            "GOOGLE_GSC_CLIENT_EMAIL": "test@example.invalid",
            "GOOGLE_GSC_PRIVATE_KEY": "test-private-value",
            "GOOGLE_GSC_SITE_URL": "sc-domain:example.invalid",
            "DATAFORSEO_LOGIN": "test-volume-login",
            "DATAFORSEO_PASSWORD": "test-volume-password",
        }
        result, status = self.run_check("MEASURE", secrets)
        self.assertEqual(0, result.returncode)
        self.assertEqual([], status["missingForMode"])
        for value in secrets.values():
            self.assertNotIn(value, result.stdout)

    def test_act_accepts_complete_volume_without_exact_gsc_or_serp(self):
        result, status = self.run_check(
            "ACT",
            {
                "DATAFORSEO_LOGIN": "test-login",
                "DATAFORSEO_PASSWORD": "test-password",
            },
        )
        self.assertEqual(0, result.returncode)
        self.assertTrue(status["demandCapabilities"]["volume"])
        self.assertFalse(status["demandCapabilities"]["gscExactProperty"])
        self.assertEqual([], status["missingForMode"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["gscMeasurement"])
        self.assertIsNone(status["laneHolds"]["volumeDemand"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["serpShape"])

    def test_act_still_blocks_without_exact_gsc_or_complete_volume(self):
        result, status = self.run_check("ACT", {"SERPAPI_KEY": "test-serp"})
        self.assertEqual(2, result.returncode)
        self.assertFalse(status["modeReady"])
        self.assertEqual(["gscExactProperty|volume"], status["missingForMode"])

    def test_offpage_remains_runnable_with_all_provider_lanes_on_hold(self):
        result, status = self.run_check("OFFPAGE")
        self.assertEqual(0, result.returncode)
        self.assertTrue(status["modeReady"])
        self.assertEqual([], status["missingForMode"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["gscMeasurement"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["volumeDemand"])
        self.assertEqual("provider-unavailable", status["laneHolds"]["serpShape"])

    def test_invalid_mode_is_usage_error(self):
        with tempfile.TemporaryDirectory() as temp:
            result = subprocess.run(
                [
                    "node",
                    str(ROOT / "skills" / ".curated" / "seo-loop" / "scripts" / "search-env.mjs"),
                    "--check",
                    "--mode",
                    "UNKNOWN",
                ],
                cwd=temp,
                env={"HOME": temp, "PATH": os.environ.get("PATH", "")},
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=False,
            )
            self.assertEqual(64, result.returncode)


if __name__ == "__main__":
    unittest.main()
