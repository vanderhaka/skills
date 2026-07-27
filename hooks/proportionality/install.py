#!/usr/bin/env python3
"""Install the proportionality prompt hook into the user Codex config."""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path
from typing import Any


COMMAND = 'python3 "$HOME/.codex/hooks/vanderhaka/proportionality.py"'
HANDLER_GROUP = {
    "hooks": [
        {
            "type": "command",
            "command": COMMAND,
            "timeout": 3,
        }
    ]
}


def has_handler(groups: list[Any]) -> bool:
    for group in groups:
        if not isinstance(group, dict):
            continue
        handlers = group.get("hooks", [])
        if not isinstance(handlers, list):
            continue
        if any(isinstance(handler, dict) and handler.get("command") == COMMAND for handler in handlers):
            return True
    return False


def merged_config(existing: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    hooks = existing.setdefault("hooks", {})
    if not isinstance(hooks, dict):
        raise ValueError("~/.codex/hooks.json has a non-object 'hooks' value")
    groups = hooks.setdefault("UserPromptSubmit", [])
    if not isinstance(groups, list):
        raise ValueError("~/.codex/hooks.json has a non-list UserPromptSubmit value")
    if has_handler(groups):
        return existing, False
    groups.append(HANDLER_GROUP)
    return existing, True


def install(codex_home: Path) -> tuple[Path, Path, bool]:
    source = Path(__file__).with_name("user_prompt_submit.py")
    destination = codex_home / "hooks" / "vanderhaka" / "proportionality.py"
    config_path = codex_home / "hooks.json"

    if config_path.exists():
        existing = json.loads(config_path.read_text(encoding="utf-8"))
        if not isinstance(existing, dict):
            raise ValueError("~/.codex/hooks.json must contain a JSON object")
    else:
        existing = {"description": "User-level Codex hooks.", "hooks": {}}

    config, changed = merged_config(existing)
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, destination)
    codex_home.mkdir(parents=True, exist_ok=True)

    temporary = config_path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")
    temporary.replace(config_path)
    return destination, config_path, changed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--codex-home",
        type=Path,
        default=Path.home() / ".codex",
        help=argparse.SUPPRESS,
    )
    args = parser.parse_args()
    destination, config_path, changed = install(args.codex_home.expanduser())
    state = "added" if changed else "already configured"
    print(f"Installed {destination}")
    print(f"Hook config {state}: {config_path}")
    print("Next: start a new Codex task and review/trust the hook in Hooks settings or with /hooks.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
