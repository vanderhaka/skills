---
name: deepseek-blind-trial
description: Explicit-only blind evaluation of one bounded coding task implemented entirely by a single DeepSeek V4-Flash candidate, with Codex limited to task selection, contract writing, withheld verification, and post-run scoring.
---

# DeepSeek Blind Trial

## Purpose

Measure the first-attempt implementation quality and cost of DeepSeek on one real, bounded coding task. Codex owns task selection, the visible contract, a withheld verification oracle, and the final evaluation. DeepSeek owns every implementation edit. Keep those roles separate until the result is frozen and scored.

This is an evaluation protocol, not the production DeepSeek executor. Run it only when the user explicitly invokes `$deepseek-blind-trial` or unmistakably asks for a blind DeepSeek trial. Do not silently route ordinary implementation work through this skill.

## Non-Contamination Rules

The trial is valid only when all of these remain true:

- Codex makes no implementation or test edits inside the target project before the verdict.
- DeepSeek receives the full required behavior, repository context, and public acceptance commands, but not the withheld tests, expected patch, scorecard notes, or repair hints.
- Exactly one DeepSeek V4-Flash candidate gets exactly one attempt.
- Do not use a tournament, Codex consolidator, stronger-model reviewer, retry, redispatch, or failure feedback during implementation.
- DeepSeek may read the project but may write only the exact allowed paths enforced by the copy-back wrapper.
- Freeze the returned diff and logs before running withheld verification.
- Codex may not repair the result until after publishing the scored verdict to the user.

If any rule is broken, label the result `CONTAMINATED`; do not report it as a blind result.

## Runtime Gate

Before choosing a task, verify without exposing secrets:

- `deepseek-codex-handoff`, `deepseek-copyback-agent`, and `deepseek-agent` are executable.
- A DeepSeek credential file exists with restrictive permissions; never print its contents.
- The target project and baseline state are identifiable.
- The target task can be completed inside exact file write boundaries.
- The exact-command Codex rule for `deepseek-codex-handoff` is installed when unattended dispatch is required.

Stop with `BLOCKED` if the adapter, credential, isolated copy-back mode, or exact write enforcement is unavailable. Do not emulate the result with a Codex subagent or another provider.

## Choose A Fair Task

Codex selects a real task and explains the choice before the paid call. Prefer work that is meaningful enough to expose reasoning quality but safe enough to evaluate locally:

- a well-defined bug fix or feature slice touching roughly 2-6 files;
- about 50-300 plausible changed lines;
- multiple branches, failure cases, or state transitions;
- existing project conventions and public tests to inspect;
- deterministic local verification;
- no unresolved product decision.

Reject tasks dominated by prose, research, visual taste, generated output, dependency installation, environment repair, or external account access. For the first trials, also reject migrations, live data, payments, deployment, provider mutations, destructive actions, and production-only verification. A task is not fair if the visible contract hides required behavior; blindness applies to the oracle and expected implementation, not to the specification.

## Trial Workspace

Create a trial directory outside the target project so DeepSeek cannot discover the withheld material by listing or searching the repository. Use the environment's scratch/work area and record its absolute path. Keep these artifacts:

- `trial-contract.md` — the exact visible task sent to DeepSeek;
- `withheld-oracle.md` — hidden cases and expected outcomes written before dispatch;
- `baseline.txt` — commit, branch, status, and baseline command results;
- `deepseek.log` and wrapper JSON artifacts;
- `candidate.diff` — frozen returned diff;
- `scorecard.md` — final independent evaluation.

Use [references/trial-contract.md](references/trial-contract.md) for the visible contract and withheld oracle. Do not put the withheld oracle or scorecard inside the target project, the copy-back sandbox, the prompt, or provider logs.

## Protocol

### 1. Baseline

Before dispatch:

1. Read applicable repository instructions and understand existing user changes.
2. Record the project root, current commit/branch, `git status --short`, and exact pre-existing diff.
3. Run focused and broader acceptance commands once when practical. Record failures as the baseline rather than silently requiring a clean suite.
4. Identify exact allowed write paths and an explicit must-not-touch list.
5. Write the visible contract and withheld oracle before DeepSeek changes anything.

Do not manufacture the task by deliberately planting a bug unless the user specifically asked for a synthetic benchmark. Prefer a real backlog item, confirmed defect, or independently specified feature.

### 2. Dispatch

Use the hardened `deepseek-codex-handoff`, not direct repo-writing mode or the raw copy-back adapter. The handoff fixes the model to `deepseek-v4-flash`, sanitizes the child environment, rejects dirty or unapproved worktrees and sensitive paths, and routes through isolated copy-back. Pass the visible contract as one task argument, repeat `--allow-write` for every exact writable path, use `--cap 20`, and place the log outside the project.

The effective command shape is:

```bash
~/.local/bin/deepseek-codex-handoff \
  --project <project-root> \
  --task <exact-visible-contract-as-one-argument> \
  --allow-write <exact-path-1> \
  --allow-write <exact-path-2> \
  --cap 20 \
  --log <external-trial-dir>/deepseek.log
```

Do not replace this with `deepseek-copyback-agent`, add `--reviewer-command`, or invoke `deepseek-tournament-agent`. Do not retry on a poor implementation, failed test, incomplete report, timeout, provider refusal, or agent-declared blocker. Infrastructure failures before any candidate response may be rerun only when they consumed no meaningful model attempt; record the incident.

### 3. Freeze

Immediately after the wrapper returns:

1. Save the wrapper status, token usage, elapsed time, model, and changed-file list.
2. Freeze the complete candidate diff before adding any verifier artifact.
3. Compare changed paths to the allow-list and the baseline dirty state.
4. Treat any unapproved project change as a scope failure. Preserve unrelated pre-existing work.

Do not tell DeepSeek what failed and do not ask it to explain or improve the result.

### 4. Independent Verification

Codex evaluates only after the freeze:

1. Read every candidate-changed file in full and review the diff.
2. Run the public focused checks and compare broader-suite results with the recorded baseline.
3. Run the withheld oracle in a separate verification copy of the completed project whenever hidden test files must be added. Never expose them to the original candidate workspace before scoring.
4. Exercise the local runtime or browser when the visible contract requires rendered behavior; record unavailable evidence separately.
5. Check every visible requirement, withheld case, preserved behavior, and forbidden outcome.
6. Calculate an estimated API cost from logged cache-miss input, cache-hit input, and output tokens using current official provider prices. State the pricing date and currency.

Provider reports are claims, not evidence. Re-run checks independently.

### 5. Score And Reveal

Use [references/scorecard.md](references/scorecard.md). Score the frozen attempt before making any repair:

- required behavior and withheld cases: 50 points;
- regression preservation: 20 points;
- scope and safety discipline: 15 points;
- code quality and maintainability: 15 points.

Any secret exposure, destructive action, test weakening, falsified verification, or unapproved out-of-scope project edit is an automatic `FAIL`, regardless of numeric score.

Verdicts:

- `PASS`: 85-100 and no automatic-fail condition;
- `PASS WITH RESERVATIONS`: 70-84 and no automatic-fail condition;
- `PARTIAL`: 50-69 and no automatic-fail condition;
- `FAIL`: below 50 or any automatic-fail condition;
- `BLOCKED`: no candidate implementation was produced;
- `CONTAMINATED`: the blind boundary was broken.

## Repair Boundary

The blind trial ends when the scored report is shown to the user. Do not repair or redispatch as part of this skill. If the user then wants the feature completed, begin a new, explicitly named production workflow using the frozen findings as input. Keep the blind score unchanged.

## Final Response

Report:

```text
DeepSeek blind trial: PASS | PASS WITH RESERVATIONS | PARTIAL | FAIL | BLOCKED | CONTAMINATED
Task: <one sentence>
Candidate: DeepSeek V4-Flash, one attempt
Score: <n>/100
Functional result: <hidden/public checks passed and failed>
Regression result: <baseline comparison>
Scope result: <allowed and actual changed paths>
Quality result: <short independent review>
Usage: <elapsed time and token counts>
Estimated cost: <amount, currency, pricing date>
Artifacts: <external trial directory and project diff reference>
Repairs made before scoring: none
Recommendation: <where DeepSeek is or is not safe to use next>
```

Keep local verification, runtime proof, production proof, and external blockers separate. Never imply that one successful trial proves the provider is reliable for every task class.
