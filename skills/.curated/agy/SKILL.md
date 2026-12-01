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

   Options: `--tier quick|deep` (see Models), `--model SLUG` to force one model, `--timeout 20m` (default 10m), `--continue <conversation id>` for a follow-up in the same conversation, `--allow-edits` only when James wants Gemini to change files, `--dry-run` to print the model it would pick and stop.
3. The answer prints to stdout. The model it picked and why, the conversation id, status and time print to stderr; keep the id if you may follow up.
4. Run it in the background (`run_in_background`) if it may take more than ~2 minutes. Several questions can run in parallel.

## Models

The wrapper picks the model itself. Pass `--tier deep` for work where better code is worth waiting for: making code faster, large clean-ups or refactors, and security checks. Pass `--tier quick` for everything else: bug fixes, questions, reviews and second opinions. Without `--tier` it reads the prompt: words like faster, optimise, refactor, clean up, migrate, security or thorough pick deep; anything else picks quick.

- **quick** uses Neon Low (`gemini-4-neon-low`). If a quick run fails for any reason other than sign-in, it tries once more on the deep model.
- **deep** uses Neon High (`gemini-4-neon-high`).
- If `agy models` no longer lists a model, the wrapper uses the next one on its list in `scripts/agy-ask.sh`. The model list is cached for a day in `~/.cache/agy-models.txt`.

Why: across 17 real tasks from open-source projects (1 Dec 2026: 8 bug fixes, 3 refactors, 3 speed-ups, 3 new algorithms with hidden tests), Neon Low and Neon High both got every one right without touching tests. Neon Low averaged about 3 minutes; Neon High took 3 to 4 times as long, but its code was a little better every time: faster (range parsing 50 ms against Neon Low's 126 ms and the maintainers' 280 ms), or a more thorough clean-up (it removed 645 lines of old-Python code where Neon Low removed 455 and left one leftover). Avoid `gemini-4-hydrogen-low` for anything security-sensitive: it was fastest but left a regex slowdown attack open in one of the bug fixes. `agy` also lists Claude models; don't use those, since the point is a non-Claude opinion.

## Notes from testing (agy 1.5.21)

- Stdin must be closed (`< /dev/null`); the wrapper does this.
- Read-only is enforced by agy, not just asked for: without `--allow-edits` the wrapper passes `--settings` with deny rules for `write_file(*)` and `command(*)` (deny beats every mode). Tested: Gemini could read files but its write and `touch` were blocked. It can still read anything, so don't point it at secrets.
- `--mode plan` gives empty or no output in headless runs; don't use it.
- `agentMode: "default"` is rejected; the default mode is `""`.
- Treat Gemini's answer as a second opinion, not proof: check its claims against the code before acting, and say which points you agree or disagree with.
