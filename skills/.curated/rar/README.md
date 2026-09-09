# RAR

Review application flows, repair confirmed issues, and retain coverage across sessions.

## Use

- `/rar direct <target>` reviews a named flow and its connected parts.
- `/rar auto` maps and reviews the whole repository.
- A review-only request permits inspection and record updates without application changes.

RAR creates a completion checklist from the authorized scope. A worker subagent handles each item. A separate adversarial reviewer checks the result after the worker finishes. Failed reviews return to the worker. A new independent subagent checks the full scope before RAR can claim completion.

RAR requires Graft for structural mapping. It records coverage, findings, decisions, and evidence in `docs/rar.md`. A local HTML report at `docs/rar.html` shows progress and saves decision selections. Existing designated record paths take precedence.

Unclear behaviour becomes a decision question. Missing resources become blockers. RAR continues independent work and reports partial or blocked status when required checks cannot pass. The skill does not grant commit, push, deployment, or external-action authority.

## Install

```text
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/rar
```

Start a new Codex session after installation. The workflow requires subagent support.
