# Skill Authoring

Use this reference when creating, restructuring, or converting a skill before
the normal Pre-Push Review.

## Package Shape

Publish ready skills under `skills/.curated/<skill-name>/`. Keep drafts or
risky experiments under `skills/.experimental/`, and keep templates outside
installable skill folders.

A curated package contains:

```text
skill-name/
├── SKILL.md
├── README.md
├── agents/openai.yaml
├── scripts/       # only when deterministic helpers are needed
├── references/    # only for longer instructions loaded on demand
└── assets/        # only when generated output uses them
```

## Authoring Flow

1. Read the target `SKILL.md` and only its directly relevant resources.
2. Make the folder name, frontmatter `name`, and install path agree.
3. Choose invocation before writing metadata:
   - Model-invoked skills need a trigger-rich `description`.
   - Explicit-only skills need a concise description and
     `policy.allow_implicit_invocation: false` in `agents/openai.yaml`.
   - Reject unsupported `disable-model-invocation` frontmatter.
4. Keep `SKILL.md` focused and under 500 lines when practical. Move long
   details into one-level `references/` files and link them from `SKILL.md`.
5. Add a plain-English `README.md` covering purpose, triggers, and install.
6. Add scripts or assets only when the workflow uses them. Test deterministic
   scripts or a representative sample.
7. For local/private conversions, keep reusable workflow logic but remove
   client data, private paths, account IDs, internal URLs, credentials, and
   live-system mutation instructions. Apply
   [`public-safety-checklist.md`](public-safety-checklist.md).
8. Add the curated skill exactly once to the root README and `ask-james`
   inventory.
9. Include this install pattern and tell the user to restart Codex:

```bash
$skill-installer install https://github.com/<owner>/<repo>/tree/main/skills/.curated/<skill-name>
```

Use the smallest public package that fully supports the skill. Do not bulk-copy
local skill directories into a public repository without reviewing each one.
