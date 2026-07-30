#!/usr/bin/env python3
"""Preserve exact generated artifacts, then clean a completed Cap PR worktree."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from conflict_probe import parse_worktrees  # noqa: E402


class CleanupBlocked(RuntimeError):
    """Raised before mutation when cleanup cannot be proven safe."""


def run(
    repo: Path,
    *args: str,
    check: bool = True,
) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(
        ["git", "-C", str(repo), *args],
        text=True,
        capture_output=True,
        check=False,
    )
    if check and result.returncode:
        detail = result.stderr.strip() or result.stdout.strip()
        raise RuntimeError(f"git {' '.join(args)} failed: {detail}")
    return result


def validate_branch(repo: Path, branch: str, label: str) -> None:
    result = run(repo, "check-ref-format", "--branch", branch, check=False)
    if result.returncode:
        raise CleanupBlocked(f"{label} is not a valid branch name: {branch}")


def local_ref_sha(repo: Path, branch: str) -> str | None:
    result = run(
        repo,
        "rev-parse",
        "--verify",
        f"refs/heads/{branch}",
        check=False,
    )
    return result.stdout.strip() if result.returncode == 0 else None


def remote_ref_sha(repo: Path, branch: str) -> str | None:
    result = run(
        repo,
        "ls-remote",
        "--heads",
        "origin",
        f"refs/heads/{branch}",
        check=False,
    )
    if result.returncode:
        detail = result.stderr.strip() or result.stdout.strip()
        raise CleanupBlocked(f"could not verify origin/{branch}: {detail}")
    line = result.stdout.strip()
    return line.split()[0] if line else None


def current_branch(repo: Path) -> str | None:
    branch = run(repo, "branch", "--show-current").stdout.strip()
    return branch or None


def is_clean(repo: Path) -> bool:
    return not run(
        repo,
        "status",
        "--porcelain=v1",
        "-z",
        "--untracked-files=all",
    ).stdout


def dirty_entries(repo: Path) -> dict[str, str]:
    output = run(
        repo,
        "status",
        "--porcelain=v1",
        "-z",
        "--untracked-files=all",
    ).stdout
    entries: dict[str, str] = {}
    for raw in output.split("\0"):
        if not raw:
            continue
        if len(raw) < 4 or raw[2] != " ":
            raise CleanupBlocked("could not safely parse current worktree status")
        entries[raw[3:]] = raw[:2]
    return entries


def is_secret_like(path: Path) -> bool:
    names = {part.lower() for part in path.parts}
    filename = path.name.lower()
    return (
        any(name.startswith(".env") for name in names)
        or any(
            marker in filename
            for marker in ("credential", "private-key", "private_key", "secret", "token")
        )
        or path.suffix.lower() in {".key", ".pem", ".p12", ".pfx"}
        or filename in {"id_rsa", "id_ed25519"}
    )


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def artifact_bundle_path(
    repo: Path,
    expected_head: str,
    expected_head_sha: str,
    artifact_root: Path | None,
) -> Path:
    if artifact_root is None:
        codex_home = Path(
            os.environ.get("CODEX_HOME") or Path.home() / ".codex"
        )
        artifact_root = codex_home / "artifacts" / "cap-pr"
    safe_head = re.sub(r"[^A-Za-z0-9._-]+", "-", expected_head).strip("-")
    base = artifact_root.expanduser().resolve() / repo.name
    candidate = base / f"{safe_head}-{expected_head_sha[:8]}"
    suffix = 2
    while candidate.exists():
        candidate = base / f"{safe_head}-{expected_head_sha[:8]}-{suffix}"
        suffix += 1
    return candidate


def preserve_generated_artifacts(
    repo: Path,
    paths: list[Path],
    *,
    expected_head: str,
    expected_head_sha: str,
    artifact_root: Path | None,
) -> dict[str, Any] | None:
    entries = dirty_entries(repo)
    if not entries:
        if paths:
            raise CleanupBlocked("preserve paths were supplied but the worktree is clean")
        return None
    if not paths:
        raise CleanupBlocked("current worktree is dirty; cleanup made no changes")

    tracked_or_modified = {
        path: state for path, state in entries.items() if state != "??"
    }
    if tracked_or_modified:
        raise CleanupBlocked(
            "tracked or modified files remain; generated-artifact preservation is unsafe"
        )

    requested: dict[str, Path] = {}
    for requested_path in paths:
        source_candidate = (
            requested_path
            if requested_path.is_absolute()
            else repo / requested_path
        )
        if source_candidate.is_symlink():
            raise CleanupBlocked(
                f"preserve path is a symlink: {requested_path}"
            )
        source = source_candidate.resolve()
        try:
            relative = source.relative_to(repo)
        except ValueError as error:
            raise CleanupBlocked(
                f"preserve path is outside the current worktree: {requested_path}"
            ) from error
        if not source.is_file():
            raise CleanupBlocked(
                f"preserve path is not a regular file: {requested_path}"
            )
        if is_secret_like(relative):
            raise CleanupBlocked(
                f"refusing to archive secret-like path: {relative}"
            )
        requested[relative.as_posix()] = source

    if set(requested) != set(entries):
        missing = sorted(set(entries) - set(requested))
        extra = sorted(set(requested) - set(entries))
        detail = []
        if missing:
            detail.append(f"unclassified dirty paths: {', '.join(missing)}")
        if extra:
            detail.append(f"paths not reported dirty: {', '.join(extra)}")
        raise CleanupBlocked("; ".join(detail))

    bundle = artifact_bundle_path(
        repo,
        expected_head,
        expected_head_sha,
        artifact_root,
    )
    manifest_entries = []
    for relative, source in sorted(requested.items()):
        destination = bundle / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        source_hash = sha256(source)
        shutil.copy2(source, destination)
        if sha256(destination) != source_hash:
            raise RuntimeError(f"artifact copy verification failed: {relative}")
        source.unlink()
        manifest_entries.append(
            {
                "original_path": relative,
                "preserved_path": str(destination),
                "bytes": destination.stat().st_size,
                "sha256": source_hash,
            }
        )

    manifest = {
        "source_worktree": str(repo),
        "head_branch": expected_head,
        "head_sha": expected_head_sha,
        "files": manifest_entries,
    }
    manifest_path = bundle / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    return {
        "bundle": str(bundle),
        "manifest": str(manifest_path),
        "files": manifest_entries,
    }


def read_pr(repo: Path, pr: str) -> dict[str, Any]:
    result = subprocess.run(
        [
            "gh",
            "pr",
            "view",
            pr,
            "--json",
            "number,url,state,mergedAt,baseRefName,headRefName,headRefOid,mergeCommit",
        ],
        cwd=repo,
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode:
        detail = result.stderr.strip() or result.stdout.strip()
        raise CleanupBlocked(f"could not read back PR {pr}: {detail}")
    return json.loads(result.stdout)


def read_open_prs(repo: Path, head_branch: str) -> list[dict[str, Any]]:
    result = subprocess.run(
        [
            "gh",
            "pr",
            "list",
            "--head",
            head_branch,
            "--state",
            "open",
            "--limit",
            "100",
            "--json",
            "number,url",
        ],
        cwd=repo,
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode:
        detail = result.stderr.strip() or result.stdout.strip()
        raise CleanupBlocked(
            f"could not verify other open PRs for {head_branch}: {detail}"
        )
    return json.loads(result.stdout)


def validate_pr_proof(
    pr_data: dict[str, Any],
    *,
    expected_base: str,
    expected_head: str,
    expected_head_sha: str,
    open_prs: list[dict[str, Any]],
) -> None:
    if pr_data.get("state") != "MERGED" or not pr_data.get("mergedAt"):
        raise CleanupBlocked("GitHub has not read the exact PR back as MERGED")
    if pr_data.get("baseRefName") != expected_base:
        raise CleanupBlocked(
            f"PR base changed from {expected_base} to {pr_data.get('baseRefName')}"
        )
    if pr_data.get("headRefName") != expected_head:
        raise CleanupBlocked(
            f"PR head changed from {expected_head} to {pr_data.get('headRefName')}"
        )
    if pr_data.get("headRefOid") != expected_head_sha:
        raise CleanupBlocked("PR head SHA no longer matches the guarded merge SHA")
    if open_prs:
        numbers = ", ".join(str(item.get("number")) for item in open_prs)
        raise CleanupBlocked(
            f"the head branch is still used by open PR(s): {numbers}"
        )


def cleanup(
    repo: Path,
    *,
    pr_data: dict[str, Any],
    expected_base: str,
    expected_head: str,
    expected_head_sha: str,
    open_prs: list[dict[str, Any]],
    preserve_paths: list[Path] | None = None,
    artifact_root: Path | None = None,
) -> dict[str, Any]:
    repo = Path(
        run(repo, "rev-parse", "--show-toplevel").stdout.strip()
    ).resolve()
    validate_branch(repo, expected_base, "base branch")
    validate_branch(repo, expected_head, "head branch")

    protected_names = {
        expected_base,
        "main",
        "master",
        "production",
        "prod",
        "release",
        "staging",
    }
    if expected_head in protected_names:
        raise CleanupBlocked(f"refusing to clean protected branch {expected_head}")

    validate_pr_proof(
        pr_data,
        expected_base=expected_base,
        expected_head=expected_head,
        expected_head_sha=expected_head_sha,
        open_prs=open_prs,
    )

    worktrees = parse_worktrees(repo)
    if not worktrees:
        raise CleanupBlocked("Git returned no registered worktrees")
    primary = Path(worktrees[0]["worktree"]).resolve()
    target_record = next(
        (
            item
            for item in worktrees
            if Path(item["worktree"]).resolve() == repo
        ),
        None,
    )
    if target_record is None:
        raise CleanupBlocked("current checkout is not a registered worktree")
    if current_branch(repo) != expected_head:
        raise CleanupBlocked(
            f"current worktree is not attached to {expected_head}"
        )
    if run(repo, "rev-parse", "HEAD").stdout.strip() != expected_head_sha:
        raise CleanupBlocked("current worktree HEAD differs from the merged PR head")
    local_sha = local_ref_sha(primary, expected_head)
    if local_sha != expected_head_sha:
        raise CleanupBlocked("local head branch differs from the merged PR head")
    remote_sha = remote_ref_sha(primary, expected_head)
    if remote_sha is not None and remote_sha != expected_head_sha:
        raise CleanupBlocked("remote head branch moved after the merged PR")

    preserved_artifacts = preserve_generated_artifacts(
        repo,
        preserve_paths or [],
        expected_head=expected_head,
        expected_head_sha=expected_head_sha,
        artifact_root=artifact_root,
    )
    if not is_clean(repo):
        raise RuntimeError(
            "worktree changed while artifacts were being preserved; cleanup stopped"
        )

    target_is_primary = repo == primary
    worktree_removed = False
    primary_switched_to_base = False
    local_branch_deleted = False
    local_branch_forced = False

    if target_is_primary:
        base_checked_out_elsewhere = any(
            Path(item["worktree"]).resolve() != primary
            and item.get("branch") == f"refs/heads/{expected_base}"
            for item in worktrees
        )
        if not base_checked_out_elsewhere:
            if local_ref_sha(primary, expected_base):
                run(primary, "switch", expected_base)
                primary_switched_to_base = True
            elif remote_ref_sha(primary, expected_base):
                run(
                    primary,
                    "switch",
                    "-c",
                    expected_base,
                    "--track",
                    f"origin/{expected_base}",
                )
                primary_switched_to_base = True
    else:
        os.chdir(primary)
        run(primary, "worktree", "remove", str(repo))
        worktree_removed = True

    branch_still_checked_out = any(
        item.get("branch") == f"refs/heads/{expected_head}"
        for item in parse_worktrees(primary)
    )
    if not branch_still_checked_out:
        deletion = run(
            primary,
            "branch",
            "-d",
            expected_head,
            check=False,
        )
        if deletion.returncode:
            if local_ref_sha(primary, expected_head) != expected_head_sha:
                raise RuntimeError(
                    "local branch changed during cleanup; refusing forced deletion"
                )
            run(primary, "branch", "-D", expected_head)
            local_branch_forced = True
        local_branch_deleted = True

    remote_branch_deleted = remote_sha is None
    if remote_sha is not None:
        run(primary, "push", "origin", "--delete", expected_head)
        remote_branch_deleted = True

    remaining = parse_worktrees(primary)
    if worktree_removed and any(
        Path(item["worktree"]).resolve() == repo for item in remaining
    ):
        raise RuntimeError("target worktree still appears in Git registration")
    if local_branch_deleted and local_ref_sha(primary, expected_head) is not None:
        raise RuntimeError("local merged branch still exists after cleanup")
    if remote_branch_deleted and remote_ref_sha(primary, expected_head) is not None:
        raise RuntimeError("remote merged branch still exists after cleanup")

    return {
        "pr": pr_data.get("url") or pr_data.get("number"),
        "state": "MERGED",
        "base": expected_base,
        "head": expected_head,
        "head_sha": expected_head_sha,
        "merge_commit": (pr_data.get("mergeCommit") or {}).get("oid"),
        "target_worktree": str(repo),
        "primary_worktree": str(primary),
        "target_is_primary": target_is_primary,
        "worktree_removed": worktree_removed,
        "primary_switched_to_base": primary_switched_to_base,
        "local_branch_deleted": local_branch_deleted,
        "local_branch_forced": local_branch_forced,
        "remote_branch_deleted": remote_branch_deleted,
        "preserved_artifacts": preserved_artifacts,
        "unrelated_worktrees_remaining": len(remaining) - 1,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--pr", required=True)
    parser.add_argument("--base", required=True)
    parser.add_argument("--head-branch", required=True)
    parser.add_argument("--head-sha", required=True)
    parser.add_argument(
        "--preserve-generated",
        action="append",
        type=Path,
        default=[],
        metavar="PATH",
        help="exact untracked generated file to preserve outside the worktree",
    )
    args = parser.parse_args()

    try:
        pr_data = read_pr(args.repo, args.pr)
        open_prs = read_open_prs(args.repo, args.head_branch)
        result = cleanup(
            args.repo,
            pr_data=pr_data,
            expected_base=args.base,
            expected_head=args.head_branch,
            expected_head_sha=args.head_sha,
            open_prs=open_prs,
            preserve_paths=args.preserve_generated,
        )
    except (CleanupBlocked, RuntimeError, json.JSONDecodeError) as error:
        print(json.dumps({"status": "blocked", "reason": str(error)}, indent=2))
        return 2

    print(json.dumps({"status": "cleaned", **result}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
