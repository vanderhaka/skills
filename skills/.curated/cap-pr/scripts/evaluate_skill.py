#!/usr/bin/env python3
"""Score the cap-pr package against its machine-readable rubric."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
RUBRIC = ROOT / "references" / "rubric.json"


def run_check(check: dict[str, Any]) -> tuple[bool, str]:
    check_type = check["type"]
    if check_type == "command":
        argv = [sys.executable if value == "{python}" else value for value in check["argv"]]
        result = subprocess.run(argv, cwd=ROOT, text=True, capture_output=True, check=False)
        detail = (result.stdout + result.stderr).strip()
        return result.returncode == 0, detail

    path = ROOT / check["file"]
    text = path.read_text(encoding="utf-8")
    if check_type == "frontmatter":
        lines = text.splitlines()
        if not lines or lines[0] != "---" or "---" not in lines[1:]:
            return False, f"{check['file']}: missing frontmatter delimiters"
        closing = lines[1:].index("---") + 1
        fields: dict[str, str] = {}
        for line in lines[1:closing]:
            key, separator, value = line.partition(":")
            if separator:
                fields[key.strip()] = value.strip()
        required = {"name", "description"}
        passed = (
            required.issubset(fields)
            and fields["name"] == check["name"]
            and bool(fields["description"])
            and "TODO" not in fields["description"]
            and set(fields).issubset({"name", "description"})
        )
        return passed, f"{check['file']}: fields {', '.join(sorted(fields))}"
    if check_type == "markdown_links_exist":
        missing: list[str] = []
        for target in re.findall(r"\[[^\]]+\]\(([^)]+)\)", text):
            if "://" in target or target.startswith("#"):
                continue
            target_path = (path.parent / target.split("#", 1)[0]).resolve()
            if not target_path.exists():
                missing.append(target)
        return not missing, f"{check['file']}: missing {', '.join(missing) if missing else 'none'}"
    if check_type == "regex":
        passed = re.search(check["pattern"], text, flags=re.IGNORECASE | re.DOTALL) is not None
        return passed, f"{check['file']}: /{check['pattern']}/"
    if check_type == "absent_regex":
        passed = re.search(check["pattern"], text, flags=re.IGNORECASE | re.DOTALL) is None
        return passed, f"{check['file']}: absent /{check['pattern']}/"
    if check_type == "min_regex_count":
        count = len(re.findall(check["pattern"], text, flags=re.IGNORECASE))
        return count >= int(check["value"]), f"{check['file']}: {count} matches"
    if check_type == "max_lines":
        count = len(text.splitlines())
        return count <= int(check["value"]), f"{check['file']}: {count} lines"
    raise ValueError(f"unknown check type: {check_type}")


def main() -> int:
    rubric = json.loads(RUBRIC.read_text(encoding="utf-8"))
    score = 0
    critical_failures: list[str] = []
    results: list[tuple[str, int, bool, list[str]]] = []

    for criterion in rubric["criteria"]:
        details: list[str] = []
        passed = True
        for check in criterion["checks"]:
            check_passed, detail = run_check(check)
            details.append(detail)
            passed = passed and check_passed
        if passed:
            score += int(criterion["points"])
        elif criterion["critical"]:
            critical_failures.append(criterion["id"])
        results.append((criterion["id"], int(criterion["points"]), passed, details))

    for criterion_id, points, passed, details in results:
        status = "PASS" if passed else "FAIL"
        print(f"{status:4} {criterion_id} ({points} points)")
        if not passed:
            for detail in details:
                print(f"     {detail}")

    total = sum(int(item["points"]) for item in rubric["criteria"])
    expected_total = int(rubric["total_points"])
    total_valid = total == expected_total
    passed = score >= int(rubric["pass_score"]) and not critical_failures and total_valid
    print(f"\nScore: {score}/{total}")
    print(f"Rubric total: {'PASS' if total_valid else f'FAIL (expected {expected_total})'}")
    print(f"Critical failures: {', '.join(critical_failures) if critical_failures else 'none'}")
    print(f"Result: {'PASS' if passed else 'FAIL'}")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
