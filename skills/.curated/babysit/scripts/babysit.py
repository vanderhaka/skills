#!/usr/bin/env python3
"""Report what state a GitHub PR is in, so an agent knows what to do next.

Subcommands: status (one pass), watch (loop until not WAITING), reply (answer
and optionally resolve a review thread). Plain stdlib, calls the `gh` CLI, and
prints JSON on stdout.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

REPLY_PREFIXES = ("Fixed:", "Declined:", "Wrong:")
PR_FIELDS = (
    "number,url,state,isDraft,baseRefName,headRefName,headRefOid,mergeable,"
    "mergeStateStatus,reviewDecision,statusCheckRollup,createdAt,commits,author"
)
THREADS_QUERY = (
    "query($owner:String!,$name:String!,$number:Int!){"
    "repository(owner:$owner,name:$name){pullRequest(number:$number){"
    "reviewThreads(first:100){nodes{id isResolved isOutdated "
    "comments(first:20){nodes{databaseId author{login} body path line url createdAt}}}}}}}"
)
RESOLVE_MUTATION = (
    "mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{isResolved}}}"
)
MARKER_RE = re.compile(r"([a-z0-9-]+)-review-state:v1 (\{.*?\})\s*-->", re.DOTALL)
RUN_RE = re.compile(r"/actions/runs/(\d+)(?:/job/(\d+))?")
PASS_CONCLUSIONS = {"SUCCESS", "NEUTRAL", "SKIPPED"}


class GhError(Exception):
    pass


class NoPrError(GhError):
    pass


# ---------------------------------------------------------------- gh access

def gh(args: List[str], expect_json: bool = True) -> Any:
    try:
        result = subprocess.run(["gh", *args], text=True, capture_output=True)
    except FileNotFoundError:
        raise GhError("gh CLI not found on PATH")
    if result.returncode != 0:
        msg = (result.stderr or result.stdout or "gh failed").strip()
        if "no pull requests found" in msg.lower():
            raise NoPrError(msg)
        raise GhError(msg[:500])
    if not expect_json:
        return result.stdout
    out = result.stdout.strip()
    return json.loads(out) if out else None


def _repo_flag(repo: Optional[str]) -> List[str]:
    return ["-R", repo] if repo else []


def parse_paginated(text: str) -> List[Any]:
    """`gh api --paginate` prints one JSON array per page, back to back."""
    decoder = json.JSONDecoder()
    items: List[Any] = []
    i, text = 0, text.strip()
    while i < len(text):
        value, end = decoder.raw_decode(text, i)
        items.extend(value if isinstance(value, list) else [value])
        i = end
        while i < len(text) and text[i].isspace():
            i += 1
    return items


def fetch(pr_number: Optional[int], repo: Optional[str]) -> Dict[str, Any]:
    pr_args = ["pr", "view"] + ([str(pr_number)] if pr_number else [])
    pr = gh(pr_args + _repo_flag(repo) + ["--json", PR_FIELDS])
    repo_info = gh(["repo", "view"] + ([repo] if repo else [])
                   + ["--json", "nameWithOwner,defaultBranchRef"])
    owner, name = repo_info["nameWithOwner"].split("/", 1)
    number = pr["number"]
    data = gh(["api", "graphql", "-f", f"query={THREADS_QUERY}", "-f", f"owner={owner}",
               "-f", f"name={name}", "-F", f"number={number}"])
    pull = (((data or {}).get("data") or {}).get("repository") or {}).get("pullRequest") or {}
    threads = (pull.get("reviewThreads") or {}).get("nodes") or []
    raw = gh(["api", "--paginate", f"repos/{owner}/{name}/issues/{number}/comments"],
             expect_json=False)
    comments = parse_paginated(raw)
    return {"pr": pr, "repo": repo_info, "threads": threads, "comments": comments}


# ------------------------------------------------------------ pure classify

def parse_time(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def classify_checks(rollup: Optional[List[Dict[str, Any]]]) -> Dict[str, Any]:
    latest: Dict[Any, Dict[str, Any]] = {}
    for item in rollup or []:
        name = item.get("name") or item.get("context") or ""
        key = (item.get("workflowName") or "", name)
        started = item.get("startedAt") or ""
        if key not in latest or started >= (latest[key].get("startedAt") or ""):
            latest[key] = item
    passed: List[str] = []
    pending: List[str] = []
    failed: List[Dict[str, Any]] = []
    for (_, name), item in latest.items():
        if item.get("__typename") == "StatusContext" or "context" in item:
            state = (item.get("state") or "").upper()
            if state in ("PENDING", "EXPECTED", ""):
                pending.append(name)
            elif state == "SUCCESS":
                passed.append(name)
            else:
                failed.append(_failure(name, state, item.get("targetUrl")))
            continue
        if (item.get("status") or "").upper() != "COMPLETED":
            pending.append(name)
        elif (item.get("conclusion") or "").upper() in PASS_CONCLUSIONS:
            passed.append(name)
        else:
            failed.append(_failure(name, item.get("conclusion"), item.get("detailsUrl")))
    return {"passed": passed, "pending": pending, "failed": failed}


def _failure(name: str, conclusion: Any, url: Optional[str]) -> Dict[str, Any]:
    m = RUN_RE.search(url or "")
    return {
        "name": name,
        "conclusion": conclusion,
        "url": url,
        "run_id": int(m.group(1)) if m else None,
        "job_id": int(m.group(2)) if m and m.group(2) else None,
    }


def parse_markers(comments: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    """Latest review-state marker per reviewer, by comment update time."""
    found: Dict[str, Any] = {}
    for c in comments or []:
        stamp = c.get("updated_at") or c.get("created_at") or ""
        for m in MARKER_RE.finditer(c.get("body") or ""):
            name = m.group(1)
            try:
                data = json.loads(m.group(2))
            except ValueError:
                continue
            if isinstance(data.get("code_review"), dict):
                data = data["code_review"]
            if name not in found or stamp >= found[name][0]:
                found[name] = (stamp, {
                    "commit_sha": data.get("commit_sha"),
                    "status": data.get("status") or "completed",
                })
    return {k: v[1] for k, v in found.items()}


def classify_threads(threads: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    out = []
    for t in threads or []:
        nodes = (t.get("comments") or {}).get("nodes") or []
        if t.get("isResolved") or len(nodes) != 1:
            continue
        c = nodes[0]
        out.append({
            "thread_id": t.get("id"),
            "comment_id": c.get("databaseId"),
            "author": (c.get("author") or {}).get("login"),
            "path": c.get("path"),
            "line": c.get("line"),
            "outdated": bool(t.get("isOutdated")),
            "url": c.get("url"),
            "body": (c.get("body") or "")[:600],
        })
    return out


def latest_push(pr: Dict[str, Any], created: Optional[datetime]) -> Optional[datetime]:
    """When the head commit reached the PR, as near as GitHub lets us tell.

    A commit's own date can be hours older than its push, so take the latest of
    the commit date, the PR's creation and the first check started on the head
    (CI starts within seconds of a push).
    """
    commits = pr.get("commits") or []
    stamps = [parse_time((commits[-1] if commits else {}).get("committedDate")), created]
    starts = [parse_time(c.get("startedAt")) for c in pr.get("statusCheckRollup") or []]
    starts = [s for s in starts if s]
    if starts:
        stamps.append(min(starts))
    stamps = [s for s in stamps if s]
    return max(stamps) if stamps else None


def classify(pr: Dict[str, Any], repo: Dict[str, Any], threads: List[Dict[str, Any]],
             comments: List[Dict[str, Any]], now: datetime, review_grace: float,
             skip_reviewers: Optional[List[str]] = None) -> Dict[str, Any]:
    skip = {s.lower() for s in (skip_reviewers or [])}
    default_branch = ((repo or {}).get("defaultBranchRef") or {}).get("name") or ""
    base = pr.get("baseRefName") or ""
    head_sha = pr.get("headRefOid") or ""
    mergeable = pr.get("mergeable") or ""
    merge_state = pr.get("mergeStateStatus") or ""
    decision = pr.get("reviewDecision") or ""
    created = parse_time(pr.get("createdAt"))
    pushed = latest_push(pr, created)
    since_push = round((now - pushed).total_seconds() / 60, 1) if pushed else None

    info = {
        "number": pr.get("number"), "url": pr.get("url"), "base": base,
        "default_branch": default_branch, "head": pr.get("headRefName"),
        "head_sha": head_sha, "is_draft": bool(pr.get("isDraft")),
        "mergeable": mergeable, "merge_state": merge_state,
        "review_decision": decision, "minutes_since_push": since_push,
    }
    state = (pr.get("state") or "").upper()
    if state in ("MERGED", "CLOSED"):
        return {"verdict": state, "pr": info, "checks": classify_checks(pr.get("statusCheckRollup")),
                "reviewers": [], "threads": [], "blockers": []}

    checks = classify_checks(pr.get("statusCheckRollup"))
    needs_answer = classify_threads(threads)
    markers = parse_markers(comments)
    reviewers = []
    for name in sorted(set(markers) | skip):
        mk = markers.get(name) or {}
        reviewers.append({
            "name": name, "commit_sha": mk.get("commit_sha"), "status": mk.get("status"),
            "on_head": bool(head_sha) and mk.get("commit_sha") == head_sha
                       and mk.get("status") == "completed",
            "skipped": name in skip,
        })

    red: List[str] = []
    wait: List[str] = []
    human: List[str] = []
    for f in checks["failed"]:
        red.append(f"check failed: {f['name']}")
    if mergeable == "CONFLICTING" or merge_state == "DIRTY":
        red.append(f"merge conflict with {base}")
    if merge_state == "BEHIND":
        red.append(f"branch is behind {base}")
    if info["is_draft"]:
        red.append("PR is a draft")
    if needs_answer:
        n = len(needs_answer)
        red.append(f"{n} review comment{'s' if n != 1 else ''} need{'' if n != 1 else 's'} a reply")

    if checks["pending"]:
        wait.append("checks pending: " + ", ".join(checks["pending"]))
    if mergeable == "UNKNOWN" or merge_state == "UNKNOWN":
        wait.append("GitHub is still working out mergeability")
    for r in reviewers:
        if r["skipped"] or r["on_head"]:
            continue
        if r["status"] and r["status"] != "completed" and r["commit_sha"] == head_sha:
            wait.append(f"{r['name']} review is still running")
        else:
            wait.append(f"{r['name']} has not reviewed the latest commit yet")
    if not markers and created is not None:
        age = (now - created).total_seconds() / 60
        if age < review_grace:
            wait.append(f"waiting up to {review_grace:g} min for bot reviews to start")

    if decision == "REVIEW_REQUIRED":
        human.append("needs an approving review")
    elif decision == "CHANGES_REQUESTED":
        human.append("reviewer requested changes")
    if merge_state == "BLOCKED":
        human.append("merge is blocked by branch rules")
    if default_branch and base != default_branch:
        human.append(f"PR targets {base}, not the default branch {default_branch}")

    if red:
        verdict = "RED"
    elif wait:
        verdict = "WAITING"
    elif human:
        verdict = "NEEDS_HUMAN"
    else:
        verdict = "GREEN"
    return {"verdict": verdict, "pr": info, "checks": checks, "reviewers": reviewers,
            "threads": needs_answer, "blockers": red + wait + human}


# ------------------------------------------------------------------ commands

def get_status(pr_number: Optional[int], repo: Optional[str], review_grace: float,
               skip: Optional[List[str]]) -> Dict[str, Any]:
    try:
        data = fetch(pr_number, repo)
    except NoPrError:
        return {"verdict": "NO_PR"}
    except GhError as e:
        return {"verdict": "ERROR", "error": str(e)}
    now = datetime.now(timezone.utc)
    return classify(data["pr"], data["repo"], data["threads"], data["comments"],
                    now, review_grace, skip)


def _emit(result: Dict[str, Any]) -> int:
    print(json.dumps(result, indent=2))
    return 1 if result.get("verdict") == "ERROR" else 0


def watch(status_fn, interval: float, max_minutes: float, sleep=time.sleep,
          clock=time.monotonic, log=None) -> Dict[str, Any]:
    log = log or (lambda line: print(line, file=sys.stderr, flush=True))
    start = clock()
    while True:
        result = status_fn()
        if result.get("verdict") != "WAITING":
            return result
        log(f"[{time.strftime('%H:%M:%S')}] WAITING: " + "; ".join(result.get("blockers") or []))
        if (clock() - start) + interval > max_minutes * 60:
            return result
        sleep(interval)


def reply(pr: int, comment_id: str, body: str, thread_id: Optional[str],
          repo: Optional[str]) -> Dict[str, Any]:
    if not body.startswith(REPLY_PREFIXES):
        print("error: reply body must start with Fixed:, Declined: or Wrong:", file=sys.stderr)
        raise SystemExit(2)
    nwo = repo or gh(["repo", "view", "--json", "nameWithOwner"])["nameWithOwner"]
    posted = gh(["api", "--method", "POST",
                 f"repos/{nwo}/pulls/{pr}/comments/{comment_id}/replies", "-f", f"body={body}"])
    resolved = False
    if thread_id:
        res = gh(["api", "graphql", "-f", f"query={RESOLVE_MUTATION}", "-f", f"id={thread_id}"])
        mutation = ((res or {}).get("data") or {}).get("resolveReviewThread") or {}
        resolved = bool((mutation.get("thread") or {}).get("isResolved"))
    return {"replied": True, "resolved": resolved, "url": (posted or {}).get("html_url")}


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)

    def common(sp: argparse.ArgumentParser, grace: float = 10) -> None:
        sp.add_argument("--pr", type=int)
        sp.add_argument("--repo")
        sp.add_argument("--review-grace", type=float, default=grace)
        sp.add_argument("--skip-reviewer", action="append", default=[])

    common(sub.add_parser("status"))
    w = sub.add_parser("watch")
    common(w)
    w.add_argument("--interval", type=float, default=60)
    w.add_argument("--max-minutes", type=float, default=9)
    r = sub.add_parser("reply")
    r.add_argument("--pr", type=int, required=True)
    r.add_argument("--comment-id", required=True)
    r.add_argument("--body", required=True)
    r.add_argument("--thread-id")
    r.add_argument("--repo")
    return p


def main(argv: Optional[List[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.cmd == "status":
            return _emit(get_status(args.pr, args.repo, args.review_grace, args.skip_reviewer))
        if args.cmd == "watch":
            result = watch(lambda: get_status(args.pr, args.repo, args.review_grace,
                                              args.skip_reviewer),
                           args.interval, args.max_minutes)
            return _emit(result)
        result = reply(args.pr, args.comment_id, args.body, args.thread_id, args.repo)
        print(json.dumps(result, indent=2))
        return 0
    except GhError as e:
        print(json.dumps({"verdict": "ERROR", "error": str(e)}, indent=2))
        return 1


if __name__ == "__main__":
    sys.exit(main())
