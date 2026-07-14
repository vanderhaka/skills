#!/usr/bin/env python3
"""Find candidate app routes from common web project layouts.

This is a read-only seed generator for UX audits. It does not replace browser
crawling because auth, redirects, dynamic params, and generated links still need
rendered verification.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlparse
import xml.etree.ElementTree as ET


IGNORE_DIRS = {
    ".git",
    ".next",
    ".nuxt",
    ".svelte-kit",
    ".turbo",
    ".vercel",
    "build",
    "coverage",
    "dist",
    "node_modules",
    "out",
}

ROUTE_EXTS = {".js", ".jsx", ".ts", ".tsx", ".md", ".mdx", ".svelte", ".vue"}
SOURCE_EXTS = {".js", ".jsx", ".ts", ".tsx", ".vue", ".svelte"}


def should_skip(path: Path) -> bool:
    return any(part in IGNORE_DIRS for part in path.parts)


def normalize_route(route: str) -> str:
    route = route.strip()
    if not route:
        return "/"
    if route.startswith("http://") or route.startswith("https://"):
        parsed = urlparse(route)
        route = parsed.path or "/"
    if route.startswith("#") or route.startswith("?"):
        return ""
    if not route.startswith("/"):
        route = "/" + route
    route = re.sub(r"/+", "/", route)
    if len(route) > 1:
        route = route.rstrip("/")
    return route or "/"


def convert_segment(segment: str) -> str:
    if not segment or segment.startswith("@"):
        return ""
    if segment.startswith("(") and segment.endswith(")"):
        return ""
    if segment.startswith("(.)") or segment.startswith("(..)") or segment.startswith("(...)"):
        return ""
    if segment.startswith("[[...") and segment.endswith("]]"):
        return ":" + segment[5:-2] + "*?"
    if segment.startswith("[...") and segment.endswith("]"):
        return ":" + segment[4:-1] + "*"
    if segment.startswith("[") and segment.endswith("]"):
        return ":" + segment[1:-1]
    if segment.startswith("$") and len(segment) > 1:
        return ":" + segment[1:]
    return segment


def path_to_route(parts: list[str]) -> str:
    clean = [convert_segment(part) for part in parts]
    clean = [part for part in clean if part]
    if clean and clean[-1] in {"index", "_index"}:
        clean = clean[:-1]
    return "/" + "/".join(clean) if clean else "/"


def add_route(routes: dict[str, dict], route: str, source: str, detail: str) -> None:
    route = normalize_route(route)
    if not route or route == "/*":
        return
    entry = routes.setdefault(
        route,
        {
            "route": route,
            "sources": [],
            "dynamic": ":" in route or "*" in route,
        },
    )
    entry["sources"].append({"source": source, "detail": detail})


def discover_next_app(root: Path, routes: dict[str, dict]) -> None:
    for app_dir in [root / "app", root / "src" / "app"]:
        if not app_dir.exists():
            continue
        for file in app_dir.rglob("*"):
            if should_skip(file) or file.suffix not in ROUTE_EXTS:
                continue
            if file.stem != "page" and not file.name.startswith("+page."):
                continue
            rel = file.relative_to(app_dir)
            add_route(routes, path_to_route(list(rel.parts[:-1])), "file", str(file))


def discover_pages_dir(root: Path, routes: dict[str, dict]) -> None:
    for pages_dir in [root / "pages", root / "src" / "pages"]:
        if not pages_dir.exists():
            continue
        for file in pages_dir.rglob("*"):
            if should_skip(file) or file.suffix not in ROUTE_EXTS:
                continue
            rel = file.relative_to(pages_dir)
            parts = list(rel.with_suffix("").parts)
            if not parts or parts[0] == "api" or parts[-1].startswith("_"):
                continue
            add_route(routes, path_to_route(parts), "file", str(file))


def discover_svelte_routes(root: Path, routes: dict[str, dict]) -> None:
    for routes_dir in [root / "src" / "routes", root / "routes"]:
        if not routes_dir.exists():
            continue
        for file in routes_dir.rglob("+page.*"):
            if should_skip(file) or file.suffix not in ROUTE_EXTS:
                continue
            rel = file.relative_to(routes_dir)
            add_route(routes, path_to_route(list(rel.parts[:-1])), "file", str(file))


def discover_remix_routes(root: Path, routes: dict[str, dict]) -> None:
    remix_dir = root / "app" / "routes"
    if not remix_dir.exists():
        return
    for file in remix_dir.rglob("*"):
        if should_skip(file) or file.suffix not in ROUTE_EXTS:
            continue
        rel = file.relative_to(remix_dir).with_suffix("")
        raw = "/".join(rel.parts).replace(".", "/")
        parts = [part for part in raw.split("/") if part and not part.startswith("_")]
        add_route(routes, path_to_route(parts), "file", str(file))


ROUTE_PATTERNS = [
    re.compile(r"<Route\b[^>]*\bpath\s*=\s*['\"]([^'\"]+)['\"]"),
    re.compile(r"\bpath\s*:\s*['\"](/?[^'\"{}]+)['\"]"),
    re.compile(r"\bpath\s*=\s*['\"](/?[^'\"]+)['\"]"),
]


def discover_source_literals(root: Path, routes: dict[str, dict]) -> None:
    for file in root.rglob("*"):
        if should_skip(file) or file.suffix not in SOURCE_EXTS:
            continue
        try:
            text = file.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        if len(text) > 600_000:
            continue
        for pattern in ROUTE_PATTERNS:
            for match in pattern.finditer(text):
                candidate = match.group(1)
                if candidate in {"*", "/*"} or candidate.startswith(":"):
                    continue
                add_route(routes, candidate, "source-literal", str(file))


def discover_sitemaps(root: Path, routes: dict[str, dict]) -> None:
    for file in root.rglob("sitemap*.xml"):
        if should_skip(file):
            continue
        try:
            tree = ET.parse(file)
        except ET.ParseError:
            continue
        except OSError:
            continue
        for loc in tree.findall(".//{*}loc"):
            if loc.text:
                add_route(routes, loc.text, "sitemap", str(file))


def discover(root: Path, include_source_literals: bool = False) -> list[dict]:
    routes: dict[str, dict] = {}
    discover_next_app(root, routes)
    discover_pages_dir(root, routes)
    discover_svelte_routes(root, routes)
    discover_remix_routes(root, routes)
    discover_sitemaps(root, routes)
    if include_source_literals:
        discover_source_literals(root, routes)
    return [routes[key] for key in sorted(routes)]


def render_markdown(entries: list[dict]) -> str:
    lines = [
        "| Route | Dynamic | Sources |",
        "| --- | --- | --- |",
    ]
    for entry in entries:
        sources = "; ".join(
            f"{item['source']}: {item['detail']}" for item in entry["sources"][:3]
        )
        if len(entry["sources"]) > 3:
            sources += f"; +{len(entry['sources']) - 3} more"
        lines.append(
            f"| `{entry['route']}` | {'yes' if entry['dynamic'] else 'no'} | {sources} |"
        )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Discover candidate web app routes.")
    parser.add_argument("--root", default=".", help="Project root to inspect")
    parser.add_argument(
        "--format",
        choices=("markdown", "json"),
        default="markdown",
        help="Output format",
    )
    parser.add_argument(
        "--include-source-literals",
        action="store_true",
        help="Also scan source files for route-like path literals. Useful for React Router, but may include false positives.",
    )
    args = parser.parse_args()

    root = Path(args.root).resolve()
    entries = discover(root, include_source_literals=args.include_source_literals)
    if args.format == "json":
        print(json.dumps(entries, indent=2))
    else:
        print(render_markdown(entries))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
