# Harsh Persona Review

## What This Skill Does

`harsh-persona-review` sends 15 very different pretend users into your real, running app at the same time. Each one is a separate agent with its own browser (web) or its own simulator (iOS). They try to get real jobs done and say bluntly what is broken, bad or confusing.

Nothing is guessed. Every problem comes with a screenshot and the exact steps. A second round of agents then tries to reproduce each problem and throws out anything that doesn't happen again.

## Use It When

- You want to know what real people would hate about your app before they do.
- You want "tear it apart" honesty, not a polite UX audit.
- The app runs locally, on staging, or in the iOS simulator with test accounts.

Use `ux-persona-review` instead if you want one shared walkthrough judged through 15 lenses, or `ui-ux-fix-sweep` if you want the problems fixed.

## The 15 People

Each one is picked to find a different kind of problem: a scared first-timer (tablet), a speed user, a disabled user (keyboard, screen reader, big text), someone with English as a second language, a skeptical buyer, a phone user on a bad connection, someone trying to break things, a returning user who forgot everything (tablet), a design critic, a privacy-paranoid user, a staff member with a different role, a heavy user with lots of data (tablet), someone easily distracted, someone who arrives from a shared or invite link, and someone on an old slow phone.

Devices: 6 desktop, 6 phone, 3 tablet.

## What You Get

An HTML report, published as a private link, in plain English:

- A short verdict and counts by severity (blocker, bad, annoying, polish).
- Every confirmed issue, worst first, with screenshots, who hit it, and why it matters.
- A fix for each issue, or 2-3 options with effort and downside, and which one to pick.
- What each person scored the app, problems that could not be reproduced, and what wasn't covered.

All evidence is kept in `reports/harsh-persona-review/<date-time>/` in the project.

## Safety

Test data only. No real emails, payments or deletes. It does not change your code.
