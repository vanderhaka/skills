---
name: seo-offpage-execute
description: Explicitly execute exactly one owner-approved external SEO queue action and record honest lifecycle evidence.
---

# SEO Off-Page Execute

Use this skill only when the user explicitly invokes it and approves one named queued external
SEO action in the current request. Discovery, scoring, drafting, and queue maintenance belong in
`seo-loop` OFFPAGE mode.

## Hard boundary

- Execute exactly one approved queue item.
- Never infer approval from an older message, tracker status, prepared draft, or business goal.
- Never buy a link, create an account, accept legal terms, publish private information, send
  bulk outreach, submit a disavow, or move money unless the user separately and explicitly
  authorizes that exact action at action time.
- Do not expose credentials, private provider payloads, customer data, or recovery material.
- `approved` is not `submitted`; `submitted` is not `live`; `live` is not verified unless an
  observed URL and link-attribute evidence exist.

## Execute

1. Read the target repository's `AGENTS.md`, SEO tracker, ledger, and current queue item.
2. Confirm the item is unique by `dedupeKey`, its destination remains retained and live, its
   relevance evidence is current, and its public business details are accurate.
3. Reconfirm that the user's current request names this item and authorizes its external action.
   Stop before mutation if the target, account, terms, price, or requested data differs.
4. Perform only that external action. Do not chain a second submission or outreach message.
5. Capture the allowlisted result: queue ID, provider target, action timestamp, returned public
   or non-secret receipt ID, lifecycle status, and any public resulting URL.
6. Update the queue and established SEO ledger. Use `submitted` when the provider accepted the
   action. Use `rejected` with the reason when it did not. Set `live` only after a later read-only
   observation verifies the resulting URL and link attribute.
7. Commit only the tracker and ledger evidence required by the target repository. Do not deploy
   website code unless the user separately requested a website change.

## Completion

Report the one attempted action, its exact lifecycle status, recorded proof, and any remaining
owner prerequisite. Never describe an approval or submission as an acquired backlink.
