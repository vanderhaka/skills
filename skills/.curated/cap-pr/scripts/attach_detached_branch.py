#!/usr/bin/env python3
"""Attach a detached worktree to a unique feature branch without changing its contents."""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path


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


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:48].rstrip("-")


def ref_exists(repo: Path, ref: str) -> bool:
    return git(repo, "show-ref", "--verify", "--quiet", ref, check=False).returncode == 0


def choose_branch(repo: Path, slug: str, prefix: str) -> str:
    safe_prefix = slugify(prefix) or "codex"
    safe_slug = slugify(slug)
    if not safe_slug:
        short_sha = git(repo, "rev-parse", "--short=8", "HEAD").stdout.strip()
        safe_slug = f"cap-pr-{short_sha}"

    base = f"{safe_prefix}/{safe_slug}"
    candidate = base
    suffix = 2
    while ref_exists(repo, f"refs/heads/{candidate}") or ref_exists(
        repo, f"refs/remotes/origin/{candidate}"
    ):
        candidate = f"{base}-{suffix}"
        suffix += 1
    return candidate


def attach(repo: Path, slug: str, prefix: str) -> str:
    root = Path(git(repo, "rev-parse", "--show-toplevel").stdout.strip()).resolve()
    current_branch = git(root, "branch", "--show-current").stdout.strip()
    if current_branch:
        raise RuntimeError(f"worktree is already attached to {current_branch}")

    head_before = git(root, "rev-parse", "HEAD").stdout.strip()
    status_before = git(root, "status", "--porcelain=v1", "-z").stdout
    branch = choose_branch(root, slug, prefix)

    git(root, "switch", "-c", branch)

    head_after = git(root, "rev-parse", "HEAD").stdout.strip()
    status_after = git(root, "status", "--porcelain=v1", "-z").stdout
    attached_branch = git(root, "branch", "--show-current").stdout.strip()
    if head_after != head_before or status_after != status_before or attached_branch != branch:
        raise RuntimeError(
            "branch attachment did not preserve HEAD and worktree state; stop before continuing"
        )
    return branch


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Attach detached HEAD to a unique inferred feature branch."
    )
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--slug", default="")
    parser.add_argument("--prefix", default="codex")
    args = parser.parse_args()

    try:
        branch = attach(args.repo, args.slug, args.prefix)
    except (RuntimeError, OSError) as error:
        print(f"cap-pr branch attachment failed: {error}", file=sys.stderr)
        return 2

    print(branch)
    return 0


if __name__ == "__main__":
    sys.exit(main())
