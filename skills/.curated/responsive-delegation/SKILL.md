---
name: responsive-delegation
description: Keep the main chat available while delegating substantive, independent work. Use when parallel read-only scouting or disjoint implementation would materially help; do not use for tiny tasks or overlapping work.
---

# Responsive Delegation

Keep working in the main chat while agents handle independent work.

- Send focused, read-only scouts in parallel with `reasoning_effort: "low"` and `fork_turns: "none"`.
- Use `reasoning_effort: "medium"` for routine implementation and `"high"` for harder implementation.
- Give each agent one exact goal, clear ownership, forbidden actions, and expected evidence.
- Keep assignments disjoint; do not parallelize overlapping files or shared mutable resources.
- Tell leaf workers not to delegate.
- Bring the results together and independently verify material claims.
- Keep approvals and unresolved decisions with the user.
- Leave capacity idle when no substantive independent work exists.
