from __future__ import annotations

import copy
import importlib.util
import json
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "babysit.py"
SPEC = importlib.util.spec_from_file_location("babysit", SCRIPT)
assert SPEC and SPEC.loader
B = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(B)

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)
SHA = "c79c872e" + "0" * 32
OLD = "a" * 40


def iso(minutes_ago: float) -> str:
    return (NOW - timedelta(minutes=minutes_ago)).strftime("%Y-%m-%dT%H:%M:%SZ")


def check(name, status="COMPLETED", conclusion="SUCCESS", started=1, url=None, wf="Tests"):
    return {"__typename": "CheckRun", "name": name, "status": status, "conclusion": conclusion,
            "detailsUrl": url, "startedAt": iso(started), "workflowName": wf}


def make_pr(**over):
    pr = {
        "number": 12, "url": "https://github.com/o/r/pull/12", "state": "OPEN", "isDraft": False,
        "baseRefName": "main", "headRefName": "feat", "headRefOid": SHA,
        "mergeable": "MERGEABLE", "mergeStateStatus": "CLEAN", "reviewDecision": "",
        "statusCheckRollup": [check("tests")], "createdAt": iso(120),
        "commits": [{"committedDate": iso(3)}], "author": {"login": "me"},
    }
    pr.update(over)
    return pr


REPO = {"nameWithOwner": "o/r", "defaultBranchRef": {"name": "main"}}


def codex(sha=SHA, status="completed", stamp=5):
    state = {"code_review": {"commit_sha": sha, "status": status},
             "security_review": {"commit_sha": None, "status": None}}
    return {"user": {"login": "chatgpt-codex-connector[bot]"}, "updated_at": iso(stamp),
            "body": "<!-- codex-pull-request-review-summary -->\n"
                    f"<!-- codex-review-state:v1 {json.dumps(state)} -->"}


def claude(sha=SHA, stamp=5):
    return {"user": {"login": "github-actions[bot]"}, "updated_at": iso(stamp),
            "body": "### Claude review\nNo serious issues found.\n"
                    f'<!-- claude-review-state:v1 {{"commit_sha": "{sha}", "findings": 0}} -->'}


def thread(n_comments=1, resolved=False, tid="PRRT_1", cid=99):
    nodes = [{"databaseId": cid + i, "author": {"login": "bot"}, "body": "x" * 700,
              "path": "a.py", "line": 10, "url": "u", "createdAt": iso(4)}
             for i in range(n_comments)]
    return {"id": tid, "isResolved": resolved, "isOutdated": False, "comments": {"nodes": nodes}}


def run(pr=None, threads=None, comments=None, grace=10, skip=None, behind_ok=False):
    return B.classify(pr or make_pr(), REPO, threads or [], comments if comments is not None
                      else [codex(), claude()], NOW, grace, skip, behind_ok=behind_ok)


class ClassifyTests(unittest.TestCase):
    def test_green(self):
        r = run()
        self.assertEqual(r["verdict"], "GREEN")
        self.assertEqual(r["blockers"], [])
        self.assertEqual(r["checks"]["passed"], ["tests"])
        self.assertEqual(r["pr"]["minutes_since_push"], 1.0)
        self.assertTrue(all(x["on_head"] for x in r["reviewers"]))

    def test_minutes_since_push_ignores_old_commit_dates(self):
        # Commit made 5 hours ago, PR opened 2 hours ago, CI started 2 minutes ago.
        pr = make_pr(commits=[{"committedDate": iso(300)}], statusCheckRollup=[check("tests", started=2)])
        self.assertEqual(run(pr=pr)["pr"]["minutes_since_push"], 2.0)
        # No checks at all: fall back to the later of commit date and PR creation.
        pr = make_pr(commits=[{"committedDate": iso(300)}], createdAt=iso(5), statusCheckRollup=[])
        self.assertEqual(run(pr=pr, comments=[codex()])["pr"]["minutes_since_push"], 5.0)

    def test_failed_check_parses_ids(self):
        url = "https://github.com/o/r/actions/runs/46995300219/job/143872934094"
        r = run(make_pr(statusCheckRollup=[check("tests", conclusion="FAILURE", url=url)]))
        self.assertEqual(r["verdict"], "RED")
        f = r["checks"]["failed"][0]
        self.assertEqual((f["run_id"], f["job_id"]), (46995300219, 143872934094))
        self.assertIn("check failed: tests", r["blockers"])

    def test_failed_check_without_run_url(self):
        r = run(make_pr(statusCheckRollup=[check("v", conclusion="TIMED_OUT", url="https://vercel.com/x")]))
        self.assertIsNone(r["checks"]["failed"][0]["run_id"])

    def test_status_context_failure_and_pending(self):
        ctx = {"__typename": "StatusContext", "context": "Vercel", "state": "FAILURE",
               "targetUrl": "https://vercel.com/x", "startedAt": iso(1)}
        r = run(make_pr(statusCheckRollup=[ctx]))
        self.assertEqual(r["verdict"], "RED")
        self.assertEqual(r["checks"]["failed"][0]["name"], "Vercel")
        ctx2 = dict(ctx, state="PENDING")
        self.assertEqual(run(make_pr(statusCheckRollup=[ctx2]))["verdict"], "WAITING")
        self.assertEqual(run(make_pr(statusCheckRollup=[dict(ctx, state="SUCCESS")]))["verdict"], "GREEN")

    def test_pending_check_waits(self):
        r = run(make_pr(statusCheckRollup=[check("tests", status="IN_PROGRESS", conclusion=None)]))
        self.assertEqual(r["verdict"], "WAITING")
        self.assertEqual(r["checks"]["pending"], ["tests"])

    def test_neutral_and_skipped_pass(self):
        r = run(make_pr(statusCheckRollup=[check("a", conclusion="NEUTRAL"),
                                           check("b", conclusion="SKIPPED")]))
        self.assertEqual(r["verdict"], "GREEN")

    def test_dedupe_keeps_latest_rerun(self):
        roll = [check("tests", conclusion="FAILURE", started=30), check("tests", started=2)]
        r = run(make_pr(statusCheckRollup=roll))
        self.assertEqual(r["checks"]["passed"], ["tests"])
        self.assertEqual(r["checks"]["failed"], [])
        self.assertEqual(run(make_pr(statusCheckRollup=roll[::-1]))["verdict"], "GREEN")

    def test_conflict_is_red(self):
        for over in ({"mergeable": "CONFLICTING"}, {"mergeStateStatus": "DIRTY"}):
            r = run(make_pr(**over))
            self.assertEqual(r["verdict"], "RED")
            self.assertIn("merge conflict with main", r["blockers"])

    def test_behind_is_red(self):
        r = run(make_pr(mergeStateStatus="BEHIND"))
        self.assertEqual(r["verdict"], "RED")
        self.assertIn("branch is behind main", r["blockers"])

    def test_draft_is_red(self):
        r = run(make_pr(isDraft=True))
        self.assertEqual(r["verdict"], "RED")
        self.assertIn("PR is a draft", r["blockers"])

    def test_unanswered_thread_red_answered_ignored(self):
        r = run(threads=[thread(1, tid="T1", cid=5), thread(2, tid="T2"), thread(1, resolved=True, tid="T3")])
        self.assertEqual(r["verdict"], "RED")
        self.assertEqual([t["thread_id"] for t in r["threads"]], ["T1"])
        self.assertEqual(r["threads"][0]["comment_id"], 5)
        self.assertEqual(len(r["threads"][0]["body"]), 600)
        self.assertIn("1 review comment needs a reply", r["blockers"])
        self.assertEqual(run(threads=[thread(2), thread(1, resolved=True)])["verdict"], "GREEN")

    def test_codex_old_sha_waits(self):
        r = run(comments=[codex(sha=OLD), claude()])
        self.assertEqual(r["verdict"], "WAITING")
        self.assertIn("codex has not reviewed the latest commit yet", r["blockers"])

    def test_codex_not_completed_waits(self):
        r = run(comments=[codex(status="in_progress"), claude()])
        self.assertEqual(r["verdict"], "WAITING")

    def test_claude_flat_marker_ok(self):
        r = run(comments=[claude()])
        self.assertEqual(r["verdict"], "GREEN")
        self.assertEqual(r["reviewers"][0]["status"], "completed")

    def test_skip_reviewer_stops_wait(self):
        comments = [codex(sha=OLD), claude()]
        self.assertEqual(run(comments=comments)["verdict"], "WAITING")
        r = run(comments=comments, skip=["codex"])
        self.assertEqual(r["verdict"], "GREEN")
        self.assertTrue([x for x in r["reviewers"] if x["name"] == "codex"][0]["skipped"])

    def test_latest_marker_wins(self):
        # stamp is minutes ago, so a smaller stamp is the newer comment
        r = run(comments=[codex(sha=OLD, stamp=2), codex(sha=SHA, stamp=20), claude()])
        self.assertEqual(r["verdict"], "WAITING")
        r = run(comments=[codex(sha=OLD, stamp=20), codex(sha=SHA, stamp=2), claude()])
        self.assertEqual(r["verdict"], "GREEN")

    def test_grace_period(self):
        self.assertEqual(run(make_pr(createdAt=iso(2)), comments=[])["verdict"], "WAITING")
        r = run(make_pr(createdAt=iso(2)), comments=[])
        self.assertIn("waiting up to 10 min for bot reviews to start", r["blockers"])
        self.assertEqual(run(make_pr(createdAt=iso(30)), comments=[])["verdict"], "GREEN")

    def test_review_required_needs_human(self):
        for d, text in (("REVIEW_REQUIRED", "needs an approving review"),
                        ("CHANGES_REQUESTED", "reviewer requested changes")):
            r = run(make_pr(reviewDecision=d))
            self.assertEqual(r["verdict"], "NEEDS_HUMAN")
            self.assertIn(text, r["blockers"])

    def test_base_not_default_needs_human(self):
        r = run(make_pr(baseRefName="dev"))
        self.assertEqual(r["verdict"], "NEEDS_HUMAN")
        self.assertIn("PR targets dev, not the default branch main", r["blockers"])

    def test_merged_and_closed(self):
        self.assertEqual(run(make_pr(state="MERGED"))["verdict"], "MERGED")
        self.assertEqual(run(make_pr(state="CLOSED"))["verdict"], "CLOSED")

    def test_blockers_include_lower_tiers(self):
        r = run(make_pr(reviewDecision="REVIEW_REQUIRED", isDraft=True))
        self.assertEqual(r["verdict"], "RED")
        self.assertIn("needs an approving review", r["blockers"])

    def test_unknown_mergeable_waits(self):
        self.assertEqual(run(make_pr(mergeable="UNKNOWN"))["verdict"], "WAITING")

    def test_has_hooks_and_unstable_green(self):
        for s in ("HAS_HOOKS", "UNSTABLE"):
            self.assertEqual(run(make_pr(mergeStateStatus=s))["verdict"], "GREEN")

    def test_does_not_mutate_inputs(self):
        pr = make_pr()
        before = copy.deepcopy(pr)
        run(pr)
        self.assertEqual(pr, before)


class BehindOkTests(unittest.TestCase):
    def test_behind_only(self):
        pr = make_pr(mergeStateStatus="BEHIND")
        r = run(pr, behind_ok=True)
        self.assertEqual(r["verdict"], "BEHIND")
        self.assertIn("branch is behind main", r["blockers"])
        self.assertEqual(run(pr)["verdict"], "RED")

    def test_behind_with_other_faults(self):
        failed = make_pr(mergeStateStatus="BEHIND",
                         statusCheckRollup=[check("tests", conclusion="FAILURE")])
        r = run(failed, behind_ok=True)
        self.assertEqual(r["verdict"], "RED")
        self.assertIn("branch is behind main", r["blockers"])
        pending = make_pr(mergeStateStatus="BEHIND",
                          statusCheckRollup=[check("tests", status="IN_PROGRESS", conclusion=None)])
        self.assertEqual(run(pending, behind_ok=True)["verdict"], "WAITING")

    def test_behind_ranks_below_needs_human(self):
        pr = make_pr(mergeStateStatus="BEHIND", reviewDecision="REVIEW_REQUIRED")
        self.assertEqual(run(pr, behind_ok=True)["verdict"], "NEEDS_HUMAN")

    def test_title_and_size(self):
        r = run(make_pr(title="Fix it", additions=30, deletions=12))
        self.assertEqual((r["pr"]["title"], r["pr"]["size"]), ("Fix it", 42))
        self.assertEqual(run()["pr"]["size"], 0)
        self.assertNotIn("files", r["pr"])


class PlanBatchTests(unittest.TestCase):
    def test_merged_prs_do_not_count_as_overlaps(self):
        entries = [
            {"number": 1, "verdict": "MERGED", "size": 5, "files": ["a.py"]},
            {"number": 2, "verdict": "BEHIND", "size": 50, "files": ["a.py"]},
            {"number": 3, "verdict": "BEHIND", "size": 10, "files": ["b.py", "c.py"]},
            {"number": 4, "verdict": "BEHIND", "size": 20, "files": ["c.py"]},
        ]
        ordered, nxt = B.plan_batch(entries)
        by_number = {e["number"]: e["overlaps"] for e in ordered}
        self.assertEqual(by_number[2], [])
        self.assertEqual(by_number[3], [4])
        self.assertEqual(nxt, {"number": 2, "action": "catch_up"})

    def e(self, number, verdict="GREEN", size=10, files=()):
        return {"number": number, "verdict": verdict, "size": size, "files": list(files)}

    def test_overlaps_and_order(self):
        entries = [self.e(1, size=5, files=["a", "b"]), self.e(2, size=50, files=["c"]),
                   self.e(3, size=1, files=["b"]), self.e(4, size=20, files=["z"]),
                   self.e(5, size=20, files=["y"])]
        ordered, nxt = B.plan_batch(entries)
        self.assertEqual([e["number"] for e in ordered], [4, 5, 2, 3, 1])
        by = {e["number"]: e["overlaps"] for e in ordered}
        self.assertEqual(by, {1: [3], 2: [], 3: [1], 4: [], 5: []})
        self.assertEqual(nxt, {"number": 4, "action": "merge"})

    def test_next_prefers_green_over_behind(self):
        entries = [self.e(1, "BEHIND", size=1), self.e(2, "GREEN", size=9), self.e(3, "RED")]
        self.assertEqual(B.plan_batch(entries)[1], {"number": 2, "action": "merge"})

    def test_next_falls_back_to_behind_then_none(self):
        entries = [self.e(1, "WAITING", size=1), self.e(2, "BEHIND", size=9),
                   self.e(3, "BEHIND", size=4)]
        self.assertEqual(B.plan_batch(entries)[1], {"number": 3, "action": "catch_up"})
        rest = [self.e(1, "RED"), self.e(2, "WAITING"), self.e(3, "NEEDS_HUMAN"), self.e(4, "ERROR")]
        self.assertIsNone(B.plan_batch(rest)[1])
        self.assertEqual(B.plan_batch([]), ([], None))


class BatchCommandTests(unittest.TestCase):
    def fixtures(self):
        def pr(n, files, **over):
            return {"pr": make_pr(number=n, headRefName=f"b{n}", title=f"T{n}", additions=n, deletions=1,
                                  files=[{"path": f} for f in files], **over),
                    "threads": [], "comments": [codex(), claude()]}
        return {11: pr(11, ["a", "b"]), 12: pr(12, ["b"], mergeStateStatus="BEHIND"),
                13: None}

    def run_batch(self, prs):
        data = self.fixtures()

        def fake_pr(n, repo, info):
            if data[n] is None:
                raise B.GhError("boom")
            return data[n]

        with mock.patch.object(B, "fetch_repo", return_value=REPO), \
                mock.patch.object(B, "fetch_pr", side_effect=fake_pr):
            return B.get_batch(prs, "@me", "o/r", 10, [])

    def test_batch(self):
        out = self.run_batch([13, 12, 11])
        self.assertEqual(list(out), ["verdict", "repo", "default_branch", "next", "prs"])
        self.assertEqual((out["verdict"], out["repo"], out["default_branch"]), ("BATCH", "o/r", "main"))
        by = {p["number"]: p for p in out["prs"]}
        self.assertEqual(by[13]["verdict"], "ERROR")
        self.assertEqual(by[13]["error"], "boom")
        self.assertEqual(by[11]["verdict"], "GREEN")
        self.assertEqual(by[12]["verdict"], "BEHIND")
        self.assertEqual((by[11]["files"], by[11]["size"], by[11]["overlaps"]), (2, 12, [12]))
        self.assertEqual(by[12]["overlaps"], [11])
        self.assertEqual(set(by[11]), {"number", "title", "head", "head_sha", "base", "verdict",
                                        "blockers", "size", "files", "overlaps", "failed_checks",
                                        "threads"})
        self.assertEqual([p["number"] for p in out["prs"]], [13, 11, 12])
        self.assertEqual(out["next"], {"number": 11, "action": "merge"})

    def test_empty_and_listing(self):
        calls = []

        def fake_gh(args, expect_json=True):
            calls.append(args)
            return []

        with mock.patch.object(B, "fetch_repo", return_value=REPO), mock.patch.object(B, "gh", fake_gh):
            out = B.get_batch([], "@me", "o/r", 10, [])
        self.assertEqual((out["prs"], out["next"]), ([], None))
        self.assertEqual(calls[0], ["pr", "list", "-R", "o/r", "--author", "@me", "--state",
                                    "open", "--limit", "100", "--json", "number"])

    def test_repo_failure_is_error(self):
        with mock.patch.object(B, "fetch_repo", side_effect=B.GhError("nope")):
            self.assertEqual(B.get_batch([1], "@me", None, 10, []), {"verdict": "ERROR", "error": "nope"})


class WatchTests(unittest.TestCase):
    def make(self, results):
        calls = {"n": 0, "slept": []}
        clock = {"t": 0.0}

        def status():
            r = results[min(calls["n"], len(results) - 1)]
            calls["n"] += 1
            return r

        def sleep(s):
            calls["slept"].append(s)
            clock["t"] += s

        return status, sleep, (lambda: clock["t"]), calls

    def test_returns_first_non_waiting(self):
        w = {"verdict": "WAITING", "blockers": ["tests pending"]}
        status, sleep, clock, calls = self.make([w, w, {"verdict": "GREEN"}])
        logs = []
        r = B.watch(status, 60, 9, sleep=sleep, clock=clock, log=logs.append)
        self.assertEqual(r["verdict"], "GREEN")
        self.assertEqual(calls["slept"], [60, 60])
        self.assertEqual(len(logs), 2)
        self.assertIn("WAITING: tests pending", logs[0])

    def test_times_out_with_waiting(self):
        w = {"verdict": "WAITING", "blockers": ["x"]}
        status, sleep, clock, calls = self.make([w])
        r = B.watch(status, 60, 3, sleep=sleep, clock=clock, log=lambda s: None)
        self.assertEqual(r["verdict"], "WAITING")
        self.assertEqual(sum(calls["slept"]), 180)
        self.assertEqual(calls["n"], 4)


class ReplyTests(unittest.TestCase):
    def test_rejects_bad_prefix_without_gh(self):
        with mock.patch.object(B.subprocess, "run") as run_mock:
            with self.assertRaises(SystemExit) as cm:
                B.reply(5, "10", "Thanks, done", None, "o/r")
            self.assertEqual(cm.exception.code, 2)
            run_mock.assert_not_called()

    def test_builds_gh_argv(self):
        calls = []

        def fake(args, text, capture_output):
            calls.append(args)
            out = {"html_url": "https://x/c"} if "graphql" not in args else \
                {"data": {"resolveReviewThread": {"thread": {"isResolved": True}}}}
            return mock.Mock(returncode=0, stdout=json.dumps(out), stderr="")

        with mock.patch.object(B.subprocess, "run", side_effect=fake):
            r = B.reply(5, "10", "Fixed: yes", "PRRT_9", "o/r")
        self.assertEqual(r, {"replied": True, "resolved": True, "url": "https://x/c"})
        self.assertEqual(calls[0], ["gh", "api", "--method", "POST",
                                    "repos/o/r/pulls/5/comments/10/replies", "-f", "body=Fixed: yes"])
        self.assertEqual(calls[1][:3], ["gh", "api", "graphql"])
        self.assertIn("id=PRRT_9", calls[1])
        self.assertTrue(any("resolveReviewThread(input:{threadId:$id})" in a for a in calls[1]))


class FetchTests(unittest.TestCase):
    def test_no_pr_and_error(self):
        def fake_run(msg):
            return lambda *a, **k: mock.Mock(returncode=1, stdout="", stderr=msg)

        with mock.patch.object(B.subprocess, "run", fake_run("no pull requests found for branch x")):
            self.assertEqual(B.get_status(None, None, 10, []), {"verdict": "NO_PR"})
        with mock.patch.object(B.subprocess, "run", fake_run("gh auth login required")):
            r = B.get_status(None, None, 10, [])
            self.assertEqual(r["verdict"], "ERROR")
            self.assertIn("auth", r["error"])

    def test_parse_paginated(self):
        self.assertEqual(B.parse_paginated('[{"a":1}]\n[{"a":2}]'), [{"a": 1}, {"a": 2}])
        self.assertEqual(B.parse_paginated(""), [])


if __name__ == "__main__":
    unittest.main()
