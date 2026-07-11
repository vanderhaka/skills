# UI/UX Fix Sweep

`ui-ux-fix-sweep` drives an agent-led repair program for a web application: it inventories routes and critical flows, confirms browser-backed UX defects, fixes them in safe small slices, and proves the repaired experience.

It complements `ux-persona-review`. Use that published skill for the comprehensive evidence-led audit; use this one to turn confirmed evidence into verified fixes without asking a human to discover every issue manually.

The skill is deliberately conservative with data: unknown environments are production-like, resets/reseeds need a preserved snapshot or action-time approval, and provider, production, customer-visible, and destructive actions are outside its default authority.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/ui-ux-fix-sweep
```

Restart Codex after installing new skills.
