---
name: sentry-investigation
description: Investigate Sentry errors safely through a narrow, read-first workflow. Use when the user mentions Sentry issues, unresolved errors, production exceptions, stack traces, event IDs, issue URLs, error rates, or asks whether an error is fixed.
---

# Sentry Investigation

## Purpose

Turn a Sentry error into a precise, evidence-backed diagnosis without exposing
credentials or mutating Sentry. This skill is read-only by default.

## Safety Rules

- Never print or store tokens, `.env` values, request bodies, headers, cookies,
  user email addresses, IP addresses, or full event payloads.
- Confirm the target organization, project, environment, and issue state before
  trusting an issue or event.
- Start with the narrowest read-only query. Inspect one relevant issue and one
  relevant event before expanding the scope.
- Treat resolving, ignoring, merging, deleting, creating releases, uploading
  source maps, or any POST, PUT, PATCH, or DELETE request as a mutation. Stop
  for explicit action-time user approval before running one.
- Keep Sentry observation separate from local-source inference and deployment
  evidence. A closed issue or a passing local test does not prove production is
  fixed.

## Investigation Flow

1. Establish local context.
   - Read the repository instructions, error-reporting integration, release or
     deploy state, and nearby source files.
   - Check only whether required Sentry configuration keys exist; do not print
     their values.
2. Scope the issue.
   - If an issue ID or URL is supplied, inspect that issue.
   - Otherwise list a small set of recent unresolved issues, filtered by the
     reported error, route, environment, or release where possible.
   - Prefer the Sentry CLI or an existing repository helper; use the API only
     when the CLI cannot answer the question.
3. Gather minimal event evidence.
   - Fetch one latest or recommended event.
   - Record only the exception class/message, timestamp, release, environment,
     relevant tags, and in-app stack frames needed for the diagnosis.
4. Map to local code.
   - Use the frame function, filename, route, and release before assuming a
     source path is missing or source maps are wrong.
   - Check recent commits and deployments when the suspected fix may already be
     live.
5. Report the verdict.
   - State what Sentry confirms, what local code supports, what remains an
     inference, and the next safe action.

## Resolution Gate

Do not resolve or ignore an issue until all of these are true:

- The suspected fix is deployed to the affected environment.
- Fresh post-deploy evidence shows the original failing path is fixed.
- The issue has not recurred in the agreed observation window.
- The user gives explicit action-time approval for the exact target.

## Output

Report the issue identifier, target environment and release, concise error
summary, likely code location, evidence classification, redactions made, and
the next safe action. If evidence is incomplete, say exactly what would close
the gap.
