---
name: run-gauntlet
description: Build a controlled Gauntlet Loop prompt or run a Gauntlet Loop for software, UI, UX, design, writing, research, or engineering work. Use when the user asks to improve work through independent builders and blind critics, compare it with named references or measurable evidence, or run a UI/UX quality loop.
---

# Run Gauntlet

Build and judge work against a real quality bar. Keep the builder and critic separate. Use fresh critics for retries.

## Choose the mode

- Use `ask` to run the brief interview and return only the questions. Do not create a brief or change state.
- Use `generate` by default. Return a ready-to-run Gauntlet execution brief. Do not change files or external state.
- Use `run` only when the user explicitly asks to execute the loop. Inspect the workspace first. Maintain `workbench.md` in the task work directory.
- Treat a Markdown plan or HTML specification as the source of truth when the user supplies one. Extract its acceptance criteria, constraints, and human gates verbatim.

## Brief interview

Run this interview when the user selects `ask`, or when the supplied request lacks material inputs. Skip it when a supplied request or source document already gives a clear mission, quality bar, criteria, gates, and stop condition.

Ask one message with no more than three short questions. Ask only for missing information:

1. **Outcome and actor:** What must improve, for whom, and what task must that person complete?
2. **Quality bar:** Should this be UI, UX, both, engineering, writing, or research? Name a reference, metric, test suite, or benchmark if you have one.
3. **Boundary:** What must not change, which actions need your approval, and when should the loop stop?

Offer two or three named, inspectable bars if the user has none. Do not ask questions that a supplied source already answers. After the reply, restate the collected inputs in five lines or fewer. Mark inferred values `DERIVED — confirm before running`. Then use `generate` unless the user explicitly selected `run`.

## Collect the inputs

Collect the following values from the user request or supplied file. Infer only low-risk detail. Mark every inferred acceptance criterion or reference as `DERIVED — confirm before running`.

| Input | Requirement |
|---|---|
| Mission | Required. State the outcome, not an implementation plan. |
| Evaluation type | `visual-ui`, `task-ux`, `mixed-ui-ux`, `engineering`, `writing`, or `research`. Default to `mixed-ui-ux` for product work. |
| Acceptance criteria | Required. Prefer observable, measurable conditions. |
| Quality bar | Required for subjective quality. Name an inspectable reference, test suite, benchmark, or other evidence. |
| Constraints | Preserve scope, repositories, technology choices, and explicit do-not-change rules. |
| Human gates | Record deploys, spending, live payments, production access, credentials, external sends, destructive actions, and irreversible changes. |
| Stop condition | State the human stop point, budget, time limit, or measurable completion condition. |

If the mission or quality bar is missing, use the brief interview. Do not accept `high quality`, `beautiful`, or `production ready` as a quality bar.

## Select the evidence

Read [references/evaluation-matrix.md](references/evaluation-matrix.md) before selecting checks.

- For `visual-ui`, inspect rendered output at matched viewports. Compare hierarchy, type, spacing, states, responsiveness, and accessibility signals against the named reference.
- For `task-ux`, test an actor completing a stated user task. Prove completion, error recovery, keyboard and mobile use where relevant, and the final persisted state. Screenshots alone do not prove UX.
- For `mixed-ui-ux`, perform both evidence sets. Keep visual and task verdicts separate.
- For `engineering`, use executable tests, benchmarks, reliability checks, and a reference implementation when available.
- For `writing` or `research`, inspect source quality, factual support, task fit, and reader outcome against named comparable work.

Reject a reference if it is not named, fetchable, and comparable. Use a metric with a reference whenever possible.

## Generate mode

Return one fenced execution brief. Include these sections in this order:

1. Mission and source of truth.
2. Acceptance criteria and quality bar.
3. Evidence plan for the selected evaluation type.
4. Role split: lead coordinates, builders implement, critics audit. A builder never passes its own work.
5. Loop: decompose into small judgeable items; build; send the artifact and verbatim criteria to a fresh blind critic; fix every failure; repeat with a new critic.
6. Human gates and safety invariants. State that these override the loop.
7. Stop condition and definition of done.

Give critics only the real artifact, direct evidence, the named bar, and the verbatim criteria. Do not give the builder's summary, reasoning, or prior critic verdicts. Require `PASS` or `FAIL`, then direct evidence for every criterion and the largest remaining gap.

For `generate`, end after the brief. List at most three missing inputs or `DERIVED` assumptions.

## Run mode

1. Inspect the source, current state, and existing instructions before planning work.
2. Create a small work item list. Parallelize only independent, non-conflicting work. Keep shared file changes, migrations, deployments, and live state changes sequential.
3. Assign each builder one item, its criteria, and its allowed write scope. Require focused local checks.
4. After each builder, give a fresh critic only the artifact, evidence, quality bar, and criteria. The critic must inspect the real output.
5. Send only the critic findings to the next builder iteration. Do not reuse a critic for a retry.
6. Track each item in `workbench.md`: item, criterion, builder check, evidence artifact path or identifier, critic verdict, iteration, open gap, and human gate.
7. Run a fresh smoothing critic over the integrated result. Return to the loop for any integration failure.
8. Stop for every human gate. Present the decision and evidence. Do not self-approve it.

## Definition of done

Complete the loop only when every criterion has direct critic-verified evidence, the final integrated review passes, and every required human gate is either approved or still clearly listed as pending. Report local verification, deployment state, production proof, and external-account results separately.
