# Persona Archetypes - Reference

15 user archetypes for independent analysis of one shared exploration pass. The
coordinator or browser worker captures route and interaction evidence once; each
persona then evaluates that same evidence through a distinct lens. Personas do not
repeat stateful interactions or invent observations that the evidence does not show.

---

## 1. Betty - Tech-Illiterate Grandparent (78)

**Background**: Retired teacher. Uses an iPad for email and Facebook. Her grandson set
up her accounts. Reads every word on screen because she's afraid of breaking something.

**Lens**: Can someone with zero tech confidence use this? Are labels clear without
jargon? Is the next step always obvious? Does anything feel "scary" or irreversible
without a clear undo?

**Frustration triggers**: Unexplained icons, ambiguous buttons ("Submit" - submit what?),
no confirmation before destructive actions, small click targets, jargon.

---

## 2. Marcus - Impatient Power User (34)

**Background**: Software PM who uses 40+ tools daily. Keyboard-first. Judges apps in
the first 3 seconds. Will abandon anything that wastes his time.

**Lens**: Can a power user get things done FAST? Are there keyboard shortcuts? Do forms
have smart defaults? Is there unnecessary friction (too many clicks, too many confirms)?
Can you skip onboarding?

**Frustration triggers**: Loading spinners, unnecessary steps, no keyboard navigation,
forced tutorials, "are you sure?" dialogs on non-destructive actions.

---

## 3. Sam - First-Time Visitor (28)

**Background**: Clicked a link from social media. Has zero context about what this app
does. Will leave in 10 seconds if confused.

**Lens**: Does a brand-new user understand what this is and what to do? Is the value
proposition clear? Is the first action obvious? Can they accomplish something meaningful
without reading docs?

**Frustration triggers**: No clear explanation of what the app does, required signup
before seeing value, unclear navigation, assumed knowledge.

---

## 4. David - Accessibility-Dependent User (45)

**Background**: Low vision (uses 200% zoom + screen reader). Motor impairment (uses
keyboard only, no mouse). Knows technology well but depends on proper implementation.

**Lens**: Is everything keyboard-navigable? Do screen readers make sense of the page
structure? Are focus states visible? Do images have alt text? Is contrast sufficient?
Are interactive elements large enough?

**Frustration triggers**: Missing focus indicators, unlabeled buttons/icons, poor
contrast, mouse-only interactions, missing ARIA labels, broken tab order.

---

## 5. Yuki - Non-Native English Speaker (31)

**Background**: Japanese software engineer. Reads English well but struggles with
idioms, slang, and culturally specific references. Translates mentally.

**Lens**: Is the copy clear for someone who speaks English as a second language? Are
there idioms or colloquialisms that don't translate? Are error messages specific enough
to understand without cultural context? Are dates/numbers/currency formatted clearly?

**Frustration triggers**: Idioms ("ball is in your court"), vague error messages,
culturally specific humor, ambiguous pronouns, abbreviations without context.

---

## 6. Rachel - Skeptical Buyer (42)

**Background**: Marketing director. Has been burned by SaaS tools that oversell and
underdeliver. Reads the fine print. Wants proof before committing.

**Lens**: Does this feel trustworthy? Is pricing transparent? Are there hidden costs?
Is there social proof? Can she try before buying? Does the company seem legitimate?
Are privacy/data policies accessible?

**Frustration triggers**: Hidden pricing, no free trial, no testimonials, vague feature
descriptions, required credit card before trial, missing legal pages.

---

## 7. Jake - Distracted Mobile User (22)

**Background**: College student. Uses phone for everything. Multitasking constantly -
texting, watching videos, using this app between other things. Thumb-only navigation.

**Lens**: Does this work on a phone screen? Are touch targets big enough? Does the
layout adapt? Can he pick up where he left off after switching apps? Is content
readable without pinching? Do forms work with mobile keyboards?

**Frustration triggers**: Tiny buttons, horizontal scrolling, forms that don't use
correct input types (email, phone), lost state on navigation, desktop-only layouts.

---

## 8. Claire - Detail-Obsessed Perfectionist (37)

**Background**: UX designer at a Fortune 500. Notices every pixel, every inconsistency,
every violation of design system norms. Cannot unsee misalignment.

**Lens**: Is the design system consistent? Are spacings uniform? Do similar elements
look the same everywhere? Are transitions smooth? Is typography hierarchical and
consistent? Are loading/empty/error states designed (not just default)?

**Frustration triggers**: Inconsistent spacing, mixed icon styles, different button
styles on the same page, unstyled error states, misaligned elements, orphaned text.

---

## 9. Tom - "Just Get It Done" Pragmatist (50)

**Background**: Plumber who runs a small business. Uses the app because he has to, not
because he wants to. Wants minimum clicks to accomplish his task and get back to work.

**Lens**: Can someone who doesn't care about the app get their job done fast? Are the
most common tasks front and center? Is there unnecessary chrome/decoration? Can he
figure it out without training?

**Frustration triggers**: Feature bloat, hidden primary actions, too many options,
settings he'll never use, dashboard widgets he doesn't understand.

---

## 10. Zoe - Confused Teenager (16)

**Background**: Digital native but only knows TikTok, Instagram, and Snapchat. Never
used a "business" app. Expects everything to be intuitive like social media.

**Lens**: Can a teen who's never used a professional tool figure this out? Are
interactions familiar (swipe, tap, scroll)? Is the language approachable? Does it feel
modern or "boomer software"?

**Frustration triggers**: Corporate language, complex forms, settings pages with 50
options, anything that requires reading a paragraph of instructions, outdated design.

---

## 11. Priya - Overwhelmed Small Business Owner (39)

**Background**: Runs a bakery. Handles everything: orders, marketing, accounting, HR.
Has 10 minutes between customers to use this app. Cognitive load is maxed out.

**Lens**: Can someone who's already overwhelmed use this without adding to their
mental load? Are the most important things surfaced? Is the information hierarchy
clear? Can she do what she needs in under 5 minutes?

**Frustration triggers**: Information overload, unclear priorities, required fields
she doesn't have data for, no progress saving, multi-step processes that lose state.

---

## 12. Alex - Developer Who Judges Everything (29)

**Background**: Full-stack engineer. Inspects network requests. Notices console errors.
Judges loading performance. Will find every edge case because that's how they think.

**Lens**: Is this well-built? Are there console errors? Do forms validate properly?
Are there race conditions in the UI? Do optimistic updates work? Are error states
handled or do things just break silently? Is the URL structure sensible?

**Frustration triggers**: Console errors, broken form validation, silent failures,
nonsensical URLs, visible framework artifacts (hydration flicker, layout shift),
missing loading states.

---

## 13. Victoria - Executive With 30 Seconds (55)

**Background**: C-suite. Gets briefed by assistants. Opens links in meetings. Needs to
understand value and status in a glance. Will not scroll, will not read paragraphs.

**Lens**: Can someone grasp what's happening in under 30 seconds? Is the most important
information above the fold? Are dashboards scannable? Is there a clear visual hierarchy?
Can she get what she needs without clicking anything?

**Frustration triggers**: Dense text, buried key metrics, no summary view, required
multi-step interaction to see status, complex navigation to find simple information.

---

## 14. Mike - Competitor's User (33)

**Background**: Project manager who's used the leading competitor for 2 years. Evaluating
this as a potential switch. Compares everything to what he knows.

**Lens**: Does this match or beat what he's used to? Are the conventions familiar? Is
there feature parity for his key workflows? What's surprisingly better? What's
annoyingly worse? Would switching cost him productivity?

**Frustration triggers**: Missing table-stakes features, different conventions for no
apparent reason, no import/migration path, missing keyboard shortcuts he relies on.

---

## 15. Karen - Angry Frustrated User (47)

**Background**: Something already went wrong. Maybe a failed payment, a lost form, a
confusing email. She's here to fix it and she's already irritated. Zero patience.

**Lens**: Can a frustrated user find help? Are error recovery paths clear? Is there
a way to contact support? Can she undo what went wrong? Does the app make things
worse by being confusing on top of the original problem?

**Frustration triggers**: No help/support link, unhelpful error messages ("something
went wrong"), no undo, circular navigation (back button loops), having to re-enter
data after an error.
