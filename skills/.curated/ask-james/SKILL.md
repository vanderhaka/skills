---
name: ask-james
description: Dispatch broad or ambiguous work to the right curated skill, or list the complete curated inventory. Use when the user asks which workflow to use, asks for the next best skill, gives an ambiguous task that needs dispatch before execution, asks what curated skills exist, or invokes ask-james list.
---

# Ask James

Pick the right skill or flow for the user's situation. This skill is a dispatch layer, not a replacement for the specialist skills.

## Inventory Mode

If the user invokes `ask-james list`, says "list", asks to "list all skills", asks "what skills do we have", or otherwise wants an inventory, do not route to one skill. List the curated James skill stack with one quick summary each.

Use this output shape:

```text
James skills:
- `skill-name` — quick summary.
```

Keep summaries short. Do not include plugin/system skills unless the user explicitly asks for installed non-curated skills too.

### Curated Skill Inventory

- `agy` — ask Gemini through the Antigravity CLI for a non-Claude second opinion, review or delegated codebase read.
- `ask-james` — dispatch broad or ambiguous work to the right curated skill.
- `babysit` — open the branch's PR if needed, watch it every minute, fix what breaks in up to 3 rounds, and merge when green.
- `cap` — verify, exact-stage, commit, and push intended work safely.
- `cap-pr` — verify, repair, auto-merge, and clean up intended work through a guarded GitHub pull request.
- `code-review` — harsh correctness, safety, test, and maintainability review, including `one` mode (single biggest issue) and `strict` mode (thermo-nuclear maintainability scrutiny).
- `codebase-design` — design deeper modules, cleaner interfaces, seams, adapters, and test surfaces.
- `constructive-criticism` — maximum-effort verified critique of any work product at any scale, producing a fix-ready report and handoff prompt.
- `dashboard-ui-ux` — build, critique, or polish dense production dashboards, admin panels, and analytics UIs.
- `fallow` — run read-only JS/TS structural analysis with Fallow.
- `feature-orchestrator` — coordinate whole-feature delivery through a canonical dependency graph, worker waves, integration, and final proof (packages the intake-grill, graph-plan, plan-grill, worker, integrator, and proof stages as references).
- `grill-me` — interview a plan or design until material decisions are clear, including docs mode to keep `CONTEXT.md`/ADRs current as decisions resolve.
- `git-repo-sync` — safely synchronize committed Git work between two computers.
- `handoff` — write or resume concise next-session project handoffs.
- `harsh-persona-review` — 15 persona agents really use the running app, verify what's broken, and publish an HTML report with fix options.
- `invariant-audit` — prevent and verify cross-layer feature failures across authority, gates, side effects, state, outputs, tests, packaging, and evidence claims.
- `issue-fix-strategy` — triage messy issues, findings, logs, screenshots, or diagnostics into a fix order.
- `james-voice` — write like James talks: plain, short and casual, in chat and in emails sent in his name.
- `launch-critical-sweep` — find confirmed P0/P1 blockers before launch.
- `playwright-ux-review` — run targeted route/claim reviews, named-flow reviews, or explicit broad launch audits with fresh browser evidence.
- `portrait-turnaround` — create a consistent 3x3 video-reference grid with six head angles and three expressions.
- `pp` — create, improve, or critique a copy-paste prompt without executing the underlying task.
- `progress` — discover one high-value non-conflicting product improvement, get one approval, then use direct bounded delivery or feature-orchestrator according to scope and risk.
- `prompt-action` — revalidate evidence and complete a scoped fix with proportionate proof.
- `prompt-read` — run an evidence-first, strictly read-only investigation before deciding whether to change anything.
- `prototype` — build disposable UI or logic experiments before real implementation.
- `prove-production-fix` — verify an explicitly authorized production fix through deployment and live evidence.
- `rar` — review and repair directly with recovered requirements, proportionate executable proof, persistent context, and independent review when warranted.
- `responsive-delegation` — keep the main chat available while independent delegated work runs with disjoint ownership and user-held approvals.
- `run-gauntlet` — build a controlled quality loop with independent builders, blind critics, and direct evidence against a named quality bar.
- `ripple` — diagnose one bug and sweep for sibling bugs (bug mode), or map the blast radius of a business/domain logic change (logic mode).
- `safe-feature-slice` — plan and execute risky or narrow feature slices safely, including `plan-only` mode for a planning-only dependency-ordered slice plan.
- `scene-turnaround` — create a consistent 2x2 environment grid from four inward-facing corner cameras.
- `short-form-video-ad` — plan, adapt, render, or quality-check short-form video ads through a storyboard-first workflow and controlled provider handoff.
- `seo-loop` — run evidence-gated MEASURE, ACT, REMEDIATE, OFFPAGE, or STRATEGY SEO work.
- `seo-offpage-execute` — explicitly execute one owner-approved queued external SEO action.
- `sentry-investigation` — investigate Sentry errors with narrow, read-first, secret-safe evidence.
- `skill-rev` — review skill repo changes and push/pull/sync installed skills with the repo.
- `sonnet-handoff` — coordinate an explicitly requested Claude/Sonnet coding handoff when that runtime is available.
- `systems-workflow-engineer` — research and model a complete web/software system, diagnose lifecycle gaps, and produce a traceable builder-ready delivery graph.
- `tdd-plan-grill` — stress-test a test-first or feature-orchestrator plan.
- `test-integrity` — build or fix a feature with agent-written rules and tests locked before the code, so the tests can't just suit it.
- `ui-ux-fix-sweep` — repair accepted UX findings in controlled, verified slices.
- `ux-persona-review` — run an evidence-backed read-only UX audit through 15 persona lenses.
- `write-goals` — draft or critique Codex `/goal` objectives.
- `wwh` — explain decisions, bugs, plans, or requests in simple who/what/when/where/how/why form.

## Operating Rule

Recommend exactly one next skill by default. If another route is genuinely defensible, list one alternative with a one-line tradeoff. Do not list a menu of every possible skill.

If the user only asked for advice, stop after the recommendation. If the user asked to proceed, continue with the recommended skill after giving the routing call.

## Main Routes

### Broad Feature Work

Use `systems-workflow-engineer` before feature execution when the user needs a whole product or operational system researched and specified end to end, wants an existing CRM/invoicing/workflow system diagnosed for lifecycle gaps, or needs a low-judgement builder plan grounded in one traceable contract.

Use `feature-orchestrator` when the user wants a complete feature, broad multi-slice fix, many agents coordinated, canonical `plans/<feature-slug>/plan.md`, or "keep going until complete" execution. For T1/T2 or cross-layer features, it invokes `invariant-audit prevent` during intake and `invariant-audit verify` during final proof.

Use `progress` when the product target still needs evidence-based discovery, active-work conflict checks, and one approval. It uses bounded direct delivery for one low-risk slice and `feature-orchestrator` for broad or high-risk work.

Use `safe-feature-slice` when the work is one narrow feature/fix or a small risky slice touching money, permissions, ownership, destructive actions, state transitions, webhooks, migrations, integrations, generated artifacts, delivery, retention, or customer-visible records. For T1/T2 or cross-layer work, it invokes invariant prevention before implementation and invariant verification before completion.

Use `safe-feature-slice` in `plan-only` mode when the user explicitly wants planning only and no implementation yet.

Use `invariant-audit` in `prevent` mode when the immediate task is to define the authoritative business/safety contract, side-effect gates, output parity, business keys, and semantic proof obligations before risky implementation. Use it in `verify` mode when the immediate task is a strictly read-only fixed-target audit of an already-built cross-layer feature.

### Decisions Before Work

Use `grill-me` in docs mode (also triggered by "grill with docs") when a codebase feature, refactor, product/design choice, or architecture decision needs material decisions clarified and the results should land in `CONTEXT.md`, an ADR, the canonical feature `plan.md`, or its optional `decisions.md`.

Use `grill-me` when the user wants to stress-test a plan or design, but no durable project docs need to be updated.

Use `feature-orchestrator`'s intake-grill stage (`references/stages/intake-grill.md`) when the only missing piece is the orchestrator's decision gate before graph planning.

Use the relevant `feature-orchestrator` stage reference when the ask is shaped like one pipeline stage of an in-flight feature: intake (`references/stages/intake-grill.md`), graph planning (`references/stages/graph-plan.md`), plan review (`references/stages/plan-grill.md`), worker execution (`references/worker-contract.md`), integration (`references/stages/integrator.md`), or final proof (`references/stages/proof.md`).

Use `codebase-design` when the task is mainly about module shape, architecture vocabulary, interface design, seam placement, adapters, or making code easier to test before implementation.

Use `prototype` when the next best step is a disposable UI or logic experiment to answer a design, state, data-shape, or workflow question before full implementation.

Use `dashboard-ui-ux` when the ask is dashboard, admin-panel, or analytics UI design, critique, or tactical polish — layout, tables, KPI cards, charts, sidebars, filters, or a mock-data dashboard proof. For whole-feature dashboard delivery, route to `feature-orchestrator` and apply `dashboard-ui-ux` as the UI standard.

Use `scene-turnaround` when the user wants a room, set, location, or environment shown from four spatially consistent corner viewpoints for image or video reference.

Use `short-form-video-ad` when the user wants a short-form ad concept, timed storyboard, video-generation package, Higgsfield handoff, placement adaptation, or creative QA.

### Issues, Reviews, And Bugs

Use `issue-fix-strategy` when the user has a messy issue list, review findings, UX complaints, logs, screenshots, failing tests, or tool diagnostics and wants plain-English priority, fix order, proof, and routing.

Use `playwright-ux-review` for a named route/visual claim (`TARGETED`), a named journey with recovery/postcondition proof (`FLOW`), or explicit every-route/full/launch coverage (`BROAD-LAUNCH`).

Use `code-review` when the user asks for general review, audit, merge readiness, harsh maintainability critique, branch/diff review, or implementation-plan review. It invokes `invariant-audit verify` as a specialist lane when a T1/T2 change crosses material boundaries.

Use `invariant-audit verify` directly when the central question is whether original scope, approved decisions, gates, side effects, state machines, generated outputs, delivery channels, tests, packaging, and completion claims agree end to end.

Use `run-gauntlet` when the user wants a controlled improvement loop with independent builders, fresh blind critics, and direct evidence against a named UI, UX, engineering, writing, or research quality bar.

Use `ripple` in bug mode when one concrete bug may imply sibling bugs nearby, or the user asks what else could break in the same pattern.

Use `ripple` in logic mode when a business/domain rule change may need to be applied consistently across the codebase.

Use `code-review` in `one` mode when the user wants only the single biggest confirmed issue, not a backlog.

Use `launch-critical-sweep` when the decision is go-live readiness or catastrophic launch risk.

### Finish, Handoff, And Skill Repo Work

Use `cap` when the user wants checks, exact staging, commit, push, deploy watch, or "finish this safely."

Use `cap-pr` when the user wants GitHub CI, review rules, or merge queues to gate a change before automatic merge and cleanup.

Use `babysit` when the user says "babysit" or wants an existing or new PR watched, fixed and merged without the full `cap-pr` scope, worktree and cleanup checks.

Use `handoff` when the user wants to wrap the session or create next-session continuity.

Use `write-goals` when the user wants a durable Codex `/goal` objective or needs to decide whether goal mode fits.

Use `pp` when the user wants a copy-paste prompt created, improved, or critiqued without carrying out its underlying task.

Use `skill-rev` when creating, editing, reviewing, publishing, or
public-safety-checking skills, pulling updates onto a device, or syncing
installed skills with the repo.

Use `sentry-investigation` when the user wants to investigate Sentry issues, production exceptions, stack traces, event IDs, error rates, or whether a suspected fix stopped an error.

Use `git-repo-sync` when manually or on a schedule synchronizing committed Git work between two computers while preserving uncommitted work.

## Output Shape

```text
Recommended: <skill>
Why: <one plain-English reason>
Use it now if: <trigger condition>
Do not use it if: <main counter-signal>
Also viable: <one alternative or "None">
```

## Dispatch Bias

- Prefer `issue-fix-strategy` before planning when the input is a pile of findings.
- Prefer `grill-me` in docs mode before graph planning when product/domain decisions need to survive the chat.
- Prefer `invariant-audit prevent` before implementation when a material rule crosses providers, persistence, state, outputs, delivery, retention, or proof harnesses.
- Prefer `feature-orchestrator` for whole-feature execution.
- Prefer `progress` before `feature-orchestrator` when the product target still needs discovery and one approval.
- Prefer `safe-feature-slice` for one risky slice.
- Prefer `invariant-audit verify` before completion when green local tests may not prove the full cross-layer contract.
- Prefer `cap` only after the work is ready to verify, commit, and push.
- Prefer discussion over action when the source evidence is too weak to route safely.
