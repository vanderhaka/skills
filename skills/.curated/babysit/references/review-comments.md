# Review comments

Read this when the verdict lists `threads`, or when it's waiting on a bot reviewer.

## Triage

Each entry in `threads` is a review comment nobody has answered yet. Check its claim against the code, then fix it only when both are true:

- **It will realistically happen** in normal use: a common path, a real user action, a known retry pattern.
- **It does real harm**: wrong data, wrong money, a security or access hole, lost work, a crash on a real path, or a broken core flow.

Races that touch money, accounting records, or whether an email or notification is sent count as realistic whatever the timing. Everything else gets a short reply with the reason, and no code change: style, naming, rare timing coincidences, data far beyond real use, two people editing the same record within seconds.

Findings come in **classes**. When you fix or decline one, give every sibling in the PR the same call in the same push, so the next review doesn't raise the next one.

## Reply

Every reply starts with one of three words, and the watcher's `reply` command rejects anything else:

- `Fixed:` fixed in this PR. Reply after the round's push so you can name the commit.
- `Declined:` real, but fails a triage test or is out of scope. Give the reason in one line.
- `Wrong:` not a bug. Give the evidence.

```bash
python3 <skill folder>/scripts/babysit.py reply --pr <n> --comment-id <comment_id> --thread-id <thread_id> --body "Fixed: <what changed> in <short sha>."
```

`--thread-id` also resolves the thread. Both ids come from the verdict's `threads` entry. Pass the body as one argument; never paste comment text into a shell command.

A person's requested-changes review stays blocking after you answer their comments. Once the comments are handled, the verdict is `NEEDS_HUMAN` and the report asks them to re-review.

## Bot reviews

Some repos get an automatic bot review on every push (Codex, a Claude review workflow). The watcher spots them by the hidden `<name>-review-state:v1` marker they post, and waits until each one has reviewed the latest commit. Right after a PR opens it also waits up to 10 minutes for the first one to appear.

- **Hasn't started 10 minutes after a push** (`pr.minutes_since_push` over 10 and its `commit_sha` is still an older commit): ask once with a focus, then keep watching.

  ```bash
  gh pr comment <n> --body "@codex review for serious issues in the changes since your last review: security, money, data loss, broken core flows"
  ```

- **Its check finished without a review of the head** (skipped, or it hit a per-PR cap): run `watch` with `--skip-reviewer <name>` and say so in the report.
- **Still nothing 45 minutes after the push**: stop and report that the bot isn't responding.
