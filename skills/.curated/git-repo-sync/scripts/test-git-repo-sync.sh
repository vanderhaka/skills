#!/usr/bin/env bash

set -euo pipefail

skill_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
sync_script="$skill_root/scripts/git-repo-sync.sh"
test_root="$(mktemp -d)"
trap 'rm -rf "$test_root"' EXIT

remote="$test_root/remote.git"
repos_root="$test_root/Development"
repo="$repos_root/example"
peer="$test_root/peer"
test_home="$test_root/home"

mkdir -p "$repos_root"
git init --bare "$remote" >/dev/null
git clone "$remote" "$repo" >/dev/null
git -C "$repo" config user.name "Git Repo Sync Test"
git -C "$repo" config user.email "git-repo-sync@example.invalid"

printf 'initial\n' > "$repo/README.md"
git -C "$repo" add README.md
git -C "$repo" commit -m "Initial commit" >/dev/null
branch="$(git -C "$repo" branch --show-current)"
printf 'unfinished\n' > "$repo/IN_PROGRESS.txt"
mkdir -p "$repo/.claude/worktrees/stale"
printf 'gitdir: /missing/worktree\n' > "$repo/.claude/worktrees/stale/.git"
mkdir -p "$repo/.build/checkouts/stale"
printf 'gitdir: /missing/build-worktree\n' > "$repo/.build/checkouts/stale/.git"
mkdir -p "$repo/.tmp-template/stale"
printf 'gitdir: /missing/test-worktree\n' > "$repo/.tmp-template/stale/.git"
mkdir -p "$test_home/.config/codex"
mkdir -p "$test_home/.cache/git-repo-sync/test.lock"
cat > "$test_home/.config/codex/git-repo-sync.conf" <<EOF
machine_id=test
repos_root=$repos_root
EOF

first_sync_output="$(HOME="$test_home" bash "$sync_script")"
printf '%s\n' "$first_sync_output" | grep -F 'PUSHED_NEW_BRANCH' >/dev/null
if printf '%s\n' "$first_sync_output" | grep -E '\.(build|claude|tmp-template)/' >/dev/null; then
  echo "git-repo-sync tests: FAIL generated repository metadata was scanned" >&2
  exit 1
fi
git --git-dir="$remote" show-ref --verify --quiet "refs/heads/$branch"
test -f "$repo/IN_PROGRESS.txt"

git clone "$remote" "$peer" >/dev/null
git -C "$peer" config user.name "Git Repo Sync Test"
git -C "$peer" config user.email "git-repo-sync@example.invalid"
printf 'from peer\n' >> "$peer/README.md"
git -C "$peer" add README.md
git -C "$peer" commit -m "Peer commit" >/dev/null
git -C "$peer" push origin "$branch" >/dev/null

dirty_fast_forward_output="$(HOME="$test_home" bash "$sync_script" --machine test --root "$repos_root")"
printf '%s\n' "$dirty_fast_forward_output" | grep -F 'FAST_FORWARDED' >/dev/null
git -C "$repo" log -1 --format=%s | grep -Fx 'Peer commit' >/dev/null
test -f "$repo/IN_PROGRESS.txt"
git -C "$repo" status --porcelain | grep -F '?? IN_PROGRESS.txt' >/dev/null

printf 'local untracked work\n' > "$repo/COLLISION.txt"
printf 'from peer\n' > "$peer/COLLISION.txt"
git -C "$peer" add COLLISION.txt
git -C "$peer" commit -m "Conflicting peer file" >/dev/null
git -C "$peer" push origin "$branch" >/dev/null
before_collision_head="$(git -C "$repo" rev-parse HEAD)"

blocked_fast_forward_output="$(HOME="$test_home" bash "$sync_script" --machine test --root "$repos_root")"
printf '%s\n' "$blocked_fast_forward_output" | grep -F 'FAST_FORWARD_BLOCKED' >/dev/null
after_collision_head="$(git -C "$repo" rev-parse HEAD)"
test "$before_collision_head" = "$after_collision_head"
grep -Fx 'local untracked work' "$repo/COLLISION.txt" >/dev/null

rm "$repo/COLLISION.txt"
HOME="$test_home" bash "$sync_script" --machine test --root "$repos_root" | grep -F 'FAST_FORWARDED' >/dev/null
git -C "$repo" log -1 --format=%s | grep -Fx 'Conflicting peer file' >/dev/null

printf 'local divergence\n' >> "$repo/README.md"
git -C "$repo" add README.md
git -C "$repo" commit -m "Local divergence" >/dev/null
printf 'remote divergence\n' >> "$peer/README.md"
git -C "$peer" add README.md
git -C "$peer" commit -m "Remote divergence" >/dev/null
git -C "$peer" push origin "$branch" >/dev/null
before_head="$(git -C "$repo" rev-parse HEAD)"

HOME="$test_home" bash "$sync_script" --machine test --root "$repos_root" | grep -F 'DIVERGED' >/dev/null
after_head="$(git -C "$repo" rev-parse HEAD)"
test "$before_head" = "$after_head"

git -C "$repo" remote set-url origin 'file:///missing/git-repo-sync-remote.git'
if fetch_failure_output="$(HOME="$test_home" GIT_REPO_SYNC_FETCH_TIMEOUT_SECONDS=1 bash "$sync_script" --machine test --root "$repos_root" 2>&1)"; then
  echo "git-repo-sync tests: FAIL invalid remote unexpectedly synced" >&2
  exit 1
fi
printf '%s\n' "$fetch_failure_output" | grep -E 'FETCH_(FAILED|TIMED_OUT)' >/dev/null

printf 'git-repo-sync tests: PASS\n'
