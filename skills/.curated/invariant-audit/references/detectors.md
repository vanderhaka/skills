# Detector Catalogue

Apply only detectors relevant to the feature. A detector signal is not a
finding until authority and source confirm the failure mechanism.

## GATE-001 — Safety-Gate Propagation

**Trigger:** new or changed side-effect path, provider client, cron/job, feature
flag, dry-run, auth boundary, or retention action.

**Inspect:** start at each side-effect sink and trace every reachable caller
backwards. List global gates, feature gates, authorization, ownership, and
disabled-path dependency initialization.

**Confirm a defect when:** a path can reach the sink while an applicable global
or local gate is disabled, or disabled/unauthorized execution initializes
provider, database, logging, or report work forbidden by contract.

**Required proof:** sink spy or boundary test proving zero initialization and
zero mutation under each disabled gate and unauthorized actor.

## ACK-001 — Target-Specific Side-Effect Acknowledgement

**Trigger:** email send, object upload/remove, payment, database RPC, webhook,
filesystem mutation, deployment, or another external action.

**Inspect:** provider response schema, exact target identity, success
acknowledgement, read-back support, timeout behavior, and already-completed
recovery.

**Confirm a defect when:** no exception, HTTP success, truthy data, or
`error === null` can permanently mark success without proving the exact target
changed.

**Required proof:** target-specific returned identity or independent read-back;
ambiguous responses must remain recoverable without false success or blind
replay.

## STATE-001 — Durable State-Machine Legality

**Trigger:** status columns, claims, leases, retries, retention, delivery,
workflow state, or immutable audit records.

**Inspect:** complete state set, legal transitions, claim ownership, expiry,
concurrency, idempotency, terminal immutability, partial failure, and ambiguous
completion.

**Confirm a defect when:** an illegal transition is reachable, a stale worker
can finalize, a terminal state can be changed, a retry can duplicate effects,
or a durable state can claim more certainty than external evidence.

**Required proof:** executable transition tests against the real state boundary
or disposable database, including lost claim, stale lease, duplicate request,
and ambiguous completion.

## CONTRACT-001 — Authority, Code, And Test Semantics

**Trigger:** formulas, thresholds, policy rules, business wording, public API,
spreadsheet behavior, or approved departures.

**Inspect:** original requirement, approved interpretation, implementation,
semantic output, and test oracle.

**Confirm a defect when:** code and tests agree with each other but disagree
with authority, or a lower-precedence artifact silently changes the outcome.

**Required proof:** example or execution demonstrating the required behavior,
not only the current formula or source string.

## COVERAGE-001 — Requirement Reachability

**Trigger:** broad scope, coverage matrix, handoff claiming completion, or
several required outputs.

**Inspect:** map each hard requirement to an implementation owner, call path,
user-visible or durable output, and test.

**Confirm a defect when:** a hard requirement has no reachable implementation,
is implemented only in another report/channel, or is silently omitted rather
than deferred.

**Required proof:** trace from trigger to required observable outcome.

## PARITY-001 — Canonical Result Across Outputs

**Trigger:** one calculation or classification appears in workbook, email, UI,
API, export, audit, or documentation.

**Inspect:** canonical source, version/digest, consumer inputs, missing channels,
and independent recalculation.

**Confirm a defect when:** required outputs discard, transform, or separately
recalculate the result without an approved reason.

**Required proof:** same structured result, version, or digest reaches every
required consumer; missing outputs are explicit deferrals.

## KEY-001 — Technical And Business Identity

**Trigger:** pagination, deduplication, persistence identity, delivery identity,
recipients, filenames, customer/account matching, or aggregate rows.

**Inspect:** provider row ID, database key, natural/business key, normalization,
uniqueness, and conflict rules.

**Confirm a defect when:** uniqueness of one identity is treated as proof of
another, allowing duplicates, collisions, overwrite, double counting, or wrong
targeting.

**Required proof:** generated duplicate/collision cases for every material key.

## HARNESS-001 — Executable Proof-Graph Coverage

**Trigger:** scripts, CLIs, migrations, generators, proof commands, config
files, or operational utilities.

**Inspect:** typecheck inclusion, package scripts, unit/integration tests, build
entry points, smoke execution, generated outputs, and worktree cleanliness.

**Confirm a defect when:** an advertised executable can drift or fail while
normal repository gates stay green.

**Required proof:** execute the command in a temporary location and include its
source in typecheck/test/build or document a real manual gate.

## ORACLE-001 — Tests That Cannot Detect The Failure

**Trigger:** green suite, source-string assertions, cached formula values,
heavy mocks, snapshots, diagnostic probes, or migration text checks.

**Inspect:** which production mutation would make the test fail, whether the
real boundary executes, and whether the assertion measures the required
outcome.

**Confirm a defect when:** realistic violating behavior survives because the
test only checks implementation text, cached data, call shape, or logs.

**Required proof:** counterexample or mutation that should fail the invariant;
classify the existing test with the oracle rubric.

## PRESENT-001 — Semantic Presentation Consistency

**Trigger:** status colors, labels, disabled states, blank/zero behavior,
conditional formatting, summaries, or user-facing warnings.

**Inspect:** machine state, stored state, displayed value, styling, wording, and
missing-data representation.

**Confirm a defect when:** `FAIL` looks like pass, unknown becomes zero, manual
looks automatic, disabled looks active, or the UI/artifact hides the operative
warning.

**Required proof:** parsed style/value assertions plus rendered inspection for
representative states.

## PKG-001 — Production Dependency Closure

**Trigger:** dependency change, new runtime import, server route, generator used
at runtime, or production install/build.

**Inspect:** import graph, `dependencies`, `devDependencies`, bundler behavior,
server externalization, and the actual production installation command.

**Confirm a defect when:** runtime code depends on a package absent from the
production closure and no proven bundling contract guarantees availability.

**Required proof:** production-equivalent clean install and build/start smoke.

## EVIDENCE-001 — Completion And Provider Claim Drift

**Trigger:** plan, handoff, README, release note, coverage matrix, migration or
deployment claim.

**Inspect:** exact claim, evidence type, command output, provider read-back,
environment, commit SHA, and date.

**Confirm a defect when:** wording upgrades local/source evidence into provider,
deployment, scheduling, production, or completeness proof.

**Required proof:** direct evidence for the exact level claimed, or qualified
wording that states the limitation.

## LIVE-001 — Activation And Authority Boundary

**Trigger:** cron/schedule, environment flag, migration application, recipient,
provider probe, deployment, deletion, or production configuration.

**Inspect:** committed config, deployed config, route presence, schedule,
enablement, recipient policy, and explicit user authority.

**Confirm a defect when:** code or verification crosses a live boundary without
authority, or documentation confuses available code with activated behavior.

**Required proof:** read-only configuration/deployment evidence when authorized;
otherwise classify `CANNOT VERIFY` rather than assuming inactive or active.
