#!/usr/bin/env python3
"""Report merge conflicts and worktree overlap without changing refs or worktrees."""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any


def git(repo: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(
        ["git", "-C", str(repo), *args],
        text=True,
        capture_output=True,
        check=False,
    )
    if check and result.returncode != 0:
        message = result.stderr.strip() or result.stdout.strip() or "git command failed"
        raise RuntimeError(message)
    return result


def nul_names(repo: Path, *args: str) -> set[str]:
    result = git(repo, *args)
    return {name for name in result.stdout.split("\0") if name}


def parse_worktrees(repo: Path) -> list[dict[str, Any]]:
    output = git(repo, "worktree", "list", "--porcelain").stdout
    records: list[dict[str, Any]] = []
    current: dict[str, Any] = {}
    for line in output.splitlines() + [""]:
        if not line:
            if current:
                records.append(current)
                current = {}
            continue
        key, _, value = line.partition(" ")
        current[key] = value if value else True
    return records


def changed_paths(worktree: Path) -> set[str]:
    return (
        nul_names(worktree, "diff", "--name-only", "-z")
        | nul_names(worktree, "diff", "--cached", "--name-only", "-z")
        | nul_names(worktree, "ls-files", "--others", "--exclude-standard", "-z")
    )


def branch_changes(repo: Path, base: str, head: str) -> set[str]:
    if git(repo, "merge-base", "--is-ancestor", base, head, check=False).returncode == 0:
        return nul_names(repo, "diff", "--name-only", "-z", f"{base}...{head}")
    merge_base = git(repo, "merge-base", base, head, check=False)
    if merge_base.returncode != 0:
        return set()
    return nul_names(repo, "diff", "--name-only", "-z", f"{merge_base.stdout.strip()}..{head}")


def conflict_paths(output: str) -> list[str]:
    paths: set[str] = set()
    patterns = (
        r"Merge conflict in (.+)$",
        r"CONFLICT \([^)]*\): (.+?) deleted in ",
        r"CONFLICT \([^)]*\): (.+?) added in both",
        r"CONFLICT \([^)]*\): (.+?) renamed to ",
    )
    for line in output.splitlines():
        for pattern in patterns:
            match = re.search(pattern, line)
            if match:
                paths.add(match.group(1).strip())
                break
    return sorted(paths)


def probe(repo: Path, base: str, head: str) -> dict[str, Any]:
    root = Path(git(repo, "rev-parse", "--show-toplevel").stdout.strip()).resolve()
    git(root, "rev-parse", "--verify", f"{base}^{{commit}}")
    git(root, "rev-parse", "--verify", f"{head}^{{commit}}")

    candidate_paths = branch_changes(root, base, head)
    merge = git(
        root,
        "merge-tree",
        "--write-tree",
        "--name-only",
        "--messages",
        base,
        head,
        check=False,
    )
    merge_output = "\n".join(part for part in (merge.stdout, merge.stderr) if part)
    conflicts = conflict_paths(merge_output)
    if merge.returncode != 0 and not conflicts:
        conflicts = ["<conflict path unavailable>"]

    current_root = root.resolve()
    worktrees: list[dict[str, Any]] = []
    for record in parse_worktrees(root):
        path = Path(str(record["worktree"])).resolve()
        if path == current_root or not path.exists():
            continue
        worktree_head = str(record.get("HEAD", ""))
        branch_ref = str(record.get("branch", "detached"))
        branch = branch_ref.removeprefix("refs/heads/")
        dirty = changed_paths(path)
        committed = branch_changes(root, base, worktree_head) if worktree_head else set()
        overlap = candidate_paths & (dirty | committed)
        worktrees.append(
            {
                "path": str(path),
                "branch": branch,
                "head": worktree_head,
                "dirty_path_count": len(dirty),
                "overlap_paths": sorted(overlap),
            }
        )

    return {
        "repository": str(root),
        "base": base,
        "head": head,
        "mergeable": merge.returncode == 0,
        "conflict_paths": conflicts,
        "candidate_path_count": len(candidate_paths),
        "other_worktrees": worktrees,
        "intent_review_required": any(item["overlap_paths"] for item in worktrees),
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Inspect mergeability and worktree path overlap without mutating refs or worktrees."
    )
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    try:
        result = probe(args.repo, args.base, args.head)
    except (RuntimeError, OSError) as error:
        print(f"cap-pr conflict probe failed: {error}", file=sys.stderr)
        return 2

    if args.json:
        print(json.dumps(result, indent=2, sort_keys=True))
    else:
        state = "clean" if result["mergeable"] else "conflicted"
        print(f"Merge simulation: {state} ({result['base']} <- {result['head']})")
        if result["conflict_paths"]:
            print("Conflict paths: " + ", ".join(result["conflict_paths"]))
        for item in result["other_worktrees"]:
            overlap = ", ".join(item["overlap_paths"]) or "none"
            dirty = item["dirty_path_count"]
            print(
                f"Worktree: {item['path']} | branch: {item['branch']} | "
                f"dirty paths: {dirty} | overlap: {overlap}"
            )
        if result["intent_review_required"]:
            print("Intent review required: another worktree overlaps candidate paths.")

    return 0 if result["mergeable"] else 1


if __name__ == "__main__":
    sys.exit(main())
