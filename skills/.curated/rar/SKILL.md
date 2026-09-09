---
name: rar
description: Inspect and repair an authorized application journey directly, with clear requirements, proportionate executable verification, and a concise evidence record. Use for reviewing and fixing a named flow, feature, local release, or an explicitly requested whole-repository review; also supports review-only work.
---

# Direct review and repair

Complete ordinary review and repair directly with one agent. Verification is part of implementation: execute relevant checks and use the results to decide whether the requested behavior works. Do not add worker/reviewer stages or a final audit by default.

## Invocation and scope

- `/rar direct <target>` reviews and repairs the named flow or area and its relevant connected behavior.
- `/rar auto` explicitly requests a whole-repository review: inventory project-owned areas and work through them in priority order, retaining coverage and unfinished work in the record. Exclude generated and third-party files unless directly relevant.
- Without a mode, use `direct` with the target from the request or active conversation. If neither identifies the target, ask before starting.
- Review-only means inspect, run authorized safe checks, and record findings; do not change application code. Report completion of the review separately from unresolved repairs.
- Use independent review when explicitly requested or when a concrete risk warrants it: material money, authentication, customer-data or irreversible changes, or substantial uncertainty unresolved by direct verification. Merely touching these areas does not require an audit. For a requested full gauntlet, use the separate `blind-audit-loop` skill if available; a bounded independent check may be sufficient otherwise. Honor explicit limits on delegation and report unavailable review evidence honestly.

## Outcome and boundaries

Start from the user's requested journey and the repository's authoritative requirements. Preserve the existing architecture and unrelated behavior. Make the smallest maintainable changes that satisfy the contract. Do not turn this into a framework rewrite, a reporting product, or a general hardening project.

Respect the authorized environment and side effects. Local test data may be changed when the task authorizes it. Do not infer permission to deploy, push, send messages, change live customer data, or use external services from permission to repair local code. Use existing task and standing login authorization; recover setup and access through the available documented tools without exposing credentials. Ask only for materially ambiguous intent, an unresolved product decision, or essential information/access that cannot be recovered; continue work that does not depend on it. An explicitly excluded future enhancement is not an incomplete release requirement.

## 1. Establish the contract and baseline

Recover relevant information from the conversation, existing work record, repository instructions and requirements, source, and available runtime/provider evidence before asking the user to repeat it. Establish the following as relevant to the actual task, without turning them into a mandatory intake questionnaire:

- Correct repository, checkout/branch, existing changes, target users and journey, requested outcome, exclusions, and review-versus-repair scope.
- Authoritative intended behavior and acceptance conditions, including business rules, supported roles, valid inputs, and behavior to preserve. Existing code and tests describe current behavior; they do not alone authorize changing a business rule. Resolve material conflicting requirements before dependent edits.
- Connected screens, APIs, background jobs, storage and external handoffs that can affect the outcome; identify the authoritative source of state.
- Setup/start/test commands, relevant runtime and dependency versions, required configuration, appropriate existing account, and safe test data/environment. Inspect credential availability without copying secrets into the record.
- Verification needed for the requested result: relevant devices or layouts, success and failure/recovery cases, access restrictions, retries and durable-state checks. Distinguish available local proof from required deployed/provider proof.
- Existing authority for mutations, releases and cleanup, plus any essential missing resource or decision. Record a precise blocker and continue independent work; do not invent requirements or treat missing proof as a pass.

Make routine implementation choices within the established contract. Ask a concise question when essential intent or information remains ambiguous after discovery; do not make dependent changes while waiting. Read the project setup instructions and package/test commands before editing. Find the actual entry points and trace the named journey through its relevant UI, request handler, validation, state changes, and storage. Inspect enough adjacent code to understand the shared behavior a fix could affect. If a maintained code index is already available and required by the repository, use it; otherwise use focused searches and direct reads. Do not build new tooling solely to map a small application.

Reuse the designated repository work record, otherwise `docs/rar.md`; create one short Markdown record if absent. On resume, read its decisions, evidence and unfinished work, compare the current changes and requirements, and recheck only affected coverage. Preserve existing history and unresolved decisions rather than overwriting them. Keep the current scope, environment and next action clear. List each distinct requirement or closely related group, its planned proof, and its current state: pending, passed, failed, blocked, or decision-needed. This is a working checklist, not a ticketing system. Include the relevant success path, failure/recovery path, access boundary, and fresh-read/persistence behavior. Keep excluded items separate. Do not invent requirements to fill a template.

Run the available baseline checks. Start the local application and inspect the real UI when browser behavior is in scope. For each suspected defect, connect it to an explicit requirement and reproduce it with a focused test, request, or browser interaction where practical. Record the observable mismatch briefly. Avoid declaring a defect solely because the code looks unusual.

## 2. Repair the demonstrated behavior

Fix coherent related causes in small changes. Prefer existing patterns and dependencies. Preserve valid inputs, permissions, error handling, and unrelated interactions. Add an abstraction only when it removes concrete current duplication or is needed for correctness.

Before editing a shared state-changing path, identify what must remain true on both success and failure. Examples of questions to answer, when relevant to the supplied contract:

- Which documented identities may read or change each protected resource, and where is that enforced? Test rejected identities as well as permitted roles on both reads and writes. When untrusted strings select entries in an object or map, require explicit membership; inherited properties and incidental truthy values must not become valid identities or domain records.
- What input is accepted, and what happens when validation fails? For quantities that must be exact, check both accepted inputs and computed results at their representation boundaries. Reject an operation before committing if rounding, overflow, or truncation would change its intended effect.
- Does a failed multi-item operation leave partial state behind?
- Can an uncertain response or repeated submission repeat an effect?
- Does the UI reflect committed state and preserve enough input to recover from failure?
- What survives a reload or process restart, and which source is authoritative?

Use these questions to follow the actual journey; they do not authorize unrelated security, scaling, or infrastructure work. Keep unresolved product choices unchanged rather than silently selecting a new rule.

After each coherent repair, run the focused check that demonstrates the original mismatch is gone and verify the nearby behavior at risk. Update the short record with the result. Do not regenerate reports, calculate source hashes, or rerun every earlier check after a documentation-only update.

## 3. Verify the assembled journey

Before handing off, run the relevant existing test suite on the final application changes. Add focused regression tests for important repaired behavior that the existing suite does not cover. Test observable outcomes rather than matching the implementation's structure. Never weaken existing tests or alter the requirements to make the result pass.

Where browser behavior matters, exercise the real interface using the project's available browser tooling. Use normal controls for selections, dialogs, submission, cancellation, and correction after a failure. Observe the visible response. Check that the operation affected the intended objects, not merely that a toast appeared. Test the relevant success and recovery paths from the authoritative requirements.

For state-changing actions, compare the browser result with a fresh API or state read and, when durability is required, the persisted state after reload/restart. Check access restrictions at the server boundary when the user interface alone cannot prove them. If the contract requires safe retries, exercise an uncertain or repeated submission and check the number of effects, not just its response code.

Run a final combined smoke check of the requested journey after the last application edit. A previously passing check needs repeating only if a subsequent change could invalidate it. A documentation-only change does not invalidate application results. Do not start another checklist, self-scoring exercise, adversarial persona, or review round once required checks and any warranted independent review are complete.

Keep evidence proportional. Retain useful test commands/results and enough browser evidence to substantiate UI claims. Screenshots can show layout or visible state, but are not substitutes for behavior checks. Link existing logs or focused artifacts when useful; do not build an evidence database, hash manifest, decision-control application, or interactive HTML report.

## 4. Finish and report honestly

For repair work, stop when the authorized behavior is implemented, relevant checks pass on the current application, any warranted independent review is resolved, and no material in-scope blocker remains. For review-only work, finish when the scoped review and available checks are complete and findings and evidence gaps are reported; do not imply the application has been repaired. Do not keep polishing the record or discover unrelated work to extend the task. A clear external blocker may require a partial handoff; a self-imposed time target is not success.

Leave the designated work record with the requirements covered, repairs made, commands and observed outcomes, relevant evidence locations, and any genuine unfinished work. Avoid duplicated narratives and generated status machinery. If no product decision is pending, no decision controls are needed.

Give a concise final response: what works, what changed, what was tested, and any material limitation. Distinguish local proof from deployment or provider proof. Do not claim checks that were not executed. Do not claim a running service remains available after you have stopped it. Leave unrelated files and existing user work intact; commit or publish only when asked.
