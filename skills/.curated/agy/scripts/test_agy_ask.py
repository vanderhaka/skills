"""Model routing tests for agy-ask.sh, run against a fake agy on PATH."""

import json
import os
import stat
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).with_name("agy-ask.sh")

ALL_MODELS = [
    "gemini-4-neon-high",
    "gemini-4-neon-medium",
    "gemini-4-neon-low",
    "gemini-4-hydrogen-high",
]

FAKE_AGY = r"""#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
state = Path(os.environ["FAKE_STATE"])
if sys.argv[1:2] == ["models"]:
    for m in os.environ["FAKE_MODELS"].split():
        print(m + "\t" + m)
    sys.exit(0)
model = sys.argv[sys.argv.index("--model") + 1]
(state / "args").write_text("\n".join(sys.argv[1:]))
with open(state / "calls", "a") as f:
    f.write(model + "\n")
transient = state / "transient"
if transient.exists() and int(transient.read_text()) > 0:
    transient.write_text(str(int(transient.read_text()) - 1))
    print("backend returned an empty conversation id", file=sys.stderr)
    sys.exit(1)
if model in os.environ.get("FAKE_FAIL", "").split():
    print(json.dumps({"status": "ERROR", "error": os.environ.get("FAKE_ERROR", "model crashed")}))
    sys.exit(0)
print(json.dumps({"status": "SUCCESS", "conversation_id": "c1", "response": "answer from " + model}))
"""


def run(tmp_path, prompt, *args, models=ALL_MODELS, fail=(), error=None, transient=0):
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir(exist_ok=True)
    fake = bin_dir / "agy"
    fake.write_text(FAKE_AGY)
    fake.chmod(fake.stat().st_mode | stat.S_IEXEC)
    (tmp_path / "transient").write_text(str(transient))
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text(prompt)
    env = dict(
        os.environ,
        PATH=f"{bin_dir}:{os.environ['PATH']}",
        FAKE_STATE=str(tmp_path),
        FAKE_MODELS=" ".join(models),
        FAKE_FAIL=" ".join(fail),
        AGY_MODELS_CACHE=str(tmp_path / "cache" / "models.txt"),
        AGY_RETRY_SLEEP="0",
    )
    if error:
        env["FAKE_ERROR"] = error
    result = subprocess.run(
        ["bash", str(SCRIPT), "--dir", str(tmp_path), *args, str(prompt_file)],
        capture_output=True, text=True, env=env, timeout=60,
    )
    calls_file = tmp_path / "calls"
    calls = calls_file.read_text().split() if calls_file.exists() else []
    return result, calls


def test_plain_question_uses_neon_low(tmp_path):
    result, calls = run(tmp_path, "Why does this login test fail?")
    assert result.returncode == 0
    assert calls == ["gemini-4-neon-low"]
    assert result.stdout.strip() == "answer from gemini-4-neon-low"


def test_performance_prompt_uses_neon_high(tmp_path):
    result, calls = run(tmp_path, "Make range parsing faster without changing output.")
    assert calls == ["gemini-4-neon-high"]
    assert '"faster"' in result.stderr


def test_security_and_refactor_prompts_use_neon_high(tmp_path):
    for prompt in ["Check this handler for SQL injection.", "Refactor the parser into one module."]:
        result, _ = run(tmp_path, prompt, "--dry-run")
        assert "model: gemini-4-neon-high" in result.stderr


def test_word_inside_another_word_does_not_count(tmp_path):
    result, _ = run(tmp_path, "Explain the perfect-hash table in this file.", "--dry-run")
    assert "model: gemini-4-neon-low" in result.stderr


def test_tier_flag_overrides_keywords(tmp_path):
    _, calls = run(tmp_path, "Make it faster.", "--tier", "quick")
    assert calls == ["gemini-4-neon-low"]
    _, calls = run(tmp_path, "Read this file.", "--tier", "deep")
    assert calls[-1] == "gemini-4-neon-high"


def test_explicit_model_is_used_as_given(tmp_path):
    _, calls = run(tmp_path, "Make it faster.", "--model", "gemini-4-hydrogen-high")
    assert calls == ["gemini-4-hydrogen-high"]


def test_missing_model_falls_back_down_the_list(tmp_path):
    models = ["gemini-4-neon-medium", "gemini-4-neon-low"]
    _, calls = run(tmp_path, "Optimise this loop.", models=models)
    assert calls == ["gemini-4-neon-medium"]


def test_failed_quick_run_retries_on_deep_model(tmp_path):
    result, calls = run(tmp_path, "What does this do?", fail=["gemini-4-neon-low"])
    assert result.returncode == 0
    assert calls == ["gemini-4-neon-low", "gemini-4-neon-high"]
    assert result.stdout.strip() == "answer from gemini-4-neon-high"


def test_auth_failure_stops_without_retry(tmp_path):
    result, calls = run(
        tmp_path, "What does this do?", fail=["gemini-4-neon-low"],
        error="account disabled for violation of terms",
    )
    assert result.returncode == 1
    assert calls == ["gemini-4-neon-low"]


def test_explicit_model_failure_does_not_escalate(tmp_path):
    result, calls = run(
        tmp_path, "What does this do?", "--model", "gemini-4-neon-low", fail=["gemini-4-neon-low"],
    )
    assert result.returncode == 1
    assert calls == ["gemini-4-neon-low"]


def test_empty_conversation_id_is_retried_on_same_model(tmp_path):
    result, calls = run(tmp_path, "What does this do?", transient=2)
    assert result.returncode == 0
    assert calls == ["gemini-4-neon-low"] * 3


def test_model_list_is_cached(tmp_path):
    run(tmp_path, "What does this do?", "--dry-run")
    cached = (tmp_path / "cache" / "models.txt").read_text().split()
    assert cached == ALL_MODELS
    result, _ = run(tmp_path, "Optimise this.", "--dry-run", models=["gemini-4-neon-low"])
    assert "model: gemini-4-neon-high" in result.stderr


def test_read_only_settings_are_passed_without_allow_edits(tmp_path):
    run(tmp_path, "What does this do?")
    args = (tmp_path / "args").read_text()
    assert '"deny":["write_file(*)","command(*)"]' in args
    assert "Read-only task" in args
    run(tmp_path, "What does this do?", "--allow-edits")
    args = (tmp_path / "args").read_text()
    assert "--settings" not in args
    assert "Read-only task" not in args
