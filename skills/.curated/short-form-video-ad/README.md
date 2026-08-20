# Short-Form Video Ad

`short-form-video-ad` creates reviewable short-form ad storyboards and can hand approved shots to an available video provider.

It supports four modes:

- `plan` creates the brief, concepts, storyboard, prompts, platform notes, and approval gaps. This is the default.
- `adapt` changes an approved storyboard for another placement, duration, ratio, or locale.
- `render` sends approved shots to an available provider such as the official Higgsfield MCP server.
- `qa` checks a storyboard, generated shots, or a final export.

The skill keeps logos, exact copy, legal text, captions, CTA, and final brand cards outside generative video frames. Add these items with a deterministic compositor.

## Safety Boundary

The skill does not start a billable generation without explicit approval for the storyboard, provider, attempt count, and cost limit. It does not publish or launch an ad unless the user requests that separate action.

## Validate A Storyboard

```bash
python3 scripts/validate_storyboard.py references/example-storyboard.json
python3 scripts/test_validate_storyboard.py
```

## Higgsfield

Planning works without Higgsfield. Render mode uses only an official configured Higgsfield MCP server. It checks live model capabilities before it submits a shot.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/short-form-video-ad
```

Restart Codex after installing a new skill.
