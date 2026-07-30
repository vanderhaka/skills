from __future__ import annotations

import importlib.util
import subprocess
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "conflict_probe.py"
SPEC = importlib.util.spec_from_file_location("conflict_probe", SCRIPT)
assert SPEC and SPEC.loader
PROBE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROBE)


def run(repo: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(repo), *args],
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode != 0:
        raise AssertionError(result.stderr or result.stdout)
    return result.stdout.strip()


class ConflictProbeTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tempdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tempdir.name) / "repo"
        self.root.mkdir()
        run(self.root, "init", "-b", "main")
        run(self.root, "config", "user.name", "Cap PR Test")
        run(self.root, "config", "user.email", "cap-pr@example.invalid")
        (self.root / "shared.txt").write_text("base\n", encoding="utf-8")
        (self.root / "main-only.txt").write_text("main\n", encoding="utf-8")
        run(self.root, "add", "shared.txt", "main-only.txt")
        run(self.root, "commit", "-m", "initial")

    def tearDown(self) -> None:
        self.tempdir.cleanup()

    def branch(self, name: str) -> None:
        run(self.root, "switch", "-c", name)

    def commit_file(self, relative: str, content: str, message: str) -> None:
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        run(self.root, "add", relative)
        run(self.root, "commit", "-m", message)

    def test_clean_merge(self) -> None:
        self.branch("feature/clean")
        self.commit_file("feature.txt", "feature\n", "add feature")
        result = PROBE.probe(self.root, "main", "HEAD")
        self.assertTrue(result["mergeable"])
        self.assertEqual([], result["conflict_paths"])
        self.assertFalse(result["intent_review_required"])

    def test_textual_conflict(self) -> None:
        self.branch("feature/conflict")
        self.commit_file("shared.txt", "feature\n", "change shared on feature")
        run(self.root, "switch", "main")
        self.commit_file("shared.txt", "main changed\n", "change shared on main")
        result = PROBE.probe(self.root, "main", "feature/conflict")
        self.assertFalse(result["mergeable"])
        self.assertIn("shared.txt", result["conflict_paths"])

    def test_dirty_overlapping_worktree_requires_intent_review(self) -> None:
        self.branch("feature/candidate")
        self.commit_file("shared.txt", "candidate\n", "change candidate")
        other = Path(self.tempdir.name) / "other"
        run(self.root, "branch", "feature/other", "main")
        run(self.root, "worktree", "add", str(other), "feature/other")
        (other / "shared.txt").write_text("uncommitted other intent\n", encoding="utf-8")
        candidate_head = run(self.root, "rev-parse", "HEAD")
        other_head = run(other, "rev-parse", "HEAD")
        other_status = run(other, "status", "--short")

        result = PROBE.probe(self.root, "main", "HEAD")
        self.assertTrue(result["intent_review_required"])
        self.assertEqual(1, len(result["other_worktrees"]))
        self.assertEqual(["shared.txt"], result["other_worktrees"][0]["overlap_paths"])
        self.assertEqual(candidate_head, run(self.root, "rev-parse", "HEAD"))
        self.assertEqual(other_head, run(other, "rev-parse", "HEAD"))
        self.assertEqual(other_status, run(other, "status", "--short"))

    def test_clean_worktree_with_committed_overlap_requires_intent_review(self) -> None:
        self.branch("feature/candidate")
        self.commit_file("shared.txt", "candidate\n", "change candidate")
        other = Path(self.tempdir.name) / "other"
        run(self.root, "branch", "feature/other", "main")
        run(self.root, "worktree", "add", str(other), "feature/other")
        (other / "shared.txt").write_text("committed other intent\n", encoding="utf-8")
        run(other, "add", "shared.txt")
        run(other, "commit", "-m", "change shared in other")

        result = PROBE.probe(self.root, "main", "HEAD")
        self.assertTrue(result["intent_review_required"])
        self.assertEqual(["shared.txt"], result["other_worktrees"][0]["overlap_paths"])

    def test_nonoverlapping_worktree_is_not_a_conflict(self) -> None:
        self.branch("feature/candidate")
        self.commit_file("feature.txt", "candidate\n", "add candidate")
        other = Path(self.tempdir.name) / "other"
        run(self.root, "branch", "feature/other", "main")
        run(self.root, "worktree", "add", str(other), "feature/other")
        (other / "other.txt").write_text("uncommitted other intent\n", encoding="utf-8")

        result = PROBE.probe(self.root, "main", "HEAD")
        self.assertFalse(result["intent_review_required"])
        self.assertEqual([], result["other_worktrees"][0]["overlap_paths"])


if __name__ == "__main__":
    unittest.main()
