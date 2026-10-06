# Global Codex instructions

These files are the versioned proposal for James's global Codex instructions.
`AGENTS.md` contains the general preferences and explicit conditional pointers.
Relative references resolve beside `AGENTS.md`.

| File | Read condition |
| --- | --- |
| `AGENTS.md` | Loaded as global instructions after installation. |
| [CODING_STANDARDS.md](CODING_STANDARDS.md) | Coding, technical review, software verification, releases, Figma/SwiftUI translation, or Supabase work. |
| [ACCESS.md](ACCESS.md) | Login, credential use, or required consent. |
| [DELEGATION.md](DELEGATION.md) | Substantial work or before spawning a subagent. |

[RESTRUCTURING.md](RESTRUCTURING.md) records the disposition of the original
instructions and the limits of the static review. It is human audit material.

This directory is separate from the repository root so personal instructions do
not become the instructions for maintaining the skills repository.

To use this proposal, review it against the current global instructions, back up
the existing files, and copy all four instruction files together to the Codex home
directory (normally `~/.codex`). Start a new chat to load the new global file.
Creating the PR does not install the proposal.

The design follows
[`writing-for-agents`](https://github.com/mattpocock/skills/blob/main/skills/productivity/writing-for-agents/SKILL.md)
and the official
[instruction discovery guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md#how-codex-discovers-guidance).
