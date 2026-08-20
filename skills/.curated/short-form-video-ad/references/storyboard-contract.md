# Storyboard Contract

Use `storyboard.json` as the source of truth. Generate human-readable review files from it.

## Required Top-Level Fields

- `schema_version`: Use `1.0`.
- `storyboard_id`: Use a stable, non-secret identifier.
- `status`: Use `draft`, `storyboard-approved`, `generation-in-progress`, `shots-reviewed`, `rendered`, `qa-passed`, or `ready-for-upload`.
- `concept`: Include `name`, `promise`, `hook`, and `narrative`.
- `master`: Include `ratio`, `width`, `height`, `fps`, and `duration_s`.
- `platforms`: List exact placement IDs such as `meta-reels`, `tiktok-in-feed`, and `youtube-shorts`.
- `claims`: List each claim and its evidence status.
- `rights`: List each referenced asset and its use status.
- `shots`: Use one entry for each timed shot.
- `approvals`: Record review gates. Do not store secrets or personal contact data.
- `open_questions`: List unresolved material decisions.

## Shot Fields

Each shot must include:

- `shot_id`;
- `start_s` and `end_s`;
- `purpose`;
- `source_strategy`: `supplied`, `commissioned`, `stock`, `generate`, or `motion-graphics`;
- `visual_action`;
- `framing_camera_motion`;
- `voiceover_dialogue`;
- `on_screen_text.exact_copy` and `on_screen_text.composition_only`;
- `sound`;
- `safe_zone_notes`;
- `required_rights`;
- `qa_intent`.

For `source_strategy: generate`, also include:

- `generation_spec.positive_prompt`;
- `generation_spec.negative_constraints`;
- `generation_spec.minimum_duration_s`;
- optional first-frame, last-frame, product, character, or style reference IDs.

## Timing Rules

- Start the first shot at `0`.
- Keep shots in time order.
- Do not use gaps or overlaps.
- Make the last `end_s` equal `master.duration_s`.
- Use no more than two decimal places unless the edit needs frame-level precision.

## Brand Layer Rule

Set `composition_only: true` when `exact_copy` is not empty. Do not ask a video model to render exact logos, prices, legal copy, CTA copy, captions, or a final brand card.

## Rights Rule

Every ID in `required_rights` must exist in the top-level `rights` list. Use `status: approved` before render. Use `unknown` or `blocked` to keep a storyboard draft without authorizing media generation.

## Claim Rule

Use `supported`, `substantiation-pending`, or `remove`. A pending or removed claim cannot support `ready-for-upload`.
