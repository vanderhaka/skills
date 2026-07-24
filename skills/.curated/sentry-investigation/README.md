# Sentry Investigation

`sentry-investigation` is a read-first workflow for turning a Sentry issue or
production exception into a concise diagnosis with a local-code trail.

It deliberately avoids secrets and private event data, starts with one narrow
issue/event sample, and requires explicit approval before any Sentry mutation.

## Use It When

- An unresolved Sentry issue, error spike, stack trace, event ID, or issue URL
  needs investigation.
- You need to decide whether an exception is a real production regression,
  local-development noise, a configuration problem, or a likely code defect.
- You want to verify whether a suspected deployed fix has actually stopped an
  error.

## What You Get

- Confirmed Sentry evidence separated from local-code inference.
- A likely source location or a clear external/configuration verdict.
- Redacted, minimal evidence and an explicit mutation boundary.
- The next safe check or the precise approval needed to resolve an issue.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/sentry-investigation
```

Restart Codex after installing new skills.
