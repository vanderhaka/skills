# Repair Proof

Before marking a finding fixed, keep this evidence together:

1. Original repro route, actor, viewport, and safe starting state.
2. Protected existing behavior and the intentional user-visible change.
3. Focused regression test or equivalent executable guard.
4. Relevant repository checks, with unrelated baseline failures separated.
5. Fresh browser proof of the original scenario and affected responsive viewport.
6. Console/network/server evidence, including whether errors are new or pre-existing.
7. For mutations: pre-state, postcondition fresh read, and cleanup/rollback result.
8. Exact files and commit containing the fix.

Use a fresh final smoke pass for every route/flow changed by the sweep. Do not use an optimistic update, toast, or redirect as persistence proof.
