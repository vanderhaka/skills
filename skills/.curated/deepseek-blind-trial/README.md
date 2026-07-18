# DeepSeek Blind Trial

`deepseek-blind-trial` measures how well one DeepSeek V4-Flash candidate completes a meaningful, bounded coding task without Codex implementation help.

Codex selects and specifies the task, writes withheld checks outside the project, and records the baseline. DeepSeek gets one isolated copy-back attempt through the guarded `deepseek-codex-handoff` command with exact write boundaries and a sanitized environment. Codex then freezes the diff, independently runs public and withheld verification, scores the work, and reports tokens, time, estimated cost, and any repair that would be needed.

The skill is explicit-only. Invoke it with `$deepseek-blind-trial`; ordinary coding requests will not trigger it. It deliberately disables tournaments, Codex consolidation, retries, failure hints, and pre-score repairs so the result measures the candidate rather than the surrounding orchestration.

Use it for a real 2-6 file feature or bug fix with deterministic local checks. Do not use the first trial for live data, payments, migrations, deployments, destructive actions, or work dominated by subjective design decisions.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/deepseek-blind-trial
```

Restart Codex after installing new skills.
