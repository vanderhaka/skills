---
name: run-gauntlet
description: Generate or run a controlled Gauntlet Loop for software, UI, UX, design, writing, research, or engineering. Use when independent builders and critics should iterate against a named reference, measurable rubric, or explicit evidence threshold, including requests to keep improving until a verifiable stopping condition is reached.
---

# Run Gauntlet

Improve an artifact against a frozen, inspectable bar. Separate building from judging, validate the judge, preserve the best verified result, and stop with an honest terminal state. The named method originates with Matt Shumer's [Gauntlet Loop](https://somethingbig.ai/gauntlet-loop); this skill adds safety, persistence, and evidence controls.

## Choose the mode

- `ask`: ask only the brief questions. Create no brief and change no state.
- `generate` (default): return a ready-to-run execution brief. Change no files or external state.
- `run`: execute during the active task only when the user explicitly requests execution.
- `run persistent`: when the user explicitly says to keep going, work until a condition is met, or continue across turns, activate the available goal mechanism with the frozen objective, stopping condition, and proof. If durable goals are unavailable, state `ACTIVE_TURN_ONLY` before mutation; never imply that the run will wake itself later.

Treat a supplied plan or specification as the source of truth. Preserve its criteria, constraints, and approval gates.

## Freeze the contract

Before `run`, freeze these inputs. Infer only low-risk detail and mark it `DERIVED — confirm before running`.

| Input | Required contract |
|---|---|
| Mission | Observable outcome and actor, not an implementation plan |
| Evaluation | One type from the evaluation matrix, weighted criteria totaling 100, criterion thresholds, hard gates, and an overall pass threshold |
| Quality bar | Named, accessible, and comparable reference, benchmark, test suite, or rubric |
| Evaluator | Stable identifier/version plus evidence that it distinguishes a known pass from a known fail, or an independent cross-check |
| Boundaries | Scope, repositories, technology choices, protected behavior, and explicit exclusions |
| Human gates | Deploys, spending, live payments, production access, credentials, external sends, destructive actions, and irreversible changes |
| Loop budget | Maximum iterations plus a plateau window and minimum meaningful improvement |
| Persistence | `ACTIVE_TURN_ONLY` or durable goal activation |

Do not run against `high quality`, `beautiful`, or `production ready`. If the bar cannot be made comparable or the evaluator cannot be validated, return `BLOCKED` rather than starting a cosmetic loop.

Before scoring the baseline:

- Run it once on every case and settle each disagreement between its output and the answer key. A "wrong" finding is often a bug in the test case.
- Then freeze the full suite, held-out cases included. Changing cases after the baseline splits the score history.
- If the baseline already scores near the threshold's ceiling, make the cases harder, or stop with `BLOCKED`. Iterating on a saturated suite only chases grader noise.
- When the mission is to trim or rewrite an artifact, add a hard gate. List every must, never, stop-and-ask and approval rule in the source, and check that each survives in the candidate. Behaviour cases rarely exercise those rules, so evals alone won't catch a dropped one.

## Ask only what is missing

Ask one message with at most three short questions:

1. What outcome must improve, for whom, and what must remain unchanged?
2. What named reference, metric, test suite, or rubric defines success?
3. What approvals and iteration budget bound the run?

Offer two or three inspectable bars when none is supplied. After the reply, restate the contract in five lines or fewer. Continue to `generate` unless the user explicitly selected `run`.

## Select and validate evidence

Read [references/evaluation-matrix.md](references/evaluation-matrix.md). Prefer deterministic checks for objective criteria and a critic only for the subjective remainder.

Before trusting an evaluator:

1. Calibrate it on a known acceptable and known unacceptable case, or cross-check it with an independent instrument.
2. Freeze its version, prompts, conditions, viewports, data, and scoring direction.
3. For reference comparisons, randomize and strip candidate labels when feasible. Record `UNBLINDED` when true blinding is impossible; fresh context alone is independent, not blind.

## Generate mode

Return one fenced execution brief containing: mission/source of truth, frozen rubric and quality bar, evaluator calibration, evidence plan, builder/critic split, canonical workbench plan, loop budget and plateau rule, human gates, persistence mode, and terminal states.

Give critics only the real artifact, direct evidence, frozen criteria, and quality bar. Omit builder rationale and prior verdicts. Require per-criterion score, `PASS` or `FAIL`, direct evidence, and the largest remaining gap.

End after the brief. List at most three missing inputs or `DERIVED` assumptions.

## Run mode

Read [references/workbench-contract.md](references/workbench-contract.md), then:

1. Inspect current instructions and behavior. Record iteration `0` as the baseline in `workbench.json`; this JSON file is the canonical run state.
2. Activate durable persistence only when explicitly requested. Otherwise record `ACTIVE_TURN_ONLY`.
3. Split work into judgeable items. Parallelize only genuinely independent items; keep coupled concerns with one sequential owner.
4. Start every round from the best verified artifact. Make one focused change, run builder checks, then evaluate the real artifact with a fresh critic.
5. Keep builder and critic identities separate. Use randomized, label-stripped A/B comparison when feasible.
6. Update the workbench, retain the higher verified result, and do not promote a regression. Restore the best only through safe, authorized operations.
7. Run `python3 <skill-directory>/scripts/evaluate_workbench.py workbench.json` after every judged iteration. Follow its `next_action`; the validator prevents a structurally unsupported `PASSED` state but does not verify that evidence references are truthful.
8. When the first plateau window closes, change strategy once. If the post-change window also misses the minimum improvement, stop `STALLED`.
9. Run a fresh integration critic before completion. Stop immediately at blocking gates; no required pending gate may be reported as complete.

## Terminal states

- `PASSED`: the validated evaluator reaches the threshold; every required criterion and hard gate passes with direct evidence; the best artifact is active; integration passes; required human gates are approved; and the executable gate returns `PASSED`.
- `HUMAN_GATE`: further work or completion requires a named approval.
- `STALLED`: a strategy change was tried and the next plateau window still produced no meaningful improvement.
- `BLOCKED`: the bar, evaluator, access, dependency, or evidence contract is invalid or unavailable.
- `BUDGET_STOP`: the run reaches its iteration budget before passing.

Report local checks, deployment state, production proof, and external-account results separately. A stopped run is not necessarily a successful run.
