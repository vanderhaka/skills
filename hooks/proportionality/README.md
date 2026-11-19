# Proportionality Prompt Hook

This user-level Codex `UserPromptSubmit` hook adds a short implementation-depth
instruction only when a prompt looks like coding or software-delivery work.
It is deterministic, stateless, and fail-open. It does not log or rewrite the
prompt.

The three outcomes are:

- `BOUNDED`: a named low-risk change such as a typo or small spacing fix.
- `STANDARD`: the default for normal feature and bug work; this is the target
  level for most implementation.
- `FULL`: high-risk or genuinely broad work involving auth, permissions,
  security, money, data, migrations, providers, production, or whole-system
  scope.

Every outcome also ends with a nudge to radically simplify the implementation without losing quality.

Explicit user requirements and active repository rules always override the
classification.

## Install On This Machine

From the repository root:

```bash
python3 hooks/proportionality/install.py
```

The installer copies the runtime to
`$HOME/.codex/hooks/vanderhaka/proportionality.py` and idempotently adds only
its handler to `$HOME/.codex/hooks.json`, preserving other JSON hooks.

Start a new Codex task, open Hooks settings (or `/hooks` in the CLI), review
the command, and trust it. Codex intentionally does not let the installer
write hook trust state.

## Install On Another Machine

If the skills checkout already exists at the normal location:

```bash
git -C "$HOME/Desktop/Development/vanderhaka-skills" pull --ff-only origin main
python3 "$HOME/Desktop/Development/vanderhaka-skills/skills/.curated/skill-rev/scripts/sync_installed_skills.py" \
  --repo-root "$HOME/Desktop/Development/vanderhaka-skills"
python3 "$HOME/Desktop/Development/vanderhaka-skills/hooks/proportionality/install.py"
```

Otherwise:

```bash
git clone https://github.com/vanderhaka/skills.git "$HOME/Desktop/Development/vanderhaka-skills"
python3 "$HOME/Desktop/Development/vanderhaka-skills/skills/.curated/skill-rev/scripts/sync_installed_skills.py" \
  --repo-root "$HOME/Desktop/Development/vanderhaka-skills"
python3 "$HOME/Desktop/Development/vanderhaka-skills/hooks/proportionality/install.py"
```

Then start a new task and trust the hook as described above. Future updates can
use `skill-rev pull`; rerun this installer after hook runtime changes because
global hooks are deliberately not installed silently.
