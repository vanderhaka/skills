# Evaluation Matrix

Use this matrix to select evidence. Match the checks to the actual mission.

| Evaluation type | Required inputs | Direct evidence | Critic fails when |
|---|---|---|---|
| `visual-ui` | Named reference and matched viewport | Fresh screenshots, rendered state, responsive checks | The reference is vague, unavailable, or the visual criteria have no evidence |
| `task-ux` | Actor, starting state, task, success state | Recorded task path, error/recovery path, post-action fresh read, relevant keyboard/mobile check | A user cannot prove task completion or recover from a credible failure |
| `mixed-ui-ux` | Inputs for both modes | Separate UI and UX evidence | Either the UI or UX verdict fails |
| `engineering` | Tests, metric, target, and relevant reference | Test output, benchmark result, failure/recovery proof | The target is unmeasured or a criterion lacks evidence |
| `writing` | Reader, format, and named comparable work | Source checks, factual support, task-fit comparison | The work cannot support claims or does not meet the reader task |
| `research` | Question, source standard, and scope | Primary-source links, claim-to-source map, uncertainty list | Important claims lack source support or inference is presented as fact |

## Critic prompt

Use this prompt after binding it to the task inputs:

> You are an independent acceptance critic. Inspect the real artifact and direct evidence. Compare it with the named quality bar where applicable. You receive no builder summary or prior verdict. Return `PASS` or `FAIL` first. For each criterion, give direct evidence or state what is missing. Identify the single largest meaningful gap. Fail work with an unproven criterion.

## UI and UX boundary

Use visual evidence to judge the interface. Use completed user tasks to judge the experience. A visually strong screen can fail UX. A completed task can fail UI quality. For mixed work, retain both verdicts.
