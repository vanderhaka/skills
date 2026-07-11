#!/usr/bin/env python3
"""Validate Codex skill folders in this repository."""

from __future__ import annotations

import re
import sys
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SKILL_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$|^[a-z0-9]$")
SUPPORTED_FRONTMATTER_KEYS = {"name", "description"}
INVENTORY_ROW_RE = re.compile(r"^- `([a-z0-9-]+)` \u2014 ", re.MULTILINE)


def parse_frontmatter(path: Path) -> tuple[dict[str, str], list[str]]:
    text = path.read_text(encoding="utf-8")
    errors: list[str] = []

    if not text.startswith("---\n"):
        return {}, ["missing opening YAML frontmatter fence"]

    try:
        _, raw_frontmatter, _ = text.split("---\n", 2)
    except ValueError:
        return {}, ["missing closing YAML frontmatter fence"]

    data: dict[str, str] = {}
    for line_number, line in enumerate(raw_frontmatter.splitlines(), start=2):
        if not line.strip():
            continue
        if ":" not in line:
            errors.append(f"frontmatter line {line_number} is not key: value")
            continue
        key, value = line.split(":", 1)
        key = key.strip()
        raw_value = value.strip()
        if ":" in raw_value and not (
            (raw_value.startswith('"') and raw_value.endswith('"'))
            or (raw_value.startswith("'") and raw_value.endswith("'"))
        ):
            errors.append(f"frontmatter line {line_number} contains an unquoted colon")
        data[key] = raw_value.strip('"').strip("'")

    extra_keys = sorted(set(data) - SUPPORTED_FRONTMATTER_KEYS)
    if extra_keys:
        errors.append(f"frontmatter has unsupported keys: {', '.join(extra_keys)}")

    return data, errors


def validate_skill(path: Path) -> list[str]:
    errors: list[str] = []
    data, frontmatter_errors = parse_frontmatter(path)
    errors.extend(frontmatter_errors)

    folder_name = path.parent.name
    skill_name = data.get("name", "")
    description = data.get("description", "")
    text = path.read_text(encoding="utf-8")
    agent_manifest = path.parent / "agents" / "openai.yaml"
    implicit_invocation = True

    if agent_manifest.is_file():
        manifest_text = agent_manifest.read_text(encoding="utf-8")
        policy = re.search(
            r"(?ms)^policy:\s*\n(?P<body>(?:^[ \t]+.*(?:\n|$))*)",
            manifest_text,
        )
        if policy:
            setting = re.search(
                r"(?m)^[ \t]+allow_implicit_invocation:\s*(true|false)\s*$",
                policy.group("body"),
            )
            if setting:
                implicit_invocation = setting.group(1) == "true"
            elif "allow_implicit_invocation" in policy.group("body"):
                errors.append("policy.allow_implicit_invocation must be true or false")

    if not skill_name:
        errors.append("frontmatter is missing name")
    elif skill_name != folder_name:
        errors.append(f"name {skill_name!r} does not match folder {folder_name!r}")
    elif not SKILL_NAME_RE.fullmatch(skill_name):
        errors.append("name must use lowercase letters, digits, and hyphens")

    if not description:
        errors.append("frontmatter is missing description")
    elif implicit_invocation and len(description) < 60:
        errors.append("model-invoked description is too short to trigger reliably")

    if "[TODO" in text or "TODO:" in text:
        errors.append("contains TODO placeholder text")

    return errors


def validate_inventory() -> list[str]:
    """Keep every human-facing inventory aligned with published folders."""
    errors: list[str] = []
    published = {
        path.parent.name
        for path in (ROOT / "skills" / ".curated").glob("*/SKILL.md")
    }
    inventories = {
        "README.md": ROOT / "README.md",
        "ask-james/SKILL.md": ROOT / "skills" / ".curated" / "ask-james" / "SKILL.md",
    }
    for label, path in inventories.items():
        listed = Counter(INVENTORY_ROW_RE.findall(path.read_text(encoding="utf-8")))
        listed.pop("skill-name", None)  # example row in ask-james output shape
        listed_names = set(listed)
        missing = sorted(published - listed_names)
        extra = sorted(listed_names - published)
        duplicates = sorted(name for name, count in listed.items() if count != 1)
        if missing:
            errors.append(f"{label} is missing published skills: {', '.join(missing)}")
        if extra:
            errors.append(f"{label} lists unpublished skills: {', '.join(extra)}")
        if duplicates:
            errors.append(f"{label} must list each published skill exactly once: {', '.join(duplicates)}")
    return errors


def main() -> int:
    skill_files = sorted((ROOT / "skills").glob("**/SKILL.md"))
    if not skill_files:
        print("No SKILL.md files found under skills/", file=sys.stderr)
        return 1

    failed = False
    for skill_file in skill_files:
        errors = validate_skill(skill_file)
        rel = skill_file.relative_to(ROOT)
        if errors:
            failed = True
            print(f"FAIL {rel}")
            for error in errors:
                print(f"  - {error}")
        else:
            print(f"OK   {rel}")

    inventory_errors = validate_inventory()
    if inventory_errors:
        failed = True
        print("FAIL publication inventory")
        for error in inventory_errors:
            print(f"  - {error}")
    else:
        print("OK   publication inventory")

    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
