# Systems & Workflow Engineer

Design, diagnose, or repair complete web and software systems through one traceable contract.

Use this skill when a product such as an invoicing tool, CRM, operational dashboard, booking system, or internal workflow needs more than a feature list. It researches applicable requirements, models full lifecycles and failure paths, identifies gaps, and produces a dependency-ordered implementation plan with builder-ready packets. Every run also compiles the canonical artifacts into one consistent, self-contained `system-contract.html` report for human review and handoff. Depth scales with risk: a small internal tool gets a `LEAN` pass, a money-moving system gets the full ceremony.

The Markdown contract and coverage ledger remain authoritative. The HTML report is a required compiled view with linked traceability IDs, coverage status, lifecycle models, implementation packets, evidence, risks, and next actions; it never upgrades evidence or changes contract meaning.

Its sharpest edge is the decision register. Specs usually fail not because a requirement was missed but because someone quietly chose a rounding rule, a permission, or a failure posture and nobody saw it until the build was wrong. Every choice made on your behalf is recorded as a `DEC-*`, marked `ASSUMED`, and listed back to you in the completion response and the report — so the things you never got asked about are the first thing you read, not something you discover later.

The skill supports three explicit modes:

- `DESIGN` turns a concept or incomplete specification into a builder-ready system contract.
- `DIAGNOSE` compares an existing system with its required end-to-end behaviour without modifying it.
- `REPAIR` diagnoses first, then implements only explicitly authorised gaps. This mode is never inferred.

## Install

Copy this folder into the skills directory of your runtime and restart the session:

```bash
# Claude Code
cp -R systems-workflow-engineer ~/.claude/skills/

# Codex
cp -R systems-workflow-engineer ~/.codex/skills/
```

If the vanderhaka/skills installer is available, it can install directly from the repo:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/systems-workflow-engineer
```
