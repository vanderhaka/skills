# ux-persona-review

`ux-persona-review` runs evidence-backed UX and usability audits through 15 user-persona lenses. It discovers routes, inspects the live UI, captures screenshots and interaction notes, then writes a prioritized `reports/ux-persona-review/UX-REVIEW.md`.

Use it when you want a persona review, UX persona review, usability audit, accessibility or mobile friction review, trust/conversion critique, end-to-end app walkthrough, or route-by-route UI critique with screenshots.

The skill is review-only by default: it does not edit code, mutate provider dashboards, submit live payments, send real messages, or turn missing credentials into fake UX defects.

Install:

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/ux-persona-review
```

Or with the installer helper:

```bash
python3 ~/.codex/skills/.system/skill-installer/scripts/install-skill-from-github.py \
  --repo vanderhaka/skills \
  --path skills/.curated/ux-persona-review
```

Restart Codex after installing new skills.
