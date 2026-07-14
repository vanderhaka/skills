# UX Principles

Use this reference for product-design critique after collecting fresh screenshots. It distills the user's supplied sources plus durable UX heuristics into inspection lenses. Do not quote these sources at length in final reports; cite the URLs when source grounding matters.

## Source Anchors

- Laws of UX: Cognitive Load: https://lawsofux.com/cognitive-load/
- Laws of UX: Design Principles for Reducing Cognitive Load: https://lawsofux.com/articles/2015/design-principles-for-reducing-cognitive-load/
- Julian Shapiro: Landing Pages: https://www.julian.com/guide/startup/landing-pages
- Nielsen Norman Group: 10 Usability Heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/
- Nielsen Norman Group: 5 Visual Design Principles in UX: https://www.nngroup.com/articles/principles-visual-design/
- W3C WAI: WCAG 2 at a Glance: https://www.w3.org/WAI/standards-guidelines/wcag/glance/
- GOV.UK Design Principles: https://www.gov.uk/guidance/government-design-principles
- GOV.UK Content Guidance: https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/tone-of-voice/meet-user-needs/
- GOV.UK Error Message Guidance: https://design-system.service.gov.uk/components/error-message/
- Microsoft Inclusive Design: https://inclusive.microsoft.design/

## Core Judgment

Good UI reduces the user's labor and confusion while increasing confidence, desire, and task momentum. A beautiful screen still fails if the user cannot quickly answer:

- What is this?
- Who is it for?
- What can I do here?
- Why does this matter to me?
- What should I do next?
- What will happen if I do it?

For product tools, replace "desire" with "task confidence": users should know where they are, what state the system is in, and how to complete or recover from the job at hand.

Run critique in this order:

1. User need and context
2. Route purpose and information architecture
3. Content clarity and terminology
4. Visual hierarchy and layout composition
5. Interaction, feedback, and control affordance
6. State handling and recovery
7. Accessibility and inclusion
8. Conversion, trust, and product credibility
9. Performance perception and operational polish

Do not let visual taste outrank task success, accessibility, or clarity.

## Do / Do Not Pairings

Use paired guidance so the critique is as sharp about failure modes as it is about remedies.

| Do | Do not |
| --- | --- |
| Start from the user's job and context. | Do not start from the component tree, database nouns, or what the team wants to show. |
| Make the route's primary purpose obvious from the title, first screen, and primary action. | Do not make users infer the page purpose from scattered cards, vague slogans, or nav labels. |
| Use familiar patterns unless a better pattern clearly serves the task. | Do not invent interaction patterns to make a common action feel novel. |
| Put the most important content and action first. | Do not bury the decision-critical detail below decoration, generic intro copy, or low-value metrics. |
| Use the user's language and explain necessary specialist terms. | Do not use internal jargon, vague business language, or unexplained abbreviations. |
| Make related things look related through proximity, alignment, and grouping. | Do not scatter related controls across headers, sidebars, drawers, and footers. |
| Create one clear primary focal point per screen or state. | Do not give equal visual weight to every card, metric, badge, CTA, and illustration. |
| Use imagery to show product value, workflow, result, use case, or proof. | Do not use attractive but unrelated imagery as a substitute for product clarity. |
| Keep CTAs specific and continuous with the promise or task. | Do not use vague CTAs like `Learn more`, `Submit`, or `Get started` when the consequence is unclear. |
| Show system status for loading, saving, success, failure, dirty, and selected states. | Do not leave users guessing whether an action worked, is still running, or failed silently. |
| Prevent errors with constraints, previews, defaults, and confirmation only where needed. | Do not rely on generic error messages after preventable mistakes. |
| Preserve user input and work through errors, reloads, navigation loops, and auth interruptions. | Do not clear forms, drafts, selections, or filters as punishment for an error. |
| Make error messages specific, close to the problem, and paired with a fix. | Do not say `Invalid`, `Forbidden`, `Something went wrong`, or show raw error codes without recovery. |
| Keep destructive and sensitive actions scoped, named, and recoverable. | Do not place delete, publish, billing, export, or role changes beside routine actions without consequence clarity. |
| Make permissions, ownership, live/draft state, and audience visible where they affect decisions. | Do not hide operational risk in tooltips, disabled buttons, or backend-only rules. |
| Design mobile as a task-specific layout. | Do not squeeze desktop tables, toolbars, and sidebars into a narrow viewport. |
| Ensure keyboard, screen reader, touch, low-vision, cognitive, and reduced-motion use are plausible. | Do not treat accessibility as color contrast and alt text only. |
| Use motion to clarify state, progress, or spatial relationship. | Do not animate atmosphere, decoration, or attention theft while users are reading or deciding. |
| Make search, filters, and sort state visible, reversible, and shareable when useful. | Do not make users clear everything blindly to recover from over-filtering or bad search scope. |
| Make empty states explain why there is no content and what to do next. | Do not show blank panels, dead tables, or generic "No data" messages. |
| Use notifications that match persistence needs. | Do not put durable information only in a disappearing toast. |
| Handle slow, failed, partial, stale, and offline states honestly. | Do not use skeletons, optimistic updates, or spinners to disguise uncertainty. |
| Define metrics with unit, window, denominator, freshness, and decision meaning. | Do not show chart junk, unlabeled axes, unexplained deltas, or vanity metrics without action. |
| Use design-system components and tokens consistently. | Do not create one-off styles, states, or icons unless the existing system cannot serve the task. |
| Make AI output editable, inspectable, source-aware, and explicitly committed by the user. | Do not let generated content mutate live state without preview, scope, undo, and provenance. |
| Label heuristic findings as expert inspection when user evidence is absent. | Do not present taste, guesses, or untested assumptions as proven user research. |
| Recommend concrete operations: remove, regroup, reorder, relabel, reweight, disclose, constrain, recover, substantiate, instrument. | Do not give generic advice like "clean it up", "make it pop", "improve UX", or "simplify" without naming the operation. |

## Route Purpose And Information Architecture

Every route should earn its existence.

Check:

- Does this page have one primary job or a clearly ordered set of jobs?
- Can the user tell where they are in the product or site?
- Does navigation reflect the user's mental model rather than internal teams, data models, or implementation nouns?
- Are routes grouped by task, object, or lifecycle stage consistently?
- Are breadcrumbs, tabs, sidebar groups, section headings, and URLs mutually reinforcing?
- Are duplicate routes or near-duplicate entry points creating uncertainty?
- Does the page reveal enough downstream context before asking for commitment?
- Are empty or unauthenticated states routing users toward the next useful action?

Failure patterns:

- a route is a dumping ground for unrelated settings, metrics, or actions
- global navigation and page headings use different names for the same concept
- primary flows are hidden behind generic labels like `Manage`, `Tools`, `More`, or `Resources`
- admin pages expose database structure instead of operational jobs
- public pages split a single user decision across too many loosely connected pages

## Content Design And UX Writing

Content is interface. Review text as task machinery, not decoration.

Check:

- Does the title say what the user can do or learn here?
- Is the most important information first?
- Are headings descriptive, frontloaded, and useful when skimmed alone?
- Is copy specific enough to remove doubt, but short enough to preserve momentum?
- Does the interface use the user's words instead of internal jargon?
- Are links and CTAs understandable out of context?
- Are requirements, constraints, prices, risks, and next steps explicit?
- Are tooltips used only for secondary clarification, not as a hiding place for required understanding?
- Does microcopy avoid vague words like `optimize`, `streamline`, `leverage`, `solution`, `powerful`, and `seamless` unless grounded in a concrete action or outcome?

Preferred fixes:

- replace slogans with product or task descriptions
- move critical caveats next to the action they affect
- frontload headings and button labels with the action or outcome
- remove duplicate paragraphs and repeated summaries
- turn dense prose into grouped facts, steps, or decision points

## Cognitive Load Review

Look for load that does not help the user's goal:

- too many equally weighted choices
- unclear grouping or scattered related controls
- decorative imagery, icons, animation, or cards that compete with the main task
- hidden options that make the visible set feel incomplete
- unfamiliar patterns where standard controls would work
- repeated copy that forces rereading instead of recognition
- abstract headings that do not describe the product, feature, or outcome
- forms that ask users to remember or re-enter known information
- icons without labels when the meaning is not universal

Preferred fixes:

- remove non-essential visual elements
- group related choices together
- expose a clear default or recommended path
- use familiar patterns and controls
- make hierarchy obvious through size, position, contrast, and proximity
- make copy specific and outcome-oriented
- offload memory with defaults, preserved values, previews, and inline state

## Usability Heuristic Review

Use these as a systematic pass after route screenshots and task attempts:

- `System status`: Does the interface show loading, saving, success, failure, current mode, selected object, and unsaved work quickly enough?
- `Real-world match`: Does language, order, and grouping match the user's domain and task sequence?
- `Control and freedom`: Can users undo, cancel, back out, change scope, and recover without losing work?
- `Consistency`: Do similar actions, icons, statuses, shortcuts, and layouts behave the same across routes?
- `Error prevention`: Does the UI prevent destructive, invalid, duplicate, or impossible actions before they happen?
- `Recognition`: Are options, selected filters, requirements, prior inputs, and next steps visible when needed?
- `Efficiency`: Are expert shortcuts, bulk actions, saved filters, keyboard paths, and defaults available without overwhelming novices?
- `Minimalism`: Does every visible unit of content compete for attention only when it has earned that attention?
- `Error recovery`: Are errors specific, plain-language, and paired with a clear fix?
- `Help`: Is help contextual, searchable, and close to the task when the task is complex?

## Landing Page Review

For marketing, homepage, product, and persona pages, audit the conversion narrative:

- `Audience`: Can the target visitor self-identify above the fold?
- `Product`: Does the hero say what is actually being sold, not just a slogan?
- `Outcome`: Is the benefit specific enough that the visitor can picture the result?
- `Hook`: Does the page create curiosity with a specific claim or answer a major objection?
- `Proof`: Does social proof support the claim without feeling generic?
- `CTA`: Is the CTA the natural next step in the hero's narrative?
- `Features`: Are features framed as value props, not capability lists?
- `Objections`: Does the page answer the doubts that would stop purchase or signup?
- `Images`: Do visuals show the product, workflow, result, use case, or quality?
- `Brevity`: If half the imagery and copy had to be removed, what would go first?

Common failures:

- premium aesthetics masking unclear product definition
- bento grids where every card competes for attention
- abstract architecture, gradients, or atmospheric images with no product/job connection
- CTAs that ask for commitment before the page explains why
- feature sections that do not tie back to the hero promise

## Conversion, Trust, And Persuasion

Conversion critique is not about making every page salesy. It is about whether the interface gives the user enough confidence to take the intended next step.

Check:

- Is the requested commitment proportional to the proof already provided?
- Does the page answer obvious objections before the CTA repeats?
- Are claims backed by product proof, customer proof, numbers, screenshots, demos, or credible specifics?
- Are risk reducers visible: pricing, privacy, cancellation, implementation effort, support, security, or what happens next?
- Do CTAs state the next meaningful step instead of vague commitment labels?
- Does the page avoid dark patterns, forced continuity, hidden costs, manipulative scarcity, or unclear consent?
- Are testimonials, logos, badges, and metrics connected to the claim they support?

Failure patterns:

- `Book a demo` appears as the first or only CTA before the product is understood
- impressive numbers are presented without context, denominator, or relevance
- pricing pages hide the decision-critical detail below generic cards
- enterprise language creates prestige but not comprehension
- trust badges are decorative while actual data/security questions remain unanswered

## App And Dashboard Review

For tools, admin panels, dashboards, editors, and workflows, audit repeated-use ergonomics:

- Is the primary job visible without hunting?
- Are destructive or irreversible actions guarded and recoverable?
- Are success, failure, pending, empty, and permission states explicit?
- Does the screen distinguish primary, secondary, and rare actions?
- Are dense tables scannable, sortable, filterable, and usable on mobile?
- Are labels written in the user's domain language rather than system internals?
- Can users recover from wrong turns without losing work?
- Does the page preserve context across navigation, reloads, and common loops?

Additional checks for operational tools:

- Are common actions one click closer than rare actions?
- Is the default view the most useful working view, not a database dump?
- Can users compare, filter, sort, search, and scan without losing orientation?
- Are roles, permissions, ownership, and audit history visible where decisions depend on them?
- Are batch operations guarded with clear scope previews?
- Does the UI distinguish draft, scheduled, live, archived, failed, and dirty states?
- Are admin-only or dangerous controls visually and semantically separated from routine work?

## Search, Filters, Tables, And Lists

Many product routes are only as good as their retrieval patterns.

Check:

- Is search scoped clearly, and can users tell what will be searched?
- Are filters visible, removable, shareable, and reflected in URL or persistent state where useful?
- Do sort order, default filters, pagination, and result count match the user's likely job?
- Are empty results different from empty system data?
- Can users recover from over-filtering without clearing everything blindly?
- Are bulk actions tied to a visible selection count and exact scope?
- Are table columns ordered by task importance rather than database shape?
- Are row actions discoverable without creating horizontal overflow or icon ambiguity?
- Does mobile provide a usable list/card transformation instead of a crushed table?
- Are loading, partial, stale, and permission-filtered results labeled honestly?

## Notifications, Toasts, Modals, And Drawers

Transient UI must respect attention and state.

Check:

- Does the user need the message later? If yes, a disappearing toast is not enough.
- Do success messages confirm what changed and where to find it?
- Do failure messages preserve context and provide a retry or next step?
- Are modals used only when interruption is justified?
- Can overlays be dismissed by predictable mouse, touch, keyboard, and escape paths?
- Does focus move into dialogs and return to the trigger when closed?
- Are drawers and side panels clearly tied to the object being edited?
- Do stacked overlays, sticky bars, and banners avoid trapping or obscuring critical actions?
- Are notifications grouped, prioritized, and actionable instead of becoming ambient noise?

## Forms, Onboarding, And Data Entry

Forms fail when users have to decode what is being asked, recover from avoidable errors, or re-enter known data.

Check:

- Is each question necessary for the next decision or transaction?
- Are labels persistent, specific, and programmatically associated with inputs?
- Is hint text visible before entry and separate from placeholder text?
- Are examples close to the field and formatted like real input?
- Are required and optional fields clear without making the user infer rules?
- Are inputs typed for the data's real nature: many numeric-looking identifiers are text, not numbers.
- Are errors inline, summarized when needed, specific, and written as a fix instruction?
- Does validation preserve both passing and failing answers?
- Does the form avoid asking for information already provided in the session?
- Is long data entry split by decision logic rather than arbitrary page count?

Good error messages:

- say what happened
- say where it happened
- say how to fix it
- use plain language
- avoid blame, jokes, codes, and generic `invalid` wording
- keep the user's entered value available for correction

## Destructive, Sensitive, And Permissioned Actions

Trust breaks when the UI hides consequences.

Check:

- Is the object, account, route, audience, or dataset affected by the action named explicitly?
- Is the scope previewed before bulk, publish, delete, demote, invite, export, billing, permission, or production actions?
- Does the confirmation explain reversibility, side effects, notifications, and recovery?
- Are dangerous actions visually and spatially separated from routine actions?
- Are disabled states explained when permissions, state, billing, or dependencies block an action?
- Is the last-admin, ownership-transfer, billing-change, and live-content risk guarded at the service layer and reflected in the UI?
- Does copy distinguish draft preview from public live state?
- Are audit history and actor identity available where accountability matters?

## Collaboration, Concurrency, And Multi-Device State

If more than one person or tab can touch the same object, review conflict behavior.

Check:

- Are other editors, stale data, locked records, pending approvals, and version history visible?
- Does the UI prevent silent overwrites?
- Can users compare versions or recover prior content?
- Are optimistic updates reconciled clearly when the server disagrees?
- Do multiple browser tabs, reloads, offline work, and session expiry preserve or explain state?
- Are timestamps, authors, and status changes meaningful to humans?

## Visual Hierarchy Review

Check each screenshot for:

- one obvious primary focal point
- clear reading/scanning order
- meaningful contrast between primary, secondary, and tertiary content
- whitespace that groups related content and separates unrelated content
- stable layout dimensions that prevent controls or labels from shifting
- text that fits its containers at desktop and mobile widths
- no incoherent overlap, clipping, or unreachable controls
- cards used for repeated items or contained tools, not nested section decoration

If the screen feels cluttered, name the competition precisely: which heading, visual, card, metric, CTA, nav item, or decoration is stealing attention from the primary task?

Use visual design principles explicitly:

- `Scale`: Are size differences used sparingly to signal rank?
- `Hierarchy`: Does the eye land on elements in the intended order?
- `Balance`: Does visual weight support the task instead of pulling attention to decoration?
- `Contrast`: Does contrast distinguish meaning and meet readability needs?
- `Gestalt`: Do proximity, similarity, common region, continuity, and figure-ground make relationships obvious?
- `Grid`: Are alignment, gutters, margins, and rhythm consistent enough that the interface feels intentional?
- `Typography`: Are line length, leading, weight, casing, and type scale appropriate for the density of the surface?
- `Color`: Does color encode meaning consistently and avoid being the only state indicator?
- `Iconography`: Are icons familiar, labeled when ambiguous, and visually consistent?

## Accessibility And Interaction Basics

Capture violations that materially affect use:

- missing or illogical headings and landmarks
- unlabeled controls or ambiguous icon-only actions
- weak visible focus or keyboard traps
- color-only state communication
- low contrast on text, controls, or disabled states
- tap targets too small or too close on mobile
- motion that distracts, blocks comprehension, or ignores reduced-motion expectations
- modals, menus, drawers, and popovers that cannot be dismissed predictably

Use WCAG's four principles as the minimum frame:

- `Perceivable`: content and controls can be seen, heard, or otherwise understood without losing meaning.
- `Operable`: everything important works by keyboard and other input modes, with enough time and no traps.
- `Understandable`: text, behavior, navigation, input requirements, and errors are predictable and clear.
- `Robust`: semantics and markup work with current and future assistive technologies.

Inclusive design adds a stronger lens:

- What exclusion would happen if the user is stressed, tired, rushed, distracted, low-vision, neurodivergent, using one hand, on a poor connection, using assistive tech, or unfamiliar with the domain?
- Which high-friction user would expose the design problem fastest?
- Can a fix for that user improve the experience for everyone?

## Responsive, Mobile, And Touch

Mobile review is not just "does it fit?"

Check:

- Is the primary job still visible and reachable on a 390px viewport?
- Are tap targets large enough and spaced well enough for touch?
- Do sticky bars, cookie banners, chat bubbles, keyboards, drawers, and browser chrome hide critical controls?
- Does the route preserve context when content stacks?
- Are tables, filters, timelines, editors, and dashboards transformed into usable mobile patterns instead of squeezed desktop layouts?
- Are images still informative after cropping or downscaling?
- Are long pages broken into meaningful sections with persistent orientation?
- Are hover-only affordances available through touch and keyboard paths?

## Motion, Media, And Imagery

Motion and imagery should reduce explanation or increase confidence. If they only add atmosphere, treat them as suspect.

Check:

- Does imagery show the product, workflow, result, use case, customer context, or quality?
- Does animation clarify cause/effect, progress, spatial relationship, or state transition?
- Does motion stop, respect reduced-motion preferences, and avoid competing with reading?
- Are videos and demos captioned, controllable, and valuable without audio?
- Do decorative images lengthen mobile pages or slow comprehension?
- Are charts, screenshots, and product mocks legible enough to support the claim?

## Performance And Perceived Speed

Performance is UX when it changes trust, comprehension, or completion.

Check:

- Does the first meaningful content appear quickly enough to orient the user?
- Are skeletons shaped like the content they replace?
- Does the UI show whether work is queued, processing, saved, failed, retrying, or complete?
- Are slow actions optimistic only when rollback is safe and visible?
- Are images and animations worth their load cost?
- Does the route avoid layout shift that moves the target under the user's pointer?
- Is there a graceful degraded state when data, network, auth, or third-party services fail?

## AI-Assisted And Automation Surfaces

For AI chat, assistants, generators, recommendations, imports, or automation:

- Is the system's capability boundary clear before the user relies on it?
- Does the UI distinguish draft, suggestion, generated, human-approved, published, and failed states?
- Are sources, assumptions, confidence, recency, and missing context visible when they affect trust?
- Can users preview, edit, undo, reject, retry, or compare generated output?
- Are long-running jobs cancellable or at least traceable?
- Are costs, quotas, model/provider failures, and privacy implications surfaced when relevant?
- Does the interaction avoid pretending certainty where the system is inferring?
- Are generated changes scoped so users can see exactly what will be mutated before committing?
- Are hallucination, prompt injection, stale context, and unsafe action risks mitigated in both UI and backend flow?

## Data Visualization And Metrics

For charts, dashboards, reports, and metric cards:

- Is the metric's definition, time window, unit, denominator, and freshness visible or discoverable?
- Does the chart type match the question: comparison, trend, distribution, composition, relationship, or status?
- Are axes, labels, legends, scales, and zero baselines honest and readable?
- Are colors meaningful, accessible, and consistent across charts?
- Can the user tell what changed, why it matters, and what action follows?
- Are empty, sparse, noisy, delayed, or partial data states explicit?
- Is the dashboard organized around decisions, not around every available metric?

## Design System And Brand Consistency

Consistency is not sameness. Reuse patterns where they reduce learning, and diverge only with a clear reason.

Check:

- Are components using the product's existing design system, tokens, spacing scale, icons, and states?
- Do primary, secondary, destructive, disabled, selected, and pending states mean the same thing everywhere?
- Are one-off components introducing avoidable new interaction rules?
- Does brand expression support the product category and audience?
- Is visual distinctiveness bought at the cost of accessibility, speed, or clarity?

## Localization, Internationalization, And Edge Context

Even if the product only ships in one language, the UI should not be brittle.

Check:

- Does layout survive longer labels, larger text, translated copy, and system font changes?
- Are dates, times, currencies, units, addresses, names, phone numbers, and pluralization displayed in user-appropriate formats?
- Is timezone context explicit where scheduling, publishing, analytics, or logs are involved?
- Does copy avoid idioms that would confuse users outside the assumed culture or domain?
- Are right-to-left, accent, emoji, and non-Latin text inputs preserved if the product plausibly receives them?
- Are legal, billing, and compliance claims region-specific when they need to be?

## Research, Evidence, And Measurement

Heuristic review is expert inspection, not user research. Label it honestly.

Use stronger evidence when available:

- analytics for abandonment, rage clicks, repeated errors, filter clears, and failed searches
- session replay or logs for dead ends and slow tasks
- support tickets and sales objections for trust and conversion gaps
- usability tests for unclear IA, task comprehension, and form failures
- A/B tests only when the hypothesis is clear and the risk is low enough

When evidence is absent, write `Expert heuristic finding` and state what user research would validate or refute it.

## Mode Playbooks

Use these shortcuts to focus the critique by route type.

### Public marketing or landing page

Primary question: Can a cold visitor understand, believe, and want the next step?

Must inspect: hero, CTA continuity, proof, objections, pricing/commitment, imagery relevance, mobile first viewport, footer trust links.

### Product app, admin panel, or workflow tool

Primary question: Can a returning user complete the core job repeatedly with confidence?

Must inspect: default view, navigation, dense data, primary action, filters/search, state clarity, recovery, permissions, keyboard/touch ergonomics.

### Editor, builder, or creative tool

Primary question: Can users create and modify without losing orientation or work?

Must inspect: canvas hierarchy, toolbar grouping, selected state, undo/redo, preview, save/publish states, destructive actions, responsive editing, empty canvas.

### Form, checkout, onboarding, or application flow

Primary question: Can users finish accurately with minimal anxiety and no avoidable re-entry?

Must inspect: question necessity, labels, progressive disclosure, validation, review step, payment/consent clarity, interruption recovery, confirmation.

### Dashboard, analytics, or reporting route

Primary question: Can users see what changed, why, and what to do next?

Must inspect: metric definitions, chart fit, filters, comparison baseline, freshness, drilldown, empty/partial data, decision framing.

### Content, docs, support, or resource route

Primary question: Can users find the answer quickly and trust it?

Must inspect: IA, search, headings, summaries, examples, scannability, update dates, related links, support escalation, mobile reading.

## Report Pressure

A strong critique should be specific enough to fix:

- Bad: "Hero feels cluttered."
- Good: "The hero gives equal weight to the headline, animated background, three metric pills, two CTAs, and a floating product mock. Remove the decorative background, make the product mock support the claim, and keep one primary CTA."

- Bad: "CTA copy could be better."
- Good: "`Request demo` appears before the page explains the product outcome. Use a CTA that continues the hero promise, then repeat the higher-commitment demo CTA after proof and objection handling."

- Bad: "Image doesn't fit."
- Good: "The Greek temple image signals prestige but not the AI workflow, target user, or product benefit. Replace it with a product state, before/after workflow, customer result, or domain-specific use case."

## Fix Direction Standards

Every recommendation should identify the design operation:

- `Remove`: delete decorative, duplicate, misleading, or low-value elements.
- `Regroup`: put related controls, copy, or evidence together.
- `Reorder`: move the most important task, explanation, or proof earlier.
- `Relabel`: replace vague or internal language with user-domain language.
- `Reweight`: adjust scale, contrast, color, spacing, or position to clarify priority.
- `Progressively disclose`: hide rare complexity behind an obvious path without hiding required understanding.
- `Constrain`: prevent impossible or dangerous inputs/actions.
- `Recover`: add undo, cancel, retry, draft preservation, or clearer error resolution.
- `Substantiate`: add proof, examples, product screenshots, metrics, or security details.
- `Instrument`: track confusing states, repeated errors, abandonment, or retry loops when the issue needs evidence after launch.
