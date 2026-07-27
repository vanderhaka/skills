# Structured HTML Output

When the selected tier requires or the user requests a report, compile one consistent, self-contained file at `plans/systems-workflow/<system-slug>/system-contract.html` after the canonical artifacts are final. HTML is mandatory at `FULL`, conditional at `STANDARD`, and optional at `LEAN`; whenever it is generated, this complete contract applies and it does not replace `contract.md` or `coverage.md`.

## Source and truth rules

- Compile only from the current canonical workspace. Do not introduce a requirement, status, decision, source claim, owner, deadline, or proof that is absent there.
- Treat `contract.md` as authoritative for IDs and required behaviour, `coverage.md` for status and traceability, `implementation-plan.md` plus builder packets for delivery order, and `verification.md` for observed evidence.
- Preserve uncertainty exactly. `MISSING`, `PARTIAL`, `CONTRADICTED`, `UNKNOWN`, `OUT_OF_SCOPE`, and `PROVEN` must not be softened by prose, colour, ordering, or omission.
- Regenerate the complete file after a canonical change. Never hand-correct only the HTML.
- Include a visible generated-at timestamp, mode, depth, system slug, report version, and list of canonical source files.
- Use project-relative source paths in the portable report. Do not expose user home paths or machine-specific workspace prefixes.

## File and runtime requirements

Produce one portable UTF-8 HTML5 file with:

- embedded CSS and any required inline SVG;
- no CDN, remote font, analytics, network request, external stylesheet, external script, iframe, or build step needed to read it;
- semantic landmarks (`header`, `nav`, `main`, `section`, `footer`), a single `h1`, and correctly nested headings;
- a skip link, visible keyboard focus, sufficient contrast, text labels in addition to colour, and meaningful table captions;
- a responsive layout that remains usable at 320 CSS pixels without page-level horizontal scrolling; wide tables may scroll inside labelled containers;
- print styles that preserve status labels, headings, table headers, URLs or source titles, and packet boundaries;
- no credentials, tokens, cookies, private keys, raw personal data, or sensitive provider payloads.

JavaScript is unnecessary for the core report. If used for optional navigation or disclosure controls, keep it inline, dependency-free, and progressively enhanced so all content is readable with scripting disabled.

## Fixed section order

Use these section IDs and this order. Render `none` for an empty required section rather than removing it.

1. `report-summary` — outcome, destination, mode, depth rationale, users, environments, jurisdictions, providers, sensitivity, generation metadata.
2. `coverage-scoreboard` — exact counts for every coverage status, exact counts for every decision status, a status legend, and totals reconciliation. Decision counts sit beside coverage counts, not below the fold: an unconfirmed assumption is as material as an unproven requirement.
3. `scope` — selected capabilities, terminal outcomes, explicit exclusions, constraints, proof required, and action authority.
4. `risks-decisions` — the full decision register, then the tier-appropriate seam record (thirteen-row ledger at `FULL`/`STANDARD`; applicable-seam notes at `LEAN`), then critical risks, deferrals, factual unknowns, and blockers, clearly distinguished. Lead the section with the `ASSUMED` decisions under a heading that says they were chosen on the reader's behalf and need confirming; a reader who opens the report and reads nothing else must still see what was assumed for them. Give every `DEC-*` its own anchor, its affected IDs as links, and its cost to reverse.
5. `applicability-research` — the twelve-dimension ledger at `FULL`/`STANDARD`, or the bounded applicability profile and applicable dimensions at `LEAN`, followed by the question register and source records at the selected depth.
6. `domain-model` — actors, permissions, entities, ownership, relationships, data boundaries, and external effects.
7. `lifecycles` — authoritative transition tables or flow descriptions, terminal states, recovery paths, closure-walk results, and any tier-required diagrams.
8. `flows` — every `FLOW-*`, including nominal, alternate, failure, retry, duplicate, timeout, cancellation, reversal, recovery, feedback, and operational-signal paths where applicable.
9. `requirements-invariants` — atomic `REQ-*` and `INV-*` records with acceptance thresholds, consequences, enforcement, and proof methods.
10. `coverage-ledger` — one row per in-scope requirement and invariant, with linked flows, states or transitions, sources, packet owner, implementation state, evidence status, evidence reference, proof method, and notes.
11. `delivery-plan` — dependency graph, waves, critical path, interfaces, migrations or rollout constraints, and packet readiness.
12. `builder-packets` — one bounded subsection per `PKT-*`, including outcome, ownership, dependencies, scope, preserve rules, steps, acceptance checks, proof obligation, and out-of-scope work.
13. `verification` — checks actually run, results, evidence-surface matrix, preserved-behaviour evidence, and unproven surfaces. Separate local, browser, deployment, production, provider, and policy evidence.
14. `residuals-next` — residual gaps or ranked diagnosis, first ready packet, blocked decisions, and exact next action.
15. `provenance` — canonical source list, generated-at timestamp, report version, and the statement: “Compiled view; contract.md and coverage.md remain authoritative.”

The sticky or top navigation links to all fifteen sections. On long reports, add a local table of contents inside `lifecycles`, `flows`, `builder-packets`, and `verification` when those sections have more than five records.

## Traceability and visual language

- Give every stable ID an HTML anchor using the exact lower-case ID, for example `id="req-004"`. Every reference to that ID links to its anchor.
- Use one status vocabulary and legend everywhere. Pair status colours with visible status text and a non-colour cue such as an icon or border pattern.
- Show source titles and direct URLs where allowed by the source record. Do not hide research provenance behind hover-only UI.
- Derive lifecycle visuals from the transition tables. Prefer accessible inline SVG with an adjacent text summary. When no renderer is available, show the Mermaid source in a labelled `pre` block beside the authoritative table and state that a rendered diagram was unavailable.
- Render the dependency graph as accessible inline SVG or a semantic ordered dependency list; never omit dependencies because graph tooling is unavailable.
- Put large tables in a focusable container with `role="region"`, an accessible label, and local horizontal scrolling.
- Make packet readiness, blockers, and proof obligations scannable without concealing their full text.

## Minimum document skeleton

Use this structure, extending it without renaming or reordering the required section IDs:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>System contract — SYSTEM_NAME</title>
  <style>/* embedded report styles */</style>
</head>
<body>
  <a class="skip-link" href="#main">Skip to report</a>
  <header><!-- identity, metadata, outcome --></header>
  <nav aria-label="Report sections"><!-- links to all required sections --></nav>
  <main id="main">
    <section id="report-summary"></section>
    <section id="coverage-scoreboard"></section>
    <section id="scope"></section>
    <section id="risks-decisions"></section>
    <section id="applicability-research"></section>
    <section id="domain-model"></section>
    <section id="lifecycles"></section>
    <section id="flows"></section>
    <section id="requirements-invariants"></section>
    <section id="coverage-ledger"></section>
    <section id="delivery-plan"></section>
    <section id="builder-packets"></section>
    <section id="verification"></section>
    <section id="residuals-next"></section>
    <section id="provenance"></section>
  </main>
  <footer><!-- authority statement and generated-at time --></footer>
</body>
</html>
```

## Validation before completion

Use two-pass finalisation. First compile a candidate, run the checks below, and record those results in `verification.md`. Then regenerate the final HTML from the updated canonical workspace and repeat the structural, reconciliation, local-open, secret-scan, and delivery-parity checks.

Record the final pass as one short entry keyed to the final file's generated-at timestamp — not a repeat of the candidate's results, just the file it applies to, the checks rerun, and their outcome. Compiling that single line into the next regeneration would loop forever, so the report's own provenance section is the one place allowed to name a verification entry that post-dates it. Without this line the shipped file is not the file whose validation was recorded, which would leave the report the only artifact here exempt from the skill's own evidence rule. If a final check fails, record the failure canonically and regenerate again.

Do not report the run complete until the final checks pass or the exact failure is named:

1. Recount statuses directly from `coverage.md`; confirm the scoreboard and completion response match.
2. Confirm every `REQ-*` and `INV-*` has exactly one coverage row and one HTML anchor.
2a. Confirm every `DEC-*` in `contract.md` appears in the report with its status, and that the `ASSUMED` set in the report matches the `ASSUMED` set in the completion response exactly. A decision present in the contract but absent from the report is the precise failure this report exists to prevent.
3. Confirm every referenced stable ID resolves to one canonical record and one internal HTML target.
4. Confirm all fifteen required section IDs exist once and in the fixed order.
5. Confirm every state table and any generated diagram describe the same `TRN-*` set and no non-terminal state is an unexplained dead end.
6. Confirm packets, dependencies, readiness, deferrals, and next action match `implementation-plan.md` and the packet files.
7. Confirm every evidence claim has a matching `verification.md` reference and named evidence surface.
8. Open the file locally with networking disabled; inspect desktop, 320-pixel responsive, keyboard, and print views.
9. Check for remote resource URLs in `src`, `href` resource attributes, CSS `url()`, and scripts. Research hyperlinks are allowed as ordinary `<a href>` links; executable or fetched dependencies are not.
10. Scan the final file for secrets and sensitive raw values.
11. If copied to a delivery directory, confirm the canonical and delivery files are byte-equivalent.

HTML existence or visual polish does not move any coverage row to `PROVEN`; only the declared proof method can do that.
