# Project instructions

## Code Review Rules

<!-- fleet:review-rules:start -->
These repos are run by one or two staff, not a team. Flag only serious issues: security or access holes, wrong money, lost or wrong data, messages sent to the wrong person, broken core flows, and runaway paid usage. If there is nothing serious, say so in one line.

Do not flag:

- The standard `vanderhaka/pr-reviewers` caller workflow (`.github/workflows/pr-review.yml`), including its `@main` ref and the secrets it passes. It is shared on purpose.
- A CI job that is path-filtered or otherwise bounded, has `timeout-minutes`, runs on `ubuntu-latest` and triggers only on pull requests or pushes to main.
- A fixed, small number of reads per signed-in page view.
- Routes guarded by `CRON_SECRET` or an operator session.
- Two staff editing the same record within seconds, a value changing between a preview and its confirm, or data far beyond real use.
- Style, imports, naming and other rules that don't change behaviour.

Do flag:

- Races that affect money, accounting records, or whether a notification or email is delivered.
- Public endpoints with no rate limit or cap on the paid calls they can trigger.

Any lines in this section outside this block are specific to this repo and add to these rules. This block is written by `fleet-sync.py` in `vanderhaka/pr-reviewers`; change it there, not here.
<!-- fleet:review-rules:end -->

Flag these cost risks as P1 and name the limit you expect:

- New or increased recurring or repeated work that calls a paid service (Supabase, OpenAI, Anthropic, Stripe, Resend, Vercel functions or any other API): polling, timers, retries, queues, webhooks, loops, one-off batches that fan out into many calls, or a cron or schedule that is added or runs more often, without a clear limit on how often or how many times it runs.
- A request handler (API route, server action, webhook or public endpoint) whose change adds paid calls per request, fans out into many calls, or removes or raises a rate limit, retry cap, timeout or budget check.
- Unbounded billable work inside a single paid call, such as no cap on AI output tokens, unbounded input size, or unpaginated large queries.
- A caching or routing change that turns cached responses into uncached paid work or multiplies requests.
- A GitHub Actions change that adds triggers, schedules, jobs, steps or matrix entries, moves jobs to a more expensive runner (macOS, Windows or larger runners), or makes jobs much longer.
- Removal of an existing limit, such as a rate limit, max retries, timeout or budget check.

Do not flag a change only when both the cost of each call and how often it runs stay the same. Spending caps at each provider are the hard stop; these findings catch runaway usage before it reaches them.
