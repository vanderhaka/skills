# Global Codex instructions

This directory versions James's personal Codex instructions separately from the
instructions for maintaining the skills repository. The PR proposes the profile;
it does not install it.

| File | Purpose |
| --- | --- |
| [AGENTS.template.md](AGENTS.template.md) | Entry template; installed as `AGENTS.md`. |
| [CODING_STANDARDS.md](CODING_STANDARDS.md) | Implementation, verification, completion, and technical skill scope. |
| [ACCESS.md](ACCESS.md) | Standing login permission, account selection, and required consent. |
| [DELEGATION.md](DELEGATION.md) | Team size, ownership, brief content, and model choices. |

The template uses a filename Codex does not automatically discover, so reviewing
it inside this directory does not activate the profile. Installation copies it
to `AGENTS.md` in Codex home. Its read conditions are authoritative: reference
files are read from `$CODEX_HOME` when set, otherwise `~/.codex`, independent of
the task's working directory. No hooks or fallback filename configuration is
needed. `README.md` and [RESTRUCTURING.md](RESTRUCTURING.md) are human guidance.

## Install after review

Review the four instruction files against their destination files in your
Codex home directory. An existing `AGENTS.override.md` takes precedence over
`AGENTS.md`; account for it when adopting this profile.

From the repository root, back up the existing files and copy the references
before the global file:

```sh
(
set -eu
codex_instructions_dir="${CODEX_HOME:-$HOME/.codex}"
mkdir -p "$codex_instructions_dir"
codex_instructions_backup="$(mktemp -d "$codex_instructions_dir/instructions-backup.XXXXXX")"
for instruction_file in AGENTS.md CODING_STANDARDS.md ACCESS.md DELEGATION.md; do
  if [ -e "$codex_instructions_dir/$instruction_file" ]; then
    cp -p "$codex_instructions_dir/$instruction_file" "$codex_instructions_backup/"
  fi
done
cp instructions/codex/CODING_STANDARDS.md instructions/codex/ACCESS.md \
  instructions/codex/DELEGATION.md "$codex_instructions_dir/"
cp instructions/codex/AGENTS.template.md "$codex_instructions_dir/AGENTS.md"
)
```

Start a new chat so Codex loads the new global file. Ask it to describe which
reference it would read for a code review, required sign-in, and substantial
delegation. Compare its answers with the conditions in `AGENTS.md`.

The restructuring follows
[`writing-for-agents`](https://github.com/mattpocock/skills/blob/main/skills/productivity/writing-for-agents/SKILL.md)
and the official
[instruction discovery guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md#how-codex-discovers-guidance).
