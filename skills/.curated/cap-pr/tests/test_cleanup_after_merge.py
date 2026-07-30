from __future__ import annotations

import importlib.util
import subprocess
import tempfile
import unittest
from pathlib import Path


SCRIPT = (
    Path(__file__).resolve().parents[1]
    / "scripts"
    / "cleanup_after_merge.py"
)
SPEC = importlib.util.spec_from_file_location("cleanup_after_merge", SCRIPT)
assert SPEC and SPEC.loader
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def git(repo: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(repo), *args],
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode:
        raise AssertionError(result.stderr or result.stdout)
    return result.stdout.strip()


class CleanupAfterMergeTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        root = Path(self.temp.name)
        self.origin = root / "origin.git"
        self.primary = root / "primary"
        self.linked = root / "feature"

        subprocess.run(
            ["git", "init", "--bare", str(self.origin)],
            check=True,
            capture_output=True,
        )
        subprocess.run(
            ["git", "clone", str(self.origin), str(self.primary)],
            check=True,
            capture_output=True,
        )
        git(self.primary, "config", "user.name", "Cap PR Test")
        git(self.primary, "config", "user.email", "cap-pr@example.test")
        git(self.primary, "switch", "-c", "main")
        (self.primary / "base.txt").write_text("base\n")
        git(self.primary, "add", "base.txt")
        git(self.primary, "commit", "-m", "base")
        git(self.primary, "push", "-u", "origin", "main")

        git(
            self.primary,
            "worktree",
            "add",
            "-b",
            "codex/feature",
            str(self.linked),
            "main",
        )
        (self.linked / "feature.txt").write_text("feature\n")
        git(self.linked, "add", "feature.txt")
        git(self.linked, "commit", "-m", "feature")
        git(self.linked, "push", "-u", "origin", "codex/feature")
        self.head_sha = git(self.linked, "rev-parse", "HEAD")

        git(self.primary, "merge", "--no-ff", "codex/feature", "-m", "merge")
        git(self.primary, "push", "origin", "main")
        self.pr_data = {
            "number": 7,
            "url": "https://github.example.test/pull/7",
            "state": "MERGED",
            "mergedAt": "2026-07-30T00:00:00Z",
            "baseRefName": "main",
            "headRefName": "codex/feature",
            "headRefOid": self.head_sha,
            "mergeCommit": {"oid": git(self.primary, "rev-parse", "HEAD")},
        }

    def tearDown(self) -> None:
        self.temp.cleanup()

    def cleanup(self) -> dict:
        return MODULE.cleanup(
            self.linked,
            pr_data=self.pr_data,
            expected_base="main",
            expected_head="codex/feature",
            expected_head_sha=self.head_sha,
            open_prs=[],
        )

    def assert_feature_untouched(self) -> None:
        self.assertTrue(self.linked.exists())
        self.assertEqual(
            git(self.primary, "rev-parse", "refs/heads/codex/feature"),
            self.head_sha,
        )
        remote = git(
            self.primary,
            "ls-remote",
            "--heads",
            "origin",
            "refs/heads/codex/feature",
        )
        self.assertIn(self.head_sha, remote)

    def test_removes_only_merged_linked_worktree_and_exact_branches(self) -> None:
        other = Path(self.temp.name) / "other"
        git(
            self.primary,
            "worktree",
            "add",
            "-b",
            "codex/unrelated",
            str(other),
            "main",
        )

        result = self.cleanup()

        self.assertFalse(self.linked.exists())
        self.assertTrue(other.exists())
        self.assertTrue(self.primary.exists())
        self.assertTrue(result["worktree_removed"])
        self.assertTrue(result["local_branch_deleted"])
        self.assertTrue(result["remote_branch_deleted"])
        self.assertNotIn(
            "codex/feature",
            git(self.primary, "for-each-ref", "--format=%(refname)", "refs/heads"),
        )
        self.assertEqual(
            git(
                self.primary,
                "ls-remote",
                "--heads",
                "origin",
                "refs/heads/codex/feature",
            ),
            "",
        )
        self.assertIn(str(other), git(self.primary, "worktree", "list", "--porcelain"))

    def test_dirty_worktree_blocks_before_mutation(self) -> None:
        (self.linked / "untracked.txt").write_text("keep me\n")

        with self.assertRaisesRegex(MODULE.CleanupBlocked, "dirty"):
            self.cleanup()

        self.assert_feature_untouched()

    def test_preserves_exact_generated_artifacts_then_cleans(self) -> None:
        output = self.linked / "output" / "preview.pdf"
        output.parent.mkdir()
        output.write_bytes(b"generated preview")
        artifact_root = Path(self.temp.name) / "artifacts"

        result = MODULE.cleanup(
            self.linked,
            pr_data=self.pr_data,
            expected_base="main",
            expected_head="codex/feature",
            expected_head_sha=self.head_sha,
            open_prs=[],
            preserve_paths=[Path("output/preview.pdf")],
            artifact_root=artifact_root,
        )

        preserved = result["preserved_artifacts"]
        preserved_file = Path(preserved["files"][0]["preserved_path"])
        self.assertFalse(self.linked.exists())
        self.assertEqual(preserved_file.read_bytes(), b"generated preview")
        self.assertTrue(Path(preserved["manifest"]).is_file())
        self.assertTrue(result["worktree_removed"])
        self.assertTrue(result["local_branch_deleted"])
        self.assertTrue(result["remote_branch_deleted"])

    def test_unclassified_dirty_path_blocks_artifact_preservation(self) -> None:
        output = self.linked / "output"
        output.mkdir()
        (output / "preview.pdf").write_bytes(b"generated preview")
        (self.linked / "notes.txt").write_text("user-authored\n")

        with self.assertRaisesRegex(MODULE.CleanupBlocked, "unclassified"):
            MODULE.cleanup(
                self.linked,
                pr_data=self.pr_data,
                expected_base="main",
                expected_head="codex/feature",
                expected_head_sha=self.head_sha,
                open_prs=[],
                preserve_paths=[Path("output/preview.pdf")],
                artifact_root=Path(self.temp.name) / "artifacts",
            )

        self.assert_feature_untouched()
        self.assertTrue((self.linked / "notes.txt").is_file())
        self.assertTrue((output / "preview.pdf").is_file())

    def test_open_pr_state_blocks_before_mutation(self) -> None:
        self.pr_data["state"] = "OPEN"
        self.pr_data["mergedAt"] = None

        with self.assertRaisesRegex(MODULE.CleanupBlocked, "MERGED"):
            self.cleanup()

        self.assert_feature_untouched()

    def test_mismatched_head_sha_blocks_before_mutation(self) -> None:
        self.pr_data["headRefOid"] = "0" * 40

        with self.assertRaisesRegex(MODULE.CleanupBlocked, "head SHA"):
            self.cleanup()

        self.assert_feature_untouched()

    def test_primary_checkout_is_never_removed(self) -> None:
        primary_feature = "codex/primary-feature"
        base_worktree = Path(self.temp.name) / "base-worktree"
        git(self.primary, "switch", "-c", primary_feature, "main")
        (self.primary / "primary-feature.txt").write_text("primary\n")
        git(self.primary, "add", "primary-feature.txt")
        git(self.primary, "commit", "-m", "primary feature")
        primary_sha = git(self.primary, "rev-parse", "HEAD")
        git(self.primary, "push", "-u", "origin", primary_feature)
        git(self.primary, "worktree", "add", str(base_worktree), "main")
        git(base_worktree, "merge", "--no-ff", primary_feature, "-m", "merge primary")
        git(base_worktree, "push", "origin", "main")
        primary_pr = {
            **self.pr_data,
            "number": 8,
            "url": "https://github.example.test/pull/8",
            "headRefName": primary_feature,
            "headRefOid": primary_sha,
            "mergeCommit": {"oid": git(base_worktree, "rev-parse", "HEAD")},
        }

        result = MODULE.cleanup(
            self.primary,
            pr_data=primary_pr,
            expected_base="main",
            expected_head=primary_feature,
            expected_head_sha=primary_sha,
            open_prs=[],
        )

        self.assertTrue(self.primary.exists())
        self.assertTrue(base_worktree.exists())
        self.assertTrue(result["target_is_primary"])
        self.assertFalse(result["worktree_removed"])
        self.assertFalse(result["local_branch_deleted"])
        self.assertEqual(git(self.primary, "branch", "--show-current"), primary_feature)
