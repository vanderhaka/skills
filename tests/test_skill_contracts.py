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
skill_sync = load_module(
    "sync_installed_skills",
    ROOT / "skills" / ".curated" / "skill-rev" / "scripts" / "sync_installed_skills.py",
)
public_audit = load_module(
    "audit_skill_repo",
    ROOT / "skills" / ".curated" / "skill-rev" / "scripts" / "audit_skill_repo.py",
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


class SkillSyncTests(unittest.TestCase):
    def test_changed_symlinked_skill_replaces_link_without_touching_target(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            curated = root / "curated"
            installed = root / "installed"
            linked = root / "linked-skill"
            (curated / "active").mkdir(parents=True)
            (curated / "active" / "SKILL.md").write_text("new", encoding="utf-8")
            linked.mkdir()
            (linked / "SKILL.md").write_text("old", encoding="utf-8")
            installed.mkdir()
            (installed / "active").symlink_to(linked, target_is_directory=True)

            actions = skill_sync.sync_dir(curated, installed, update_only=False, dry_run=False)

            self.assertEqual(["active"], actions["updated"])
            self.assertFalse((installed / "active").is_symlink())
            self.assertEqual("new", (installed / "active" / "SKILL.md").read_text(encoding="utf-8"))
            self.assertEqual("old", (linked / "SKILL.md").read_text(encoding="utf-8"))

    def test_directory_without_skill_file_is_treated_as_retired(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            curated = root / "curated"
            installed = root / "installed"
            (curated / "active").mkdir(parents=True)
            (curated / "active" / "SKILL.md").write_text("active", encoding="utf-8")
            (curated / "retired" / "scripts").mkdir(parents=True)
            (installed / "retired").mkdir(parents=True)
            (installed / skill_sync.MANIFEST_NAME).write_text(
                json.dumps({"skills": ["retired"]}), encoding="utf-8"
            )

            actions = skill_sync.sync_dir(curated, installed, update_only=False, dry_run=False)

            self.assertEqual(["retired"], actions["removed"])
            self.assertFalse((installed / "retired").exists())
            manifest = json.loads((installed / skill_sync.MANIFEST_NAME).read_text(encoding="utf-8"))
            self.assertNotIn("retired", manifest["skills"])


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


class FeatureOrchestratorContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = ROOT / "skills" / ".curated" / "feature-orchestrator"
        cls.skill = (cls.folder / "SKILL.md").read_text(encoding="utf-8")
        cls.worker = (cls.folder / "references" / "worker-contract.md").read_text(
            encoding="utf-8"
        )
        cls.graph = (cls.folder / "references" / "graph-and-progress.md").read_text(
            encoding="utf-8"
        )

    def test_graph_drives_worker_allocation(self):
        self.assertIn(
            "The graph, not available agent capacity, determines worker count",
            self.skill,
        )
        self.assertIn("Do not launch any subagent until", self.worker)
        self.assertIn("each slice has at most one active worker", self.worker)
        self.assertIn("Unused worker slots remain idle", self.worker)

    def test_slice_owner_keeps_serial_steps(self):
        self.assertIn(
            "Serial steps that share context, files, or proof stay inside one slice",
            self.skill,
        )
        self.assertIn("owns one slice end-to-end", self.worker)
        self.assertIn("Do not reassign serial internal steps", self.worker)

    def test_proof_loop_matches_work_type(self):
        self.assertIn(
            "Every slice needs a falsifiable completion check; not every slice needs RED",
            self.skill,
        )
        self.assertIn("RED -> GREEN -> REFACTOR", self.worker)
        self.assertIn("LOCK -> CHANGE -> VERIFY", self.worker)
        self.assertIn("acceptance -> implement -> browser proof", self.worker)

    def test_graph_contract_has_one_live_state_and_dynamic_waves(self):
        self.assertIn("`plan.md` is the only required state file", self.graph)
        self.assertNotIn("Parallel Group", self.graph)
        self.assertNotIn("## `progress.md`", self.graph)
        self.assertIn("derive each wave from current dependencies and conflicts", self.graph)

    def test_outcome_evals_cover_known_failure_modes(self):
        outcome_evals = (
            self.folder / "references" / "outcome-evals.md"
        ).read_text(encoding="utf-8")

        for scenario in range(1, 10):
            self.assertIn(f"### E{scenario}", outcome_evals)
        self.assertIn("One serial foundation slice", outcome_evals)
        self.assertIn("Spare agent capacity", outcome_evals)
        self.assertIn("Execution mistake inside a slice", outcome_evals)


class ResponsiveDelegationContractTests(unittest.TestCase):
    def test_contract_stays_small_and_preserves_user_approval(self):
        folder = ROOT / "skills" / ".curated" / "responsive-delegation"
        skill = (folder / "SKILL.md").read_text(encoding="utf-8")

        self.assertIn('reasoning_effort: "low"', skill)
        self.assertIn('fork_turns: "none"', skill)
        self.assertIn('reasoning_effort: "medium"', skill)
        self.assertIn('"high"', skill)
        self.assertIn("Tell leaf workers not to delegate", skill)
        self.assertIn("Keep approvals and unresolved decisions with the user", skill)
        self.assertFalse((folder / "references").exists())
        self.assertFalse((folder / "scripts").exists())


class OrchestratorEcosystemContractTests(unittest.TestCase):
    @staticmethod
    def read(skill: str, relative: str = "SKILL.md") -> str:
        return (
            ROOT / "skills" / ".curated" / skill / relative
        ).read_text(encoding="utf-8")

    def test_progress_is_a_lean_pre_stage(self):
        progress = self.read("progress")
        progress_assets = ROOT / "skills" / ".curated" / "progress" / "assets" / "templates"

        self.assertIn("one canonical `plan.md`", progress)
        self.assertIn("dependency-ready, conflict-free", progress)
        self.assertNotIn("Default maximum:", progress)
        self.assertNotIn("RED -> GREEN -> REFACTOR ->", progress)
        self.assertFalse((progress_assets / "progress.md").exists())
        self.assertFalse((progress_assets / "execution-graph.md").exists())

    def test_pre_stage_routing_uses_current_plan_contract(self):
        feature = self.read("feature-orchestrator")
        router = self.read("ask-james")
        issue_fix = self.read("issue-fix-strategy")

        self.assertIn("`progress`: product-target discovery", feature)
        self.assertIn("canonical `plans/<feature-slug>/plan.md`", router)
        self.assertIn("one canonical `plan.md`", issue_fix)
        self.assertIn("independently completable slice", issue_fix)

    def test_associated_skills_choose_proof_by_work_type(self):
        safe_slice = self.read("safe-feature-slice")
        plan_grill = self.read("tdd-plan-grill")

        self.assertIn("not every slice needs RED", safe_slice)
        self.assertIn("LOCK -> CHANGE -> VERIFY", safe_slice)
        self.assertIn("Do not manufacture RED", plan_grill)

    def test_associated_artifacts_are_optional(self):
        grill = self.read("grill-me")
        plan_grill = self.read("tdd-plan-grill")

        self.assertIn("optional `decisions.md`", grill)
        self.assertIn("`grill-review.md` is optional", plan_grill)


class ProportionalityContractTests(unittest.TestCase):
    @staticmethod
    def read(skill: str, relative: str = "SKILL.md") -> str:
        return (
            ROOT / "skills" / ".curated" / skill / relative
        ).read_text(encoding="utf-8")

    def test_basic_template_teaches_smallest_complete_change(self):
        template = (ROOT / "templates" / "basic-skill" / "SKILL.md").read_text(
            encoding="utf-8"
        )
        self.assertIn("smallest complete", template)
        self.assertIn("merely conceivable futures", template)
        self.assertIn("security/privacy", template)

    def test_feature_orchestrator_has_a_bounded_fast_path(self):
        feature = self.read("feature-orchestrator")
        self.assertIn("## Scope Gate", feature)
        self.assertIn("bounded low-risk feature", feature)
        self.assertIn("Do not create `plans/<feature-slug>/`, launch agents", feature)
        self.assertIn("In full orchestration mode, run these stages", feature)

    def test_progress_selects_delivery_by_scope_and_risk(self):
        progress = self.read("progress")
        self.assertIn("Classify the approved outcome as `bounded` or `orchestrated`", progress)
        self.assertIn("do not create one merely because this skill was invoked", progress)
        self.assertIn("Do not create graph, worker, plan, review, or report artifacts", progress)

    def test_safe_feature_slice_stops_at_requested_slice(self):
        safe_slice = self.read("safe-feature-slice")
        routing = self.read(
            "safe-feature-slice", "references/routing-and-orchestration.md"
        )
        self.assertIn("Stop after the requested or selected slice by default", safe_slice)
        self.assertIn("do not manufacture RED", safe_slice)
        self.assertIn("Continue through all required slices only when", routing)


class SystemsWorkflowDepthContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = ROOT / "skills" / ".curated" / "systems-workflow-engineer"
        cls.skill = (cls.folder / "SKILL.md").read_text(encoding="utf-8")
        cls.readme = (cls.folder / "README.md").read_text(encoding="utf-8")
        cls.contract = (cls.folder / "references" / "contract-and-coverage.md").read_text(
            encoding="utf-8"
        )
        cls.html = (cls.folder / "references" / "structured-html-output.md").read_text(
            encoding="utf-8"
        )

    def test_full_keeps_complete_high_risk_contract(self):
        self.assertIn("complete twelve-dimension and thirteen-seam sweeps", self.skill)
        self.assertIn("`system-contract.html` is required at `FULL`", self.skill)
        self.assertIn("Never use `LEAN` to avoid a `FULL` safety boundary", self.skill)

    def test_lean_omits_exhaustive_artifacts_by_default(self):
        self.assertIn("Require only `contract.md` and `coverage.md`", self.skill)
        self.assertIn("Do not create exhaustive ledgers", self.skill)
        self.assertIn("At `LEAN`, omit it unless explicitly requested", self.skill)
        self.assertNotIn("required in every mode and at every depth", self.skill)
        self.assertNotIn("neither is optional at any depth", self.skill)

    def test_tiered_references_preserve_decisions_and_report_integrity(self):
        self.assertIn("At `FULL` and `STANDARD`, every seam gets a ledger row", self.contract)
        self.assertIn("applicable seam decisions", self.contract)
        self.assertIn("HTML is mandatory at `FULL`", self.html)
        for section in (
            "report-summary",
            "coverage-scoreboard",
            "risks-decisions",
            "coverage-ledger",
            "verification",
            "provenance",
        ):
            self.assertIn(section, self.html)

    def test_readme_describes_tiered_html(self):
        self.assertIn("required at `FULL`", self.readme)
        self.assertIn("optional at `LEAN`", self.readme)
        self.assertNotIn("Every run also compiles", self.readme)


class PlaywrightUxScopeContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = ROOT / "skills" / ".curated" / "playwright-ux-review"
        cls.skill = (cls.folder / "SKILL.md").read_text(encoding="utf-8")
        cls.readme = (cls.folder / "README.md").read_text(encoding="utf-8")
        cls.workflow = (cls.folder / "references" / "audit-workflow.md").read_text(
            encoding="utf-8"
        )
        cls.report = (cls.folder / "references" / "report-template.md").read_text(
            encoding="utf-8"
        )

    def test_three_scope_tiers_are_explicit(self):
        for tier in ("`TARGETED`", "`FLOW`", "`BROAD-LAUNCH`"):
            self.assertIn(tier, self.skill)
            self.assertIn(tier, self.workflow)
        self.assertIn("Never silently broaden", self.skill)

    def test_targeted_scope_avoids_full_discovery_and_ledgers(self):
        self.assertIn("do not discover unrelated routes or build full ledgers", self.skill)
        self.assertIn("Use this compact packet for `TARGETED`", self.report)
        self.assertIn("no broader pass claimed", self.report)
        self.assertIn(
            "for `TARGETED` only when the named claim is a consequential flow",
            self.report,
        )

    def test_broad_requests_keep_complete_coverage_contract(self):
        self.assertIn("If \"every route\" is requested, select `BROAD-LAUNCH`", self.skill)
        self.assertIn("do not silently sample", self.skill)
        self.assertIn("complete route, flow, state, role", self.workflow)

    def test_readme_describes_conditional_artifacts(self):
        self.assertIn("`TARGETED`", self.readme)
        self.assertIn("only for full, explicitly requested", self.readme)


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

    def test_non_default_branch_routes_to_finish_tree(self):
        skill = self.read("SKILL.md")
        branch = self.read("references/push-and-branch-safety.md")
        self.assertRegex(skill, r"\| plain \|[^\n]*finish-tree on a non-default branch")
        self.assertIn("load [`finish-tree.md`](finish-tree.md)", branch)

    def test_finish_tree_limits_authority_to_own_tree(self):
        finish = self.read("references/finish-tree.md")
        self.assertIn("Never land, sync, rebase, clean, or delete any other worktree or branch.", finish)
        self.assertIn("Never force-push", finish)
        self.assertIn("Never use `-D`", finish)
        self.assertIn("Never add `--force`", finish)
        self.assertIn("never from the tree under removal", finish)
        self.assertIn("status --porcelain --ignored", finish)
        self.assertIn("not from the `main` fallback", finish)
        self.assertIn("Never leave the tree mid-rebase or mid-merge", finish)
        self.assertIn('git -C "$toplevel" switch --detach', finish)

    def test_finish_tree_repairs_only_tree_caused_failures(self):
        finish = self.read("references/finish-tree.md")
        self.assertIn("Repair every failure that this tree causes", finish)
        self.assertIn("A failure that also occurs on that baseline is pre-existing", finish)
        self.assertIn("Never drop an incoming change", finish)
        self.assertIn("Start from the latest `restated intent` entry", finish)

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
