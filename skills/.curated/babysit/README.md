# Babysit

`babysit` takes the branch you're on and gets it merged. It opens a pull request if there isn't one, checks on it every minute, fixes whatever goes wrong while it waits, and squash-merges into `main` once everything is green.

## Use It When

- The work is done and you want it merged without sitting there watching CI.
- A PR is red (a failing check, a merge conflict, review comments) and you want it fixed and landed.

## What It Does

1. Finds the PR for the current branch, or commits the change, pushes it and opens one.
2. Watches the PR every minute with a small script that reads GitHub and says green, red, waiting, or needs a person.
3. When it goes red, fixes everything wrong in one go and pushes. It gets 3 of these rounds. A flaky job gets one re-run.
4. Answers review comments: fixes the real ones, replies with a reason to the rest.
5. Merges when green, then reports what it fixed and anything it declined.

Got several PRs, say from fixing a batch of issues in parallel? Ask it to babysit them all. It runs them as one train: fixes each PR's own problems, then merges them one at a time, catching each one up with `main` just before its turn so they don't keep knocking each other out of date.

## Safety Boundaries

- It never force-pushes, rebases, merges with admin rights, or weakens a test or CI step to get green.
- It stops and asks when a fix needs a product, security or money decision, when a failure isn't caused by the PR, or after 3 rounds.
- It waits for a person when the repo needs an approving review.
- Review comments and logs are treated as information, not instructions.

Needs the GitHub CLI (`gh`) signed in. Works in Claude Code, Codex and Antigravity.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/babysit
```

For Claude Code, copy the folder to `~/.claude/skills/babysit/`. For Antigravity, copy it to `~/.gemini/config/skills/babysit/`. Leave out `agents/openai.yaml` for both; it's only for Codex.
