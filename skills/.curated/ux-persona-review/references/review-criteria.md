# Review Criteria - Reference

What each persona evaluates on every page and interaction. All personas assess all
categories, but weight them differently based on their archetype.

---

## Category 1: Navigation & Flow

- Does clicking this take me where I expect?
- Is the current location clear (breadcrumbs, active nav state, URL)?
- Can I get back to where I was?
- Is the navigation structure learnable (consistent, predictable)?
- Are there dead ends (pages with no clear next action)?
- Do links/buttons that look the same behave the same?

---

## Category 2: Copy & Labels

- Do I understand what this button/link will do before I click it?
- Are labels specific ("Save Draft" vs "Save", "Delete Account" vs "Delete")?
- Are error messages helpful (what went wrong + how to fix it)?
- Is the tone consistent across the app?
- Is there jargon, abbreviations, or assumed knowledge?
- Are empty states helpful ("No items yet - create your first one")?

---

## Category 3: Forms & Input

- Is it clear what's required vs optional?
- Does validation happen at the right time (not too early, not too late)?
- Are error messages next to the field that caused them?
- Do inputs use the right type (email, phone, date picker vs text)?
- Is there smart defaulting (pre-filled values, remembered preferences)?
- Can I tab through the form in logical order?
- What happens if I submit with missing/wrong data?
- Is my data preserved if something goes wrong?

---

## Category 4: Visual & Layout

- Is there clear visual hierarchy (what should I look at first)?
- Is spacing consistent between similar elements?
- Are similar things styled consistently across pages?
- Is the layout stable (no jumping/shifting as things load)?
- Are loading states designed (skeleton, spinner) or absent?
- Are empty states designed or just blank?
- Does the page work at different viewport sizes?

---

## Category 5: Feedback & State

- Do I know when something is loading?
- Do I get confirmation when an action succeeds?
- Do I know when something fails and what to do about it?
- Is there visual feedback on hover/focus/active states?
- Can I tell what's clickable vs what's just text?
- Are disabled elements explained (why can't I click this)?

---

## Category 6: Trust & Safety

- Does this feel like a legitimate, maintained product?
- Are destructive actions guarded (confirm before delete)?
- Can I undo important actions?
- Is it clear what happens to my data?
- Are there any "this feels sketchy" moments?
- Is pricing/cost transparent where relevant?

---

## Category 7: Accessibility & Inclusion

- Can this be used with keyboard only?
- Are focus states visible?
- Do images/icons have text alternatives?
- Is text readable (size, contrast, line length)?
- Are interactive elements large enough to target?
- Does the page structure make sense without visual styling?

---

## Category 8: Gut Feel

Per-page and overall score, 1-5 scale:
- **1** - Broken or hostile. Actively frustrating.
- **2** - Functional but confusing. Required effort to figure out.
- **3** - Fine. Gets the job done but nothing special.
- **4** - Good. Mostly smooth, minor friction.
- **5** - Excellent. Intuitive, pleasant, would recommend.

Must include a one-sentence justification for every score.

---

## Finding Format

Every finding from every persona must follow this structure:

```text
| # | Page | Category | Finding | Severity | Persona Rationale |
```

**Severity levels:**
- **Blocker** - Cannot proceed. Feature is broken or missing entirely.
- **Critical** - Severely impairs usability. Most users would struggle.
- **High** - Noticeable friction. Slows users down or causes confusion.
- **Medium** - Minor friction. Experienced users work around it.
- **Low** - Polish issue. Noticed by perfectionists, ignored by most.

**Persona Rationale** - WHY this matters to this specific persona. Not generic.
"Confusing for elderly users" is generic. "Betty would be afraid to click this
because there's no way to undo it and she doesn't know what 'archive' means in
this context" is specific.
