# SEO Loop

## What This Skill Does

`seo-loop` runs a project-agnostic SEO growth loop with five modes: MEASURE, ACT, REMEDIATE, OFFPAGE, and STRATEGY. It keeps SEO work gated by real demand, measurement health, attribution, controlled remediation, and one-change-per-ACT discipline.

## Use It When

- An automation or user invokes `$seo-loop` in MEASURE, ACT, REMEDIATE, OFFPAGE, or STRATEGY mode.
- You need evidence-backed organic click growth, SEO attribution, or an opportunity board.
- A project is migrating from the older `seo-growth-loop` workflow.
- SEO work must avoid repeated tracker churn when owner-action blockers are already recorded.

## How It Works

The skill reads project parameters from the invoking prompt, boots the repo and tracker, checks provider/search environment health without printing secrets, applies mandatory gates, and writes/pushes only the mode-appropriate SEO tracker, ledger, draft, or single ACT implementation change.

Normal runs use `search-env.mjs --check --mode <MODE>` so GSC, volume, and SERP capabilities are gated independently. Stored exact-property GSC proof expires after the skill's eight-day weekly window; expiration parks only that evidence lane. MEASURE uses adjacent, GSC-data-date-anchored 14-day and 28-day cohorts generated and validated by the bundled scripts. Bare `--check` retains the legacy SerpAPI presence check. The helper recognizes `DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD` for volume capability. Its `--ensure` mode is setup-only and may create local private search config plus a shell-source snippet.

## What You Get

- Weekly measurement and attribution reports.
- Daily gated ACT runs with at most one source change.
- Explicitly authorized existing-content remediation batches capped at 30 routes.
- Draft-only off-page artifacts for owner approval.
- Monthly strategy verdicts and escalation rules.
- Idempotent v2 tracker bootstrap and safe search-env helpers.
- Validated read-only evidence contracts for index coverage and backlink authority work.
- Reusable strict DataForSEO envelope and explicit-zero fixtures for authority adapters.

## Not For

Use `seo-growth-loop` only for legacy projects that have not migrated yet. Do not use this skill for paid ads, live provider mutations, sending outreach, submitting listings, or making ungated scaled-content changes. Use the explicit `$seo-offpage-execute` skill for one owner-approved external action.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/seo-loop
```

Restart Codex after installing new skills.
