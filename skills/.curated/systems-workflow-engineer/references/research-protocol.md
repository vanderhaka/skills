# Research Protocol

Use this protocol before fixing the system contract. Research establishes applicable requirements; it does not choose the product on the user's behalf.

Apply it at the recorded depth tier. `FULL` and `STANDARD` retain the twelve-row dimension ledger. At `LEAN`, use the applicability profile and question register, then record only materially applicable dimensions, requirements, and decisions in `contract.md`; keep source records only for external claims that materially set a requirement.

## 1. Build the applicability profile

Record:

- system category and business purpose;
- primary and secondary user groups;
- operating jurisdictions and currencies;
- money, tax, identity, health, or other regulated concerns;
- personal, confidential, or high-impact data;
- roles, tenants, and permission boundaries;
- external providers, protocols, and delivery channels;
- expected volume, latency, availability, and recovery needs;
- target environments, deployment model, and support model;
- selected capabilities and explicit exclusions.

An applicability change invalidates research that depended on the old profile.

## 2. Open a question register

Create one question for each completeness dimension that could affect behaviour. Label it:

- `FACT`: discoverable from project evidence or authoritative sources;
- `DECISION`: a material product or business choice;
- `ASSUMPTION`: a reversible working premise with a named validation point;
- `BLOCKER`: missing authority, access, or information that prevents a safe result.

Investigate `FACT` questions. Every `DECISION` question is immediately given a `DEC-*` ID and carried into the register in `contract.md` — the question register is working memory and does not survive the run, so a decision left only here is a decision lost. Present decisions with consequences and a recommended default; assume the default when it is safe and reversal is visible, recording the record as `ASSUMED` rather than asking the user to adjudicate routine matters.

## 3. Use the strongest available source

Prefer, in order:

1. applicable law, regulator, or government guidance;
2. maintained standards, specifications, and protocol RFCs;
3. official provider documentation and service contracts;
4. authoritative domain organisations;
5. project requirements and verified stakeholder decisions;
6. secondary material for discovery or comparison only.

For technical choices, use current primary documentation. For existing systems, distinguish stated intent from observed behaviour.

## 4. Keep a claim-level source record

For every material external requirement, record:

```text
SRC-ID:
Claim:
Source title and publisher:
Direct URL or project path:
Published or updated date, when available:
Retrieved date:
Applicability:
Contract effect:
Confidence: HIGH | MEDIUM | LOW
Conflicts or caveats:
```

One source can support several claims, but each claim must show its own applicability and contract effect. Preserve conflicting evidence until it is reconciled.

## 5. Apply freshness and reuse gates

Reuse research only when system category, scope, jurisdiction, providers, and material source versions remain compatible. Refresh it when any of those change, when a source is time-sensitive, or when the claim could reasonably have drifted.

Record `NOT_APPLICABLE` only with a short rationale. Record `UNKNOWN` when evidence is unavailable; never turn absence of evidence into a requirement.

## 6. Finish research with a requirement map

At `FULL` and `STANDARD`, open the map with the dimension ledger — one line per completeness dimension:

```text
DIM-01..DIM-12 | APPLICABLE or NOT_APPLICABLE | one-line rationale
```

At `LEAN`, omit the exhaustive table and start with a short scope rationale plus the dimensions that materially apply. For every recorded `APPLICABLE` dimension, list:

- externally sourced requirements;
- project-specific requirements;
- decisions the dimension forces, by `DEC-*` ID, including the ones you are assuming;
- assumptions and their validation points;
- exclusions or `NOT_APPLICABLE` rationale;
- risks and blockers.

An `APPLICABLE` dimension that lists requirements but no decisions is usually an incomplete sweep rather than a genuinely decision-free dimension. Re-read it against the decision seams in `contract-and-coverage.md` before accepting the empty result, then state plainly that it forces none.

Research is ready only when the map can drive the domain model without hidden policy choices.
