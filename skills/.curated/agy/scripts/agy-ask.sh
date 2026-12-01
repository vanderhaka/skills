#!/usr/bin/env bash
# Ask Antigravity (agy) one question headlessly and print its answer.
# Usage: agy-ask.sh [--model SLUG] [--dir DIR] [--continue ID] [--timeout 10m] [--allow-edits] PROMPT_FILE
# The prompt is read from a file so long prompts survive quoting.
# Prints the answer to stdout; prints "conversation: <id>" to stderr for follow-ups.
set -euo pipefail

model="gemini-4-hydrogen-high"
dir="$PWD"
conv=""
timeout="10m"
allow_edits=0

while [ $# -gt 1 ]; do
  case "$1" in
    --model) model="$2"; shift 2 ;;
    --dir) dir="$2"; shift 2 ;;
    --continue) conv="$2"; shift 2 ;;
    --timeout) timeout="$2"; shift 2 ;;
    --allow-edits) allow_edits=1; shift ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

prompt_file="${1:?prompt file required}"
[ -f "$prompt_file" ] || { echo "no such prompt file: $prompt_file" >&2; exit 2; }
prompt="$(cat "$prompt_file")"
if [ "$allow_edits" -eq 0 ]; then
  prompt="$prompt

Read-only task: do not create, edit or delete any files, and do not run commands that change anything."
fi

args=(-p "$prompt" --model "$model" --output-format json --print-timeout "$timeout")
if [ "$allow_edits" -eq 0 ]; then
  # Enforced by agy itself: deny rules beat every mode. Reads still work.
  args+=(--settings '{"agentMode":"","permissions":{"allow":["read_file(*)"],"deny":["write_file(*)","command(*)"]}}')
fi
[ -n "$conv" ] && args+=(--conversation "$conv")

cd "$dir"
# stdin closed: agy can hang or drop output when stdin is an open pipe.
out="$(agy "${args[@]}" < /dev/null 2>/dev/null || true)"

python3 -c '
import json, sys
raw = sys.argv[1]
try:
    d = json.loads(raw)
except Exception:
    sys.stderr.write("agy returned no JSON. Output was:\n" + raw[:2000] + "\n")
    sys.exit(1)
sys.stderr.write("conversation: %s  status: %s  seconds: %s\n" % (d.get("conversation_id"), d.get("status"), d.get("duration_seconds")))
if d.get("denied_actions"):
    sys.stderr.write("denied: %s\n" % d.get("denied_actions"))
if d.get("status") != "SUCCESS":
    sys.stderr.write("error: %s\n" % d.get("error"))
    sys.exit(1)
print(d.get("response") or "")
' "$out"
