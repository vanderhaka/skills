# James's Codex Skills

Public-safe Codex skills and skill-authoring utilities.

## What I Found

Codex skills are normal folders that can live in a Git repository. The portable unit is:

```text
skill-name/
├── SKILL.md
├── README.md                # plain-English human overview
├── agents/openai.yaml        # optional UI metadata
├── scripts/                  # optional deterministic helpers
├── references/               # optional docs loaded only when needed
└── assets/                   # optional templates/images/fonts/etc.
```

The required file is `SKILL.md`. It starts with YAML frontmatter containing `name` and `description`:

```yaml
---
name: skill-name
description: What this skill does, and the exact situations that should trigger it.
---
```

For an explicit-only Codex skill, keep a concise human-facing description and add this to
`agents/openai.yaml`:

```yaml
policy:
  allow_implicit_invocation: false
```

Keep `SKILL.md` lean. Put long docs in `references/`, repeatable code in `scripts/`, and output templates or media in `assets/`.
Each curated skill also has a plain-English `README.md` so humans can quickly understand what the skill is for before installing it.

For model-invoked skills, write the description as trigger metadata: state the capability and one trigger for each genuine branch. For explicit-only skills, set `policy.allow_implicit_invocation: false` in `agents/openai.yaml` and write a concise human-facing summary instead. Codex does not use `disable-model-invocation`; do not publish that frontmatter field.

Primary references used:

- OpenAI skills catalog: <https://github.com/openai/skills>
- Skill creator guidance: <https://github.com/openai/skills/blob/main/skills/.system/skill-creator/SKILL.md>
- Skill installer guidance: <https://github.com/openai/skills/blob/main/skills/.system/skill-installer/SKILL.md>

## Repo Layout

```text
skills/
└── .curated/
    └── <published-skill>/
scripts/
└── validate_skills.py
templates/
└── basic-skill/
    └── SKILL.md
```

The **Curated Skills** list below is the human-facing publication inventory. The folder set is executable truth, and `scripts/validate_skills.py` requires that every published folder appears exactly once in that list and in `ask-james` inventory mode.

## Curated Skills

- `ask-james` — dispatch broad or ambiguous work to the right curated skill with one recommendation and one optional alternative.
- `cap` — check, repair safe verification failures, commit exact intended files, and push safely, with fast/dry-run/verify/only/watch/release modes.
- `codebase-design` — shared architecture discipline for deep modules, clean interfaces, seams, adapters, and test surfaces.
- `code-review` — harsh unified code review workflow for PRs, diffs, changed files, or plans, including `one` mode for a single high-impact finding and `strict` mode for thermo-nuclear maintainability scrutiny.
- `constructive-criticism` — maximum-effort verified critique of any work at any scale, producing a fix-ready report with an execution contract and a paste-ready handoff prompt.
- `dashboard-ui-ux` — dense SaaS dashboard design and critique guidance with collapsible sidebars, card contrast, table tooling, chart interactions, and browser proof.
- `fallow` — run read-only Fallow structural analysis for JS/TS reviews and report required evidence.
- `feature-orchestrator` — end-to-end feature delivery orchestration through one canonical dependency graph and progress file, with intake-grill, graph-plan, plan-grill, worker, integrator, and proof stages packaged as references.
- `grill-me` — interview the user about a plan or design until reaching shared understanding, with a docs mode that keeps `CONTEXT.md`, ADRs, and feature decision docs current as decisions resolve.
- `git-repo-sync` — safely synchronize committed Git work between two computers through shared remotes.
- `handoff` — write or resume concise project handoffs without overwriting repo conventions.
- `issue-fix-strategy` — chat-only executive triage for any issue source, with priority, fix approach, proof, and next-step routing.
- `launch-critical-sweep` — find confirmed P0/P1 launch blockers before go-live.
- `playwright-ux-review` — run route- and flow-complete UI/UX/E2E audits with fresh browser evidence and durable regression contracts.
- `pp` — create, improve, or critique a copy-paste prompt without executing the underlying task.
- `progress` — discover the best real product improvement, get one approval, then execute through a fresh worktree, dependency graph, self-QA, and a demo-ready delivery package.
- `prompt-action` — revalidate evidence and complete a scoped fix with proportionate proof.
- `prompt-read` — run an evidence-first, strictly read-only investigation before deciding whether to change anything.
- `prototype` — build disposable UI or logic prototypes to answer design/state questions before production implementation.
- `prove-production-fix` — verify an explicitly authorized production fix through local, deployment, and live evidence without crossing deployment authority boundaries.
- `ripple` — diagnose one reported bug or one planned business-rule/invariant change, then run a strict, findings-first, read-only ripple sweep, with bug mode and logic mode.
- `safe-feature-slice` — safety-first workflow for planning, building, continuing, or reviewing one or more feature slices while preserving invariants, including a `plan-only` mode for dependency-ordered slice plans.
- `seo-loop` — project-agnostic SEO growth loop v2 with MEASURE, ACT, REMEDIATE, OFFPAGE, and STRATEGY modes, gated by measurement health, demand, attribution, and owner-action holds.
- `seo-offpage-execute` — explicit-only execution of one owner-approved external SEO queue action with lifecycle evidence and no inflated backlink claim.
- `sentry-investigation` — investigate Sentry errors with a narrow, read-first, secret-safe workflow.
- `skill-repo-maintainer` — maintain and public-safety-check this skills repository.
- `skill-rev` — review and distribution flow: pre-push review, and `push`/`pull`/`sync` modes that keep installed `~/.codex/skills` and `~/.claude/skills` in step with the repo.
- `sonnet-handoff` — explicit-only Claude/Fable-to-Sonnet coding adapter with a strict contract, runtime capability gate, and independent verification.
- `systems-workflow-engineer` — design, diagnose, or repair complete web and software systems through researched lifecycle contracts, traceable coverage, and builder-ready delivery graphs.
- `tdd-plan-grill` — stress-test a test-first plan before implementation and update it for the current implementation flow.
- `ui-ux-fix-sweep` — repair an evidence-backed UX audit in controlled slices and verify every accepted finding.
- `ux-persona-review` — run evidence-backed UX and usability audits through 15 persona lenses, with route maps, screenshots, persona notes, findings JSON, and a prioritized UX review report.
- `write-goals` — draft, critique, or rewrite Codex `/goal` objectives with clear success criteria and safe activation boundaries.
- `wwh` — explain a decision, change, bug, issue, incident, plan, or request in simple who/what/when/where/how/why language, omitting irrelevant sections.

## Install A Skill

From this repository:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/skill-repo-maintainer
```

Or with the installer helper:

```bash
python3 ~/.codex/skills/.system/skill-installer/scripts/install-skill-from-github.py \
  --repo vanderhaka/skills \
  --path skills/.curated/skill-repo-maintainer
```

Restart Codex after installing new skills.

## Add A Skill

1. Copy `templates/basic-skill/` into `skills/.curated/<skill-name>/`.
2. Edit `SKILL.md` so `name` exactly matches the folder name.
3. Add a plain-English `README.md` (and optional `agents/openai.yaml`) beside `SKILL.md`, plus only the resources the skill genuinely needs.
4. Run:

```bash
python3 scripts/validate_skills.py
python3 skills/.curated/skill-repo-maintainer/scripts/audit_skill_repo.py .
```

5. Review public safety before pushing.
