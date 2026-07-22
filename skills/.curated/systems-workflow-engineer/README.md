# Systems & Workflow Engineer

Design, diagnose, or repair complete web and software systems through one traceable contract.

Use this skill when a product such as an invoicing tool, CRM, operational dashboard, booking system, or internal workflow needs more than a feature list. It researches applicable requirements, models full lifecycles and failure paths, identifies gaps, and produces a dependency-ordered implementation plan with builder-ready packets. Depth scales with risk: a small internal tool gets a `LEAN` pass, a money-moving system gets the full ceremony.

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
