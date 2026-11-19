#!/usr/bin/env python3
"""Add proportionate implementation guidance to likely coding prompts."""

from __future__ import annotations

import json
import re
import sys
from typing import Optional


IMPLEMENTATION_ACTION = re.compile(
    r"\b(add|adjust|build|change|code|configure|connect|create|debug|delete|deploy|edit|enable|"
    r"fix|handle|harden|implement|integrate|make|migrate|protect|refactor|remove|rename|repair|"
    r"review|rotate|secure|set up|setup|ship|support|test|update|upgrade|write)\b",
    re.IGNORECASE,
)
IMPLEMENTATION_TARGET = re.compile(
    r"\b(api|app|backend|branch|bug|build|class|code|component|config|database|"
    r"diff|endpoint|feature|file|form|frontend|function|hook|migration|page|permission|pr|"
    r"repo(?:sitory)?|route|schema|script|skill|test|ui|ux|website|auth)\b|"
    r"\.(?:css|html|js|jsx|json|md|mjs|py|rb|rs|sh|sql|swift|toml|ts|tsx|ya?ml)\b",
    re.IGNORECASE,
)
CODE_SPECIFIC_ACTION = re.compile(
    r"\b(debug|deploy|refactor|migrate|code review|pull request)\b",
    re.IGNORECASE,
)

FULL_SIGNALS = (
    ("security or privacy", re.compile(r"\b(security|privacy|credentials?|passwords?|secrets?|tokens?)\b", re.IGNORECASE)),
    ("authentication or permissions", re.compile(r"\b(auth|authentication|authorization|permissions?|roles?|ownership|rls|login|log[- ]?in|sign[- ]?in|sign[- ]?up|signup)\b", re.IGNORECASE)),
    ("money", re.compile(r"\b(payments?|billing|checkout|refunds?|invoices?|money|stripe)\b", re.IGNORECASE)),
    ("data or migration", re.compile(r"\b(databases?|migrations?|backfills?|live data|data loss|delete records?)\b", re.IGNORECASE)),
    ("external or irreversible action", re.compile(r"\b(production|deploy|release|providers?|webhooks?|destructive|irreversible)\b", re.IGNORECASE)),
    ("broad scope", re.compile(r"\b(end[- ]to[- ]end|across (?:the )?(?:entire )?(?:codebase|repo(?:sitory)?)|whole (?:app|feature|system)|entire (?:app|feature|system)|all (?:routes|pages|components|issues)|every (?:route|page|component|issue)|comprehensive (?:audit|review|refactor)|keep going until (?:done|complete)|multi[- ]slice)\b", re.IGNORECASE)),
)

BOUNDED_SIGNAL = re.compile(
    r"\b(small|tiny|narrow|minimal|quick|simple|one[- ]line|single[- ]file|"
    r"typo|copy|wording|label|rename|spacing|padding|margin|colou?r|readme|docs|documentation)\b|"
    r"\bjust\s+(?:fix|add|change|remove|rename|update)\b|"
    r"\b(?:do not|don't) over[- ]?engineer\b|\bkeep it simple\b",
    re.IGNORECASE,
)
SURFACE_ONLY_INTENT = re.compile(
    r"\b(?:update|change|edit|adjust|fix|rename)\s+(?:the\s+)?(?:ui\s+)?"
    r"(?:copy|label|wording|spacing|padding|margin|colou?r)\b|"
    r"\bfix\s+(?:a\s+)?typo\s+(?:in|on)\s+(?:the\s+)?(?:production\s+)?"
    r"(?:readme(?:\.md)?|docs?|documentation)\b",
    re.IGNORECASE,
)
NON_SURFACE_OPERATION = re.compile(
    r"\b(deploy|release|migrate|migration|backfill|delete|rotate|credential|webhook|database|"
    r"permission|calculation|logic|check|comparison|validation|rule|amount|total)\b",
    re.IGNORECASE,
)

GUIDANCE = {
    "BOUNDED": (
        "Implementation proportionality: BOUNDED. Make the smallest complete change for the named outcome. "
        "Handle failures that are evidenced, common, or costly at the changed boundary, then run the cheapest "
        "focused check that could disprove the result. Do not add speculative abstractions, broad agents, reports, "
        "or adjacent cleanup. Explicit requirements and active repository rules still override."
    ),
    "STANDARD": (
        "Implementation proportionality: STANDARD. Deliver the smallest coherent working change using existing "
        "patterns. Cover the requested path and likely failures at touched boundaries, with focused proof plus "
        "relevant nearby regression checks. Avoid speculative architecture, extra artifacts, broad delegation, and "
        "merely conceivable edge cases. Explicit requirements and active repository rules still override."
    ),
    "FULL": (
        "Implementation proportionality: FULL. Apply the complete relevant safety and proof contract because the "
        "prompt signals high risk or genuinely broad scope. Preserve applicable auth, permission, money, data, "
        "migration, provider, production, and irreversible-action safeguards. Keep work inside accepted scope; this "
        "classifier never lowers explicit requirements or active repository rules."
    ),
}


def classify_prompt(prompt: str) -> Optional[str]:
    """Return a proportionality level, or None for prompts outside implementation work."""

    if not prompt:
        return None

    has_action = bool(IMPLEMENTATION_ACTION.search(prompt))
    action_count = len(IMPLEMENTATION_ACTION.findall(prompt))
    has_full_signal = any(pattern.search(prompt) for _, pattern in FULL_SIGNALS)
    if not (
        CODE_SPECIFIC_ACTION.search(prompt)
        or (has_action and (IMPLEMENTATION_TARGET.search(prompt) or has_full_signal))
    ):
        return None

    if (
        has_full_signal
        and SURFACE_ONLY_INTENT.search(prompt)
        and action_count == 1
        and not NON_SURFACE_OPERATION.search(prompt)
    ):
        return "BOUNDED"
    if has_full_signal:
        return "FULL"
    if BOUNDED_SIGNAL.search(prompt):
        return "BOUNDED"
    return "STANDARD"


def build_output(prompt: str) -> Optional[dict]:
    level = classify_prompt(prompt)
    if level is None:
        return None
    return {
        "hookSpecificOutput": {
            "hookEventName": "UserPromptSubmit",
            "additionalContext": GUIDANCE[level] + "\n\ncan you radically simplify the implementation without losing quality",
        }
    }


def main() -> int:
    try:
        payload = json.load(sys.stdin)
    except (json.JSONDecodeError, OSError, TypeError):
        return 0

    prompt = payload.get("prompt") if isinstance(payload, dict) else None
    if not isinstance(prompt, str):
        return 0

    output = build_output(prompt)
    if output is not None:
        json.dump(output, sys.stdout, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
