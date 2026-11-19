# Evaluation Matrix

Use this matrix to select evidence. Match the checks to the actual mission.

| Evaluation type | Required inputs | Direct evidence | Calibration check | Critic fails when |
|---|---|---|---|---|
| `visual-ui` | Named reference and matched viewport | Fresh screenshots, rendered states, responsive and accessibility checks | Verify matched capture conditions and that the rubric separates an obvious weak and strong sample | The reference is vague, unavailable, labels leak when blinding is feasible, or a visual criterion has no evidence |
| `task-ux` | Actor, starting state, task, success state | Recorded task path, error/recovery path, post-action fresh read, relevant keyboard/mobile check | Run one known-success and one known-failure journey through the harness | A user cannot prove completion, recovery, or the final persisted state |
| `mixed-ui-ux` | Inputs for both modes | Separate UI and UX evidence | Calibrate both evaluators independently | Either the UI or UX hard gate fails; one verdict cannot hide the other |
| `engineering` | Tests, metric, target, and relevant reference | Test output, benchmark result, failure/recovery proof | Confirm metric direction, baseline, repeatability, and one deliberately failing control | The target is unmeasured, the harness passes the failing control, or a criterion lacks evidence |
| `writing` | Reader, format, and named comparable work | Source checks, factual support, task-fit comparison | Score a known fit and known mismatch with the frozen rubric | Claims are unsupported, comparison labels leak when avoidable, or the reader task is unmet |
| `research` | Question, source standard, and scope | Primary-source links, claim-to-source map, uncertainty list | Test the evaluator on one supported claim and one unsupported or overstated claim | Important claims lack support, sources do not directly bear on claims, or inference is presented as fact |

## Critic prompt

Use this prompt after binding it to the task inputs:

> You are an independent acceptance critic. Inspect the real artifact and direct evidence under the frozen evaluator version and conditions. Compare it with the named quality bar where applicable. You receive no builder summary, rationale, or prior verdict. Return a score and `PASS` or `FAIL` for every criterion, citing direct evidence or stating what is missing. Identify the single largest meaningful gap. Fail any hard gate or required criterion that is unproven.

## UI and UX boundary

Use visual evidence to judge the interface. Use completed user tasks to judge the experience. A visually strong screen can fail UX. A completed task can fail UI quality. For mixed work, retain both verdicts.

## Rubric rules

- Criteria weights total `100`; each criterion has its own pass threshold and `hard_gate` flag.
- The overall threshold never overrides a failed hard gate or required criterion.
- Freeze scoring direction and evaluator conditions before the baseline. Do not change the ruler merely because progress stalls.
- When the evaluator is repaired or replaced, invalidate incomparable earlier scores and establish a new baseline.
