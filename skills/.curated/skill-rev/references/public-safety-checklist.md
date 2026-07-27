# Public Safety Checklist

Use this checklist before publishing this skills repository or moving a local
skill into it.

## Blockers

Do not publish files containing:

- API keys, tokens, cookies, private keys, recovery codes, or webhook secrets.
- `.env` values or screenshots of provider dashboards.
- Internal URLs, bypass URLs, deployment protection secrets, or private webhook endpoints.
- Client/customer names, emails, addresses, invoices, order details, or private business workflows unless already intended for public release.
- Instructions that let a stranger mutate a live provider account, database, payment flow, or deployment.

## Scrub Or Generalize

Replace:

- Absolute local paths with `$HOME`, `<repo>`, or repo-relative paths.
- Private GitHub owners and repo names with placeholders unless the repo is public and relevant.
- Project-specific rules with reusable decision rules.
- Live provider object IDs with fake examples.

## Keep

Keep general workflow logic, validation commands, public documentation links,
reusable credential-free scripts, and synthetic examples.

## Final Check

From the repo root:

```bash
python3 scripts/validate_skills.py
python3 skills/.curated/skill-rev/scripts/audit_skill_repo.py .
git status --short
```
