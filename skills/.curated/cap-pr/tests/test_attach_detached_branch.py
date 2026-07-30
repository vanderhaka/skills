from __future__ import annotations

import importlib.util
import subprocess
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "attach_detached_branch.py"
SPEC = importlib.util.spec_from_file_location("attach_detached_branch", SCRIPT)
assert SPEC and SPEC.loader
ATTACH = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ATTACH)

PROBE_SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "conflict_probe.py"
PROBE_SPEC = importlib.util.spec_from_file_location("conflict_probe_for_attach", PROBE_SCRIPT)
assert PROBE_SPEC and PROBE_SPEC.loader
PROBE = importlib.util.module_from_spec(PROBE_SPEC)
PROBE_SPEC.loader.exec_module(PROBE)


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


class AttachDetachedBranchTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tempdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tempdir.name) / "repo"
        self.root.mkdir()
        run(self.root, "init", "-b", "main")
        run(self.root, "config", "user.name", "Cap PR Test")
        run(self.root, "config", "user.email", "cap-pr@example.invalid")
        (self.root / "tracked.txt").write_text("base\n", encoding="utf-8")
        run(self.root, "add", "tracked.txt")
        run(self.root, "commit", "-m", "initial")

    def tearDown(self) -> None:
        self.tempdir.cleanup()

    def detach_with_dirty_state(self) -> tuple[str, str]:
        run(self.root, "switch", "--detach")
        (self.root / "tracked.txt").write_text("changed\n", encoding="utf-8")
        (self.root / "untracked.txt").write_text("new\n", encoding="utf-8")
        return (
            run(self.root, "rev-parse", "HEAD"),
            run(self.root, "status", "--porcelain=v1"),
        )

    def test_attaches_and_preserves_head_and_dirty_state(self) -> None:
        head_before, status_before = self.detach_with_dirty_state()

        branch = ATTACH.attach(self.root, "PDF story redesign", "codex")

        self.assertEqual("codex/pdf-story-redesign", branch)
        self.assertEqual(branch, run(self.root, "branch", "--show-current"))
        self.assertEqual(head_before, run(self.root, "rev-parse", "HEAD"))
        self.assertEqual(status_before, run(self.root, "status", "--porcelain=v1"))

    def test_collision_gets_unique_suffix_without_overwrite(self) -> None:
        run(self.root, "branch", "codex/pdf-story-redesign")
        original_ref = run(self.root, "rev-parse", "codex/pdf-story-redesign")
        self.detach_with_dirty_state()

        branch = ATTACH.attach(self.root, "PDF story redesign", "codex")

        self.assertEqual("codex/pdf-story-redesign-2", branch)
        self.assertEqual(original_ref, run(self.root, "rev-parse", "codex/pdf-story-redesign"))

    def test_empty_slug_uses_short_sha_fallback(self) -> None:
        run(self.root, "switch", "--detach")
        short_sha = run(self.root, "rev-parse", "--short=8", "HEAD")

        branch = ATTACH.attach(self.root, "", "codex")

        self.assertEqual(f"codex/cap-pr-{short_sha}", branch)

    def test_refuses_to_replace_an_attached_branch(self) -> None:
        head_before = run(self.root, "rev-parse", "HEAD")

        with self.assertRaisesRegex(RuntimeError, "already attached to main"):
            ATTACH.attach(self.root, "anything", "codex")

        self.assertEqual("main", run(self.root, "branch", "--show-current"))
        self.assertEqual(head_before, run(self.root, "rev-parse", "HEAD"))

    def test_older_detached_head_with_clean_newer_base_continues(self) -> None:
        old_head = run(self.root, "rev-parse", "HEAD")
        (self.root / "main-new.txt").write_text("new base work\n", encoding="utf-8")
        run(self.root, "add", "main-new.txt")
        run(self.root, "commit", "-m", "advance main")
        run(self.root, "switch", "--detach", old_head)
        (self.root / "feature.txt").write_text("feature work\n", encoding="utf-8")

        branch = ATTACH.attach(self.root, "PDF story redesign", "codex")
        run(self.root, "add", "feature.txt")
        run(self.root, "commit", "-m", "add PDF story redesign")
        result = PROBE.probe(self.root, "main", "HEAD")

        self.assertEqual("codex/pdf-story-redesign", branch)
        self.assertEqual("1", run(self.root, "rev-list", "--count", "HEAD..main"))
        self.assertTrue(result["mergeable"])
        self.assertEqual([], result["conflict_paths"])


if __name__ == "__main__":
    unittest.main()
