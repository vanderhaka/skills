#!/usr/bin/env python3
"""
Locate likely code context for a browser issue in a Next.js-style repo.

Given a route and one or more visible error strings, this script:
- finds route file candidates in app/ and pages/ conventions
- searches for exact text matches
- searches for keyword matches derived from the inputs
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

CODE_SUFFIXES = (".tsx", ".ts", ".jsx", ".js", ".mdx")
SEARCH_EXCLUDES = [
    "!**/.git/**",
    "!**/node_modules/**",
    "!**/.next/**",
    "!**/dist/**",
    "!**/build/**",
    "!**/coverage/**",
    "!**/out/**",
]
WALK_EXCLUDES = {"node_modules", ".next", "dist", "build", "coverage", "out", ".git"}
KEYWORD_BLACKLIST = {
    "http",
    "https",
    "localhost",
    "error",
    "errors",
    "failed",
    "failure",
    "route",
    "page",
}


@dataclass(order=True)
class RouteCandidate:
    score: int
    relpath: str
    pattern: str
    kind: str


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Locate likely source context for a UI issue.")
    parser.add_argument("--root", required=True, help="Repository root to search")
    parser.add_argument("--route", required=True, help="Route path or URL, for example /matt")
    parser.add_argument(
        "--text",
        action="append",
        default=[],
        help="Exact visible error text, helper name, or stack token to search for",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=8,
        help="Maximum route candidates or matches to print per section",
    )
    return parser.parse_args()


def normalize_route(raw: str) -> str:
    raw = raw.strip()
    if not raw:
        return "/"
    if "://" in raw:
        parsed = urlparse(raw)
        raw = parsed.path or "/"
    raw = raw.split("?", 1)[0].split("#", 1)[0]
    if not raw.startswith("/"):
        raw = "/" + raw
    return raw or "/"


def route_segments(route: str) -> list[str]:
    return [segment for segment in route.strip("/").split("/") if segment]


def sanitize_segment(segment: str) -> str | None:
    if not segment:
        return None
    if segment.startswith("@"):
        return None
    if segment.startswith("(") and segment.endswith(")"):
        return None
    return segment


def app_pattern_from_file(relpath: str) -> str | None:
    prefixes = ("app/", "src/app/")
    for prefix in prefixes:
        if relpath.startswith(prefix) and "/page." in relpath:
            path_part = relpath[len(prefix) :]
            path_part = re.sub(r"/page\.[^.]+$", "", path_part)
            if not path_part:
                return "/"
            segments = [sanitize_segment(part) for part in path_part.split("/")]
            kept = [part for part in segments if part]
            return "/" + "/".join(kept) if kept else "/"
    return None


def pages_pattern_from_file(relpath: str) -> str | None:
    prefixes = ("pages/", "src/pages/")
    for prefix in prefixes:
        if relpath.startswith(prefix):
            path_part = relpath[len(prefix) :]
            if path_part.startswith("api/"):
                return None
            path_part = re.sub(r"\.[^.]+$", "", path_part)
            path_part = re.sub(r"/index$", "", path_part)
            if not path_part:
                return "/"
            return "/" + path_part
    return None


def file_route_pattern(relpath: str) -> tuple[str | None, str | None]:
    if "/page." in relpath:
        pattern = app_pattern_from_file(relpath)
        if pattern is not None:
            return pattern, "app-router"
    pattern = pages_pattern_from_file(relpath)
    if pattern is not None:
        return pattern, "pages-router"
    return None, None


def segment_matches(pattern_segment: str, actual_segments: list[str], index: int) -> tuple[bool, int]:
    if pattern_segment.startswith("[[...") and pattern_segment.endswith("]]"):
        return True, len(actual_segments)
    if pattern_segment.startswith("[...") and pattern_segment.endswith("]"):
        return index < len(actual_segments), len(actual_segments)
    if pattern_segment.startswith("[") and pattern_segment.endswith("]"):
        return index < len(actual_segments), index + 1
    if index >= len(actual_segments):
        return False, index
    return pattern_segment == actual_segments[index], index + 1


def score_pattern(pattern: str, route: str) -> int | None:
    pattern_parts = route_segments(pattern)
    route_parts = route_segments(route)

    index = 0
    static_matches = 0
    dynamic_segments = 0
    catch_all_used = False

    for part in pattern_parts:
        matched, next_index = segment_matches(part, route_parts, index)
        if not matched:
            return None
        if part.startswith("[[...") or part.startswith("[..."):
            catch_all_used = True
            dynamic_segments += 1
        elif part.startswith("[") and part.endswith("]"):
            dynamic_segments += 1
        else:
            static_matches += 1
        index = next_index

    if not catch_all_used and index != len(route_parts):
        return None

    return (static_matches * 10) - (dynamic_segments * 2) - len(pattern_parts)


def collect_route_candidates(root: Path, route: str, limit: int) -> list[RouteCandidate]:
    candidates: list[RouteCandidate] = []
    for current_root, dirnames, filenames in os.walk(root):
        dirnames[:] = [dirname for dirname in dirnames if dirname not in WALK_EXCLUDES]
        current_root_path = Path(current_root)
        for filename in filenames:
            file_path = current_root_path / filename
            if file_path.suffix not in CODE_SUFFIXES:
                continue
            relpath = file_path.relative_to(root).as_posix()
            pattern, kind = file_route_pattern(relpath)
            if not pattern:
                continue
            score = score_pattern(pattern, route)
            if score is None:
                continue
            candidates.append(
                RouteCandidate(score=score, relpath=relpath, pattern=pattern, kind=kind)
            )
    return sorted(candidates, reverse=True)[:limit]


def run_rg(root: Path, pattern: str, limit: int, fixed_strings: bool = True) -> list[str]:
    command = [
        "rg",
        "-n",
        "--hidden",
        "--max-count",
        str(limit),
    ]
    if fixed_strings:
        command.append("-F")
    for glob in SEARCH_EXCLUDES:
        command.extend(["--glob", glob])
    command.extend([pattern, str(root)])
    completed = subprocess.run(command, capture_output=True, text=True, check=False)
    if completed.returncode not in (0, 1):
        raise RuntimeError(completed.stderr.strip() or f"rg failed for pattern: {pattern}")
    lines = [line for line in completed.stdout.splitlines() if line.strip()]
    return [line.replace(str(root) + "/", "", 1) for line in lines[:limit]]


def derive_keywords(route: str, texts: list[str]) -> list[str]:
    tokens = route_segments(route)
    for text in texts:
        tokens.extend(re.findall(r"[A-Za-z0-9_-]{4,}", text))
    keywords: list[str] = []
    seen = set()
    for token in tokens:
        lowered = token.lower()
        if lowered in KEYWORD_BLACKLIST:
            continue
        if lowered.isdigit():
            continue
        if lowered not in seen:
            keywords.append(token)
            seen.add(lowered)
    return keywords


def print_section(title: str, lines: list[str]) -> None:
    print(f"== {title} ==")
    if not lines:
        print("(none)")
        print()
        return
    for line in lines:
        print(line)
    print()


def main() -> int:
    args = parse_args()
    root = Path(args.root).resolve()
    if not root.exists():
        print(f"Repository root does not exist: {root}", file=sys.stderr)
        return 1

    route = normalize_route(args.route)
    print(f"Route: {route}")
    print(f"Root: {root}")
    print()

    route_candidates = collect_route_candidates(root, route, args.limit)
    route_lines = [
        f"- {candidate.relpath} ({candidate.kind}, pattern {candidate.pattern}, score {candidate.score})"
        for candidate in route_candidates
    ]
    print_section("Route candidates", route_lines)

    for text in args.text:
        stripped = text.strip()
        if not stripped:
            continue
        matches = run_rg(root, stripped, args.limit, fixed_strings=True)
        formatted = [f"- {line}" for line in matches]
        print_section(f'Exact text matches for "{stripped}"', formatted)

    keyword_hits: list[str] = []
    for keyword in derive_keywords(route, args.text):
        matches = run_rg(root, keyword, min(3, args.limit), fixed_strings=True)
        if matches:
            keyword_hits.append(f"- keyword: {keyword}")
            keyword_hits.extend(f"  {line}" for line in matches)
    print_section("Keyword matches", keyword_hits[: args.limit * 4])

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
