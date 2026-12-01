#!/usr/bin/env bash
# Ask Antigravity (agy) one question headlessly and print its answer.
# Usage: agy-ask.sh [--model SLUG|auto] [--tier quick|deep] [--dir DIR] [--continue ID]
#                   [--timeout 10m] [--allow-edits] [--dry-run] PROMPT_FILE
# The prompt is read from a file so long prompts survive quoting.
# Prints the answer to stdout; prints the model, "conversation: <id>" and status to stderr.
set -euo pipefail

model="auto"
tier=""
dir="$PWD"
conv=""
timeout="10m"
allow_edits=0
dry_run=0

while [ $# -gt 1 ]; do
  case "$1" in
    --model) model="$2"; shift 2 ;;
    --tier) tier="$2"; shift 2 ;;
    --dir) dir="$2"; shift 2 ;;
    --continue) conv="$2"; shift 2 ;;
    --timeout) timeout="$2"; shift 2 ;;
    --allow-edits) allow_edits=1; shift ;;
    --dry-run) dry_run=1; shift ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

prompt_file="${1:?prompt file required}"
[ -f "$prompt_file" ] || { echo "no such prompt file: $prompt_file" >&2; exit 2; }
case "$tier" in ""|quick|deep) ;; *) echo "--tier must be quick or deep" >&2; exit 2 ;; esac

# Models to try for each tier, best first; the first one agy still lists is used.
# From 17 real tasks on 1 Dec 2026 (see SKILL.md): Neon Low solved all of them in ~3 min;
# Neon High also solved all, a little cleaner and faster code, but took 3-4x as long.
tier_models() {
  case "$1" in
    quick) echo "gemini-4-neon-low gemini-4-neon-medium gemini-4-hydrogen-high" ;;
    deep) echo "gemini-4-neon-high gemini-4-neon-medium gemini-4-neon-low" ;;
  esac
}

# Prompts about speed, large clean-ups or security get the deep tier.
deep_words='optimi[sz]|performance|(^|[^a-z])perf([^a-z]|$)|faster|speed[ -]?up|slow|benchmark|latency|refactor|clean[ -]?up|restructur|migrat|deprecat|security|vulnerab|exploit|injection|redos|denial of service|audit|thorough|in[ -]depth'

why=""
if [ "$model" = "auto" ]; then
  if [ -z "$tier" ]; then
    hit="$(grep -Eio -m1 "$deep_words" "$prompt_file" | head -1 || true)"
    if [ -n "$hit" ]; then tier="deep"; why="prompt mentions \"$(echo "$hit" | tr -cd '[:alnum:] -' | sed 's/^ *//;s/ *$//')\""
    else tier="quick"; why="no speed, refactor or security words in the prompt"; fi
  else
    why="--tier $tier"
  fi

  cache="${AGY_MODELS_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/agy-models.txt}"
  if [ -z "$(find "$cache" -mtime -1 2>/dev/null)" ]; then
    mkdir -p "$(dirname "$cache")"
    if listed="$(agy models < /dev/null 2>/dev/null | awk '/^[a-z0-9.-]+[[:space:]]/{print $1}')" && [ -n "$listed" ]; then
      printf '%s\n' "$listed" > "$cache"
    fi
  fi
  available="$(cat "$cache" 2>/dev/null || true)"

  pick() {
    local m
    for m in $(tier_models "$1"); do
      if [ -z "$available" ] || printf '%s\n' "$available" | grep -qx "$m"; then echo "$m"; return; fi
    done
    tier_models "$1" | awk '{print $1}'
  }
  model="$(pick "$tier")"
else
  why="--model given"
fi

echo "model: $model ($why)" >&2
[ "$dry_run" -eq 1 ] && exit 0

prompt="$(cat "$prompt_file")"
if [ "$allow_edits" -eq 0 ]; then
  prompt="$prompt

Read-only task: do not create, edit or delete any files, and do not run commands that change anything."
fi

errf="$(mktemp)"
trap 'rm -f "$errf"' EXIT

# Runs agy once on $1. Exit codes: 0 answered, 3 transient server error (retry), 4 auth or
# account problem (stop and tell James), 1 any other failure.
ask() {
  local args=(-p "$prompt" --model "$1" --output-format json --print-timeout "$timeout")
  if [ "$allow_edits" -eq 0 ]; then
    # Enforced by agy itself: deny rules beat every mode. Reads still work.
    args+=(--settings '{"agentMode":"","permissions":{"allow":["read_file(*)"],"deny":["write_file(*)","command(*)"]}}')
  fi
  [ -n "$conv" ] && args+=(--conversation "$conv")
  local out
  # stdin closed: agy can hang or drop output when stdin is an open pipe.
  out="$(cd "$dir" && agy "${args[@]}" < /dev/null 2>"$errf" || true)"
  python3 -c '
import json, re, sys
raw, err = sys.argv[1], open(sys.argv[2]).read()
try:
    d = json.loads(raw)
except Exception:
    d = {"status": "NO_JSON", "error": (raw or err)[:2000]}
text = "%s %s" % (d.get("error") or "", err)
sys.stderr.write("conversation: %s  status: %s  seconds: %s\n" % (d.get("conversation_id"), d.get("status"), d.get("duration_seconds")))
if d.get("denied_actions"):
    sys.stderr.write("denied: %s\n" % d.get("denied_actions"))
if d.get("status") == "SUCCESS":
    print(d.get("response") or "")
    sys.exit(0)
sys.stderr.write("error: %s\n" % (d.get("error") or err[:2000]))
if re.search(r"empty conversation id", text, re.I):
    sys.exit(3)
if re.search(r"auth|sign.?in|log.?in|credential|violation|disabled|forbidden|permission denied", text, re.I):
    sys.exit(4)
sys.exit(1)
' "$out" "$errf"
}

# Retries the known transient "empty conversation id" error up to twice.
ask_with_retry() {
  local try code
  for try in 1 2 3; do
    code=0; ask "$1" || code=$?
    [ "$code" -ne 3 ] && return "$code"
    [ "$try" -lt 3 ] && sleep "${AGY_RETRY_SLEEP:-10}"
  done
  return 3
}

code=0; ask_with_retry "$model" || code=$?
# An auto-picked quick model that fails gets one try on the deep model.
if [ "$code" -ne 0 ] && [ "$code" -ne 4 ] && [ "$why" != "--model given" ] && [ "$tier" = "quick" ] && [ -z "$conv" ]; then
  deep="$(pick deep)"
  echo "model: $deep (retrying after $model failed)" >&2
  code=0; ask_with_retry "$deep" || code=$?
fi
[ "$code" -eq 0 ] || exit 1
