---
name: agy
description: Ask Google's Gemini models through the Antigravity CLI (agy) on James's own Google account, for a second opinion, an independent review, research, or a delegated read of a codebase. Use when James says "agy", "Antigravity", "ask Gemini", "get Gemini's take", "second opinion from Gemini", or wants a non-Claude model to check work.
---

# agy: ask Gemini through Antigravity

Runs the official Antigravity CLI (`agy`) headless on James's signed-in Google account, so it uses his Antigravity plan, not a paid API key.

Allowed by Google's terms since 1 Dec 2026: Section 6 of https://antigravity.google/terms permits running the **unmodified** harness through its supported interfaces, including headless `agy -p` called from another harness. Still not allowed: pulling out its OAuth tokens, using it as a raw model proxy, or sharing the account. So only ever run the `agy` binary; never read `~/.gemini/oauth_creds.json` or call Google's endpoints directly. If a run fails with an auth or "disabled for violation" error, stop and tell James.

## How to ask

1. Write the prompt to a file in the scratchpad. Give Gemini everything it needs: the goal, the files or diff to look at, and the shape of answer you want. It can read files in the folder it runs in, so point at paths rather than pasting large files.
2. Run the wrapper from the repo you want it to see:

   ```bash
   ~/.claude/skills/agy/scripts/agy-ask.sh --dir /path/to/repo /path/to/prompt.md
   ```

   Options: `--model SLUG` (default `gemini-4-neon-low`), `--timeout 20m` (default 10m), `--continue <conversation id>` for a follow-up in the same conversation, `--allow-edits` only when James wants Gemini to change files.
3. The answer prints to stdout. The conversation id, status and time print to stderr; keep the id if you may follow up.
4. Run it in the background (`run_in_background`) if it may take more than ~2 minutes. Several questions can run in parallel.

## Models

The list changes often, so run `agy models` when the default fails with "not recognized". Gemini 4 Neon, Carbon and Hydrogen each come in low/medium/high (some xhigh). Default is Neon Low: on 8 real bugs from open-source projects (1 Dec 2026) it fixed all 8 correctly with small, focused changes, averaging about 2 minutes. Use `gemini-4-neon-high` for slow, thorough reviews (also 8/8, about 9 minutes). Avoid `gemini-4-hydrogen-low` for anything security-sensitive: it was fastest but left a regex slowdown attack open in one of the 8. `agy` also lists Claude models; don't use those, since the point is a non-Claude opinion.

## Notes from testing (agy 1.5.21)

- Stdin must be closed (`< /dev/null`); the wrapper does this.
- Read-only is enforced by agy, not just asked for: without `--allow-edits` the wrapper passes `--settings` with deny rules for `write_file(*)` and `command(*)` (deny beats every mode). Tested: Gemini could read files but its write and `touch` were blocked. It can still read anything, so don't point it at secrets.
- `--mode plan` gives empty or no output in headless runs; don't use it.
- `agentMode: "default"` is rejected; the default mode is `""`.
- Treat Gemini's answer as a second opinion, not proof: check its claims against the code before acting, and say which points you agree or disagree with.
