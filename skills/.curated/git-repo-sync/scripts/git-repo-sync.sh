#!/usr/bin/env bash

set -u -o pipefail

usage() {
  cat <<'EOF'
Usage: git-repo-sync.sh --machine <identifier> [--root <development-root>]

Synchronize committed work in repositories below a development root through
their origin remotes. Uncommitted work is inspected only to prevent worktree
updates; it is never stashed, reset, committed, or otherwise modified.
EOF
}

machine_id="${GIT_REPO_SYNC_MACHINE_ID:-}"
repos_root="${GIT_REPO_SYNC_ROOT:-}"
config_path="${GIT_REPO_SYNC_CONFIG:-$HOME/.config/codex/git-repo-sync.conf}"
fetch_timeout_seconds="${GIT_REPO_SYNC_FETCH_TIMEOUT_SECONDS:-45}"

config_value() {
  local key="$1"
  [[ -f "$config_path" ]] || return 1
  awk -F= -v expected_key="$key" '
    /^[[:space:]]*#/ || /^[[:space:]]*$/ { next }
    {
      candidate_key = $1
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", candidate_key)
      if (candidate_key != expected_key) {
        next
      }
      value = substr($0, index($0, "=") + 1)
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", value)
      print value
      exit
    }
  ' "$config_path"
}

if [[ -z "$machine_id" ]]; then
  machine_id="$(config_value machine_id 2>/dev/null || true)"
fi
if [[ -z "$repos_root" ]]; then
  repos_root="$(config_value repos_root 2>/dev/null || true)"
fi

while (($# > 0)); do
  case "$1" in
    --machine)
      [[ $# -ge 2 ]] || { usage >&2; exit 2; }
      machine_id="$2"
      shift 2
      ;;
    --root)
      [[ $# -ge 2 ]] || { usage >&2; exit 2; }
      repos_root="$2"
      shift 2
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      usage >&2
      exit 2
      ;;
  esac
done

if [[ -z "$repos_root" ]]; then
  repos_root="$HOME/Desktop/Development"
elif [[ "$repos_root" != /* ]]; then
  repos_root="$HOME/$repos_root"
fi

[[ -n "$machine_id" ]] || { echo "git-repo-sync: --machine is required" >&2; exit 2; }
[[ -d "$repos_root" ]] || { echo "git-repo-sync: root does not exist: $repos_root" >&2; exit 2; }
[[ "$fetch_timeout_seconds" =~ ^[1-9][0-9]*$ ]] || {
  echo "git-repo-sync: GIT_REPO_SYNC_FETCH_TIMEOUT_SECONDS must be a positive integer" >&2
  exit 2
}
command -v perl >/dev/null 2>&1 || {
  echo "git-repo-sync: perl is required to bound remote fetches" >&2
  exit 2
}

cache_root="${XDG_CACHE_HOME:-$HOME/.cache}/git-repo-sync"
mkdir -p "$cache_root"
lock_dir="$cache_root/${machine_id}.lock"

if ! mkdir "$lock_dir" 2>/dev/null; then
  lock_pid=""
  if [[ -f "$lock_dir/pid" ]]; then
    lock_pid="$(<"$lock_dir/pid")"
  fi
  if [[ "$lock_pid" =~ ^[0-9]+$ ]] && kill -0 "$lock_pid" 2>/dev/null; then
    echo "Git repo sync [$machine_id]: BLOCKED active local lock: $lock_dir" >&2
    exit 3
  fi
  rm -f "$lock_dir/pid"
  if ! rmdir "$lock_dir" 2>/dev/null || ! mkdir "$lock_dir" 2>/dev/null; then
    echo "Git repo sync [$machine_id]: BLOCKED unusable local lock: $lock_dir" >&2
    exit 3
  fi
fi
printf '%s\n' "$$" > "$lock_dir/pid"

cleanup() {
  rm -f "$lock_dir"/fetch-timeout.*
  rm -f "$lock_dir/pid"
  rmdir "$lock_dir" 2>/dev/null || true
}
trap cleanup EXIT HUP INT TERM

relative_repo() {
  local repo_path="$1"
  if [[ "$repo_path" == "$repos_root" ]]; then
    printf '.'
  else
    printf '%s' "${repo_path#"$repos_root"/}"
  fi
}

dirty_count() {
  local repo_path="$1"
  local porcelain
  porcelain="$(git -C "$repo_path" status --porcelain=v1 --untracked-files=all)" || return 1
  if [[ -z "$porcelain" ]]; then
    printf '0'
  else
    printf '%s\n' "$porcelain" | awk 'NF { count += 1 } END { print count + 0 }'
  fi
}

results=0
warnings=0
failures=0

report() {
  local repo_path="$1"
  local branch="$2"
  local state="$3"
  local detail="$4"
  printf 'Git repo sync [%s] | %s | %s | %s | %s\n' \
    "$machine_id" "$(relative_repo "$repo_path")" "$branch" "$state" "$detail"
  results=$((results + 1))
}

fetch_state="FETCH_FAILED"

fetch_origin() {
  local repo_path="$1"
  local fetch_pid watchdog_pid timeout_marker fetch_status

  timeout_marker="$(mktemp "$lock_dir/fetch-timeout.XXXXXX")"
  rm -f "$timeout_marker"
  GIT_TERMINAL_PROMPT=0 git -C "$repo_path" fetch --prune origin >/dev/null 2>&1 &
  fetch_pid=$!
  perl -e '
    my ($delay, $pid, $marker) = @ARGV;
    sleep $delay;
    if (kill 0, $pid) {
      open my $handle, ">", $marker or exit 1;
      print {$handle} "timed out\\n";
      close $handle;
      kill "TERM", $pid;
    }
  ' "$fetch_timeout_seconds" "$fetch_pid" "$timeout_marker" >/dev/null 2>&1 &
  watchdog_pid=$!

  if wait "$fetch_pid"; then
    fetch_status=0
  else
    fetch_status=$?
  fi
  kill -TERM "$watchdog_pid" 2>/dev/null || true
  wait "$watchdog_pid" 2>/dev/null || true

  if [[ -f "$timeout_marker" ]]; then
    fetch_state="FETCH_TIMED_OUT"
  else
    fetch_state="FETCH_FAILED"
  fi
  rm -f "$timeout_marker"
  return "$fetch_status"
}

sync_branch() {
  local repo_path="$1"
  local branch="$2"
  local current_branch="$3"
  local worktree_dirty="$4"
  local local_ref="refs/heads/$branch"
  local remote_ref="refs/remotes/origin/$branch"
  local counts local_ahead remote_ahead

  if ! git -C "$repo_path" show-ref --verify --quiet "$remote_ref"; then
    if [[ "$branch" != "$current_branch" ]]; then
      return
    fi
    if git -C "$repo_path" push origin "$local_ref:$local_ref" >/dev/null 2>&1; then
      report "$repo_path" "$branch" "PUSHED_NEW_BRANCH" "dirty=$worktree_dirty"
    else
      report "$repo_path" "$branch" "PUSH_FAILED" "new remote branch was not created"
      failures=$((failures + 1))
    fi
    return
  fi

  counts="$(git -C "$repo_path" rev-list --left-right --count "$local_ref...$remote_ref")" || {
    report "$repo_path" "$branch" "CHECK_FAILED" "could not compare local and remote history"
    failures=$((failures + 1))
    return
  }
  read -r local_ahead remote_ahead <<< "$counts"

  if ((local_ahead > 0 && remote_ahead > 0)); then
    report "$repo_path" "$branch" "DIVERGED" "ahead=$local_ahead behind=$remote_ahead; no merge or rebase attempted"
    warnings=$((warnings + 1))
    return
  fi

  if ((local_ahead > 0)); then
    if git -C "$repo_path" push origin "$local_ref:$local_ref" >/dev/null 2>&1; then
      report "$repo_path" "$branch" "PUSHED" "ahead=$local_ahead dirty=$worktree_dirty"
    else
      report "$repo_path" "$branch" "PUSH_RACE_OR_FAILURE" "ahead=$local_ahead; fetch and resolve deliberately"
      warnings=$((warnings + 1))
    fi
    return
  fi

  if ((remote_ahead > 0)); then
    if [[ "$branch" != "$current_branch" ]]; then
      report "$repo_path" "$branch" "REMOTE_AHEAD_INACTIVE" "behind=$remote_ahead; local branch left untouched"
      warnings=$((warnings + 1))
    elif ((worktree_dirty > 0)); then
      report "$repo_path" "$branch" "REMOTE_PENDING_DIRTY" "behind=$remote_ahead; worktree untouched"
      warnings=$((warnings + 1))
    elif git -C "$repo_path" merge --ff-only "$remote_ref" >/dev/null 2>&1; then
      report "$repo_path" "$branch" "FAST_FORWARDED" "behind=$remote_ahead"
    else
      report "$repo_path" "$branch" "FAST_FORWARD_FAILED" "behind=$remote_ahead; worktree left unchanged"
      warnings=$((warnings + 1))
    fi
    return
  fi

  report "$repo_path" "$branch" "UP_TO_DATE" "dirty=$worktree_dirty"
}

sync_repo() {
  local repo_path="$1"
  local current_branch worktree_dirty branches branch

  if ! git -C "$repo_path" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    report "$repo_path" "UNKNOWN" "SKIPPED_INVALID_GITDIR" "generated or stale Git metadata was ignored"
    warnings=$((warnings + 1))
    return
  fi

  if ! current_branch="$(git -C "$repo_path" symbolic-ref --quiet --short HEAD)"; then
    report "$repo_path" "DETACHED" "SKIPPED_DETACHED" "attach committed work to a branch before syncing"
    warnings=$((warnings + 1))
    return
  fi

  if ! git -C "$repo_path" remote get-url origin >/dev/null 2>&1; then
    report "$repo_path" "$current_branch" "SKIPPED_NO_ORIGIN" "no shared remote named origin"
    warnings=$((warnings + 1))
    return
  fi

  if ! worktree_dirty="$(dirty_count "$repo_path")"; then
    report "$repo_path" "$current_branch" "STATUS_FAILED" "could not inspect worktree"
    failures=$((failures + 1))
    return
  fi

  if ! fetch_origin "$repo_path"; then
    report "$repo_path" "$current_branch" "$fetch_state" "remote state was not changed locally"
    failures=$((failures + 1))
    return
  fi

  branches="$(git -C "$repo_path" for-each-ref --format='%(refname:short)' refs/heads)" || {
    report "$repo_path" "$current_branch" "BRANCH_LIST_FAILED" "could not inspect local branches"
    failures=$((failures + 1))
    return
  }

  while IFS= read -r branch; do
    [[ -n "$branch" ]] || continue
    sync_branch "$repo_path" "$branch" "$current_branch" "$worktree_dirty"
  done <<< "$branches"
}

repo_count=0
while IFS= read -r -d '' git_path; do
  repo_path="${git_path%/.git}"
  repo_count=$((repo_count + 1))
  sync_repo "$repo_path"
done < <(
  find "$repos_root" \
    \( -type d \( -name node_modules -o -name .build -o -name .next -o -name .cache -o -name .tmp-template -o -name dist -o -name build -o -name .agents -o -name .agent -o -name .claude -o -name .codex -o -name .continue -o -name .cursor -o -name .factory -o -name .windsurf \) -prune \) -o \
    \( -type d -name .git -print0 -prune \) -o \
    \( -type f -name .git -print0 \)
)

if ((repo_count == 0)); then
  echo "Git repo sync [$machine_id]: FAIL no repositories found below $repos_root" >&2
  exit 1
fi

if ((failures > 0)); then
  printf 'Git repo sync [%s]: FAIL repos=%d results=%d warnings=%d failures=%d\n' \
    "$machine_id" "$repo_count" "$results" "$warnings" "$failures" >&2
  exit 1
fi

if ((warnings > 0)); then
  printf 'Git repo sync [%s]: WARN repos=%d results=%d warnings=%d\n' \
    "$machine_id" "$repo_count" "$results" "$warnings"
else
  printf 'Git repo sync [%s]: PASS repos=%d results=%d\n' \
    "$machine_id" "$repo_count" "$results"
fi
