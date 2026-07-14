from __future__ import annotations

import importlib.util
import shutil
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skills" / ".curated" / "playwright-ux-review" / "scripts"


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


discover_routes = load_module("playwright_discover_routes", SCRIPTS / "discover_routes.py")
locate_context = load_module("playwright_locate_issue_context", SCRIPTS / "locate_issue_context.py")


def write_file(root: Path, relative_path: str, content: str = "export default null\n") -> None:
    path = root / relative_path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


class DiscoverRoutesTests(unittest.TestCase):
    def test_discovers_framework_routes_and_ignores_generated_directories(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            write_file(root, "app/page.tsx")
            write_file(root, "app/(marketing)/about/page.tsx")
            write_file(root, "app/blog/[slug]/page.tsx")
            write_file(root, "pages/api/health.ts")
            write_file(root, "node_modules/pkg/pages/leak.tsx")

            routes = {entry["route"] for entry in discover_routes.discover(root)}

            self.assertEqual({"/", "/about", "/blog/:slug"}, routes)


class LocateIssueContextTests(unittest.TestCase):
    def test_dynamic_route_files_are_ranked_as_candidates(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            write_file(root, "app/users/[id]/page.tsx")
            write_file(root, "pages/users/[id].tsx")

            candidates = locate_context.collect_route_candidates(root, "/users/123", 8)

            self.assertEqual(
                {"app/users/[id]/page.tsx", "pages/users/[id].tsx"},
                {candidate.relpath for candidate in candidates},
            )

    @unittest.skipUnless(shutil.which("rg"), "ripgrep is required by locate_issue_context.py")
    def test_text_search_excludes_git_metadata_and_dependencies(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            write_file(root, "src/example.ts", "const marker = 'needle-token';\n")
            write_file(root, ".git/logs/HEAD", "needle-token\n")
            write_file(root, "node_modules/pkg/index.js", "needle-token\n")

            matches = locate_context.run_rg(root, "needle-token", 10)

            self.assertEqual(["src/example.ts:1:const marker = 'needle-token';"], matches)


if __name__ == "__main__":
    unittest.main()
