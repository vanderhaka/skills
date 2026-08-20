---
name: short-form-video-ad
description: Plan, adapt, render, and quality-check short-form video ads for Meta Reels, TikTok, YouTube Shorts, and similar placements. Use for ad concepts, timed storyboards, shot lists, Higgsfield-ready generation requests, platform adaptations, or final creative QA. Default to plan mode. Never start a billable generation or publish an ad without explicit approval.
---

# Short-Form Video Ad

Create a reviewable video-ad package before you spend credits or generate media. Use one structured storyboard as the source of truth. Keep exact brand layers separate from generated scene footage.

## Modes

- `plan` is the default. It creates the brief, concept, timed storyboard, prompts, platform notes, and approval gaps. It does not call a media provider.
- `adapt` changes an approved storyboard for another placement, ratio, duration, or locale. It does not generate media unless the user also requests `render`.
- `render` sends approved shots to an available media provider and collects the results. It requires explicit approval for the provider, storyboard version, estimated cost, and intended attempts.
- `qa` checks a storyboard, source clips, or final export. It does not publish the ad.

If the user does not name a mode, use `plan`.

## Required Inputs

For `plan`, get or infer:

- objective and target audience;
- offer, proof, and exact CTA;
- target placements and duration;
- creative direction and tone;
- brand assets and fixed copy;
- claims and substantiation status;
- rights and consent status for each supplied asset or person.

Label a missing material fact as `OPEN`. Continue with a placeholder only when it cannot cause spend, rights misuse, or a false claim.

For `render`, also require:

- an approved storyboard ID and version;
- an allowed provider and model policy;
- a maximum credit or cost budget;
- the approved number of attempts per shot;
- confirmed rights for every reference asset;
- explicit approval to start billable generation.

Do not ask for secrets in a brief. Use the provider's configured MCP authentication.

## Plan Workflow

1. Normalize the brief.
2. Separate verified facts, claims, creative assumptions, and open questions.
3. Create at most three distinct concepts. Recommend one.
4. Build a timed `storyboard.json` with no shot gaps or overlaps.
5. Create a readable `storyboard.md` from the same content.
6. Add placement notes for each requested platform.
7. Add one generation request per generated shot.
8. Keep exact logos, copy, prices, legal text, captions, CTA, and the final brand card out of generation prompts.
9. Add these items later with deterministic composition.
10. Run `scripts/validate_storyboard.py`.
11. Stop at the storyboard approval gate.

Use [references/storyboard-contract.md](references/storyboard-contract.md) for the required structure. Use [references/platform-guide.md](references/platform-guide.md) for current placement guidance. Refresh a platform fact from its official source when it can affect eligibility.

## Render Workflow

1. Confirm the render approval fields.
2. Inspect the available Higgsfield MCP tools.
3. Use the provider's live model-exploration tool before you select a model or submit parameters.
4. Match each shot to a model that supports its ratio, duration, input assets, audio need, and motion controls.
5. Show the selected model, attempt count, and maximum cost or credits before submission.
6. Submit one representative shot first.
7. Record the provider job ID and correlation key.
8. Poll the existing job. Reconcile uncertain results before a retry.
9. Download and inspect the completed output.
10. Mark the shot `accepted`, `rejected`, or `needs_edit` with a reason.
11. Continue only when the representative shot passes.
12. Assemble exact brand layers outside the generative shot.
13. Stop with local deliverables unless the user separately requests upload or publication.

If Higgsfield MCP is not available, keep the storyboard valid and return `render_blocked: higgsfield_mcp_unavailable`. Do not replace it with an unofficial provider or hidden browser action.

Read [references/higgsfield-mcp.md](references/higgsfield-mcp.md) before the first Higgsfield render in a task.

## QA Workflow

For a storyboard:

- validate required fields and version;
- confirm shot timing has no gaps or overlaps;
- confirm every generated shot has a prompt and QA intent;
- confirm every reference asset has a rights entry;
- confirm exact brand text uses deterministic composition;
- confirm claims have evidence or a hold.

For a completed shot:

- view the full output with audio;
- check prompt adherence, continuity, anatomy, faces, product geometry, hands, lip sync, and artifacts;
- check for unintended text, logos, watermarks, unsafe content, or false product behavior;
- treat provider completion as `generated`, not `accepted`.

For a final export:

- check duration, dimensions, frame rate, video and audio streams, file size, and playback;
- preview with current safe-zone overlays for every target placement;
- check captions with sound off;
- confirm exact logo, copy, CTA, price, disclaimer, and end card;
- require a full human watch before `ready-for-upload`.

Use [references/qa-gates.md](references/qa-gates.md) for the gate states.

## Safety Rules

- Fail closed on unknown rights, consent, claims, or regulated-content review before rendering.
- Do not generate a real person's likeness or voice without explicit permission for synthetic editing and paid media.
- Do not fabricate testimonials, endorsements, product results, news footage, credentials, or before-and-after evidence.
- Use owned or licensed music that covers the target platform, territory, and paid use.
- Preserve provider provenance metadata.
- Add required AI-content disclosures for the platform and market.
- Do not upload, publish, launch, change spend, or change targeting without a separate explicit request.

## Output

Create a package with:

```text
video-ad/<project-id>/
├── brief.json
├── storyboard.json
├── storyboard.md
├── rights.json
├── platform-matrix.md
├── shots/
│   └── <shot-id>/generation.json
└── qa-report.md
```

Report one status:

- `storyboard-ready-for-review`
- `render-blocked`
- `generation-in-progress`
- `shots-ready-for-assembly`
- `qa-failed`
- `ready-for-upload`

Never use `published` without separate live publication evidence.
