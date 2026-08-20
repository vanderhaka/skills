# QA Gates

Keep each gate independent. A later pass does not erase an earlier unknown state.

| Gate | Pass evidence | Failure state |
| --- | --- | --- |
| Brief | Required fields and material assumptions are clear. | `draft` |
| Claims | Each used claim has evidence or approval. | `claim-hold` |
| Rights | Each reference has approved paid-media and synthetic-editing rights where needed. | `rights-hold` |
| Storyboard | Timing, purpose, prompts, brand layers, and placement notes pass review. | `storyboard-revision` |
| Provider preflight | Model support, parameters, attempts, and budget are approved. | `render-blocked` |
| Generation | A terminal job produced downloadable media. | `generation-failed` |
| Shot acceptance | A person viewed and accepted the complete shot. | `shot-rejected` |
| Composition | Exact copy, logo, CTA, captions, disclaimer, and end card match approved assets. | `composition-revision` |
| Technical export | Duration, dimensions, streams, file size, and playback pass. | `qa-failed` |
| Platform | Current placement and disclosure checks pass. | `needs-platform-review` |
| Final watch | A named approver watched the full export. | `review` |

Use `ready-for-upload` only when every applicable gate passes. Use `published` only after a separate upload and live-placement check.
