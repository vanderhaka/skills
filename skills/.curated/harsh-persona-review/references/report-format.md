# Output formats

All text a person reads is plain simple English.

## Persona file — `<run>/personas/<NN-slug>.json`

Each persona subagent writes exactly this. Screenshot paths are relative to the run folder.

```json
{
  "persona": "06 · Tom — on the train",
  "setup": "web, iPhone 15 emulation, slow network",
  "score": 4,
  "would_come_back": false,
  "verdict": "One or two harsh sentences in the persona's voice.",
  "jobs": [
    {
      "job": "Sign up",
      "result": "done | stuck | gave up | blocked",
      "steps_taken": 9,
      "note": "What happened, briefly."
    }
  ],
  "findings": [
    {
      "title": "Save button gives no sign it worked",
      "severity": "blocker | bad | annoying | polish",
      "where": "/bookings/new (or screen name on iOS)",
      "steps": ["Open /bookings/new", "Fill the form", "Tap Save"],
      "expected": "A clear 'Saved' message or a move to the booking.",
      "actual": "Nothing changes. Tapping again made a second booking.",
      "evidence": ["evidence/06-tom/07-save-did-nothing.png"],
      "error_text": "Exact console or network error, if any, else empty.",
      "quote": "I honestly don't know if I just booked twice."
    }
  ],
  "blocked": [
    { "area": "Billing", "reason": "Needs a paid test account; none found." }
  ]
}
```

Severity, by what it does to the person:

- **blocker** — can't finish a main job, crash, data lost or wrong, money or privacy risk.
- **bad** — finishes only with real struggle, or is misled about what happened.
- **annoying** — slows them down or confuses them, but they get there.
- **polish** — looks unfinished or inconsistent; no real harm.

`score` is 1-10: how good the app felt to this person overall.

## Merged report — `<run>/report.json`

The main agent writes this after verifying and working out fixes. `scripts/build_report.py` turns it into the HTML page.

```json
{
  "app": "Racing Live",
  "target": "http://localhost:3000",
  "platform": "web | ios | web + ios",
  "date": "2026-11-03",
  "verdict": "Two or three plain sentences: is it usable, and what hurts most.",
  "personas": [
    { "name": "06 · Tom — on the train", "setup": "phone, signed out", "score": 4, "would_come_back": false, "verdict": "..." }
  ],
  "issues": [
    {
      "id": "H-01",
      "title": "Save button gives no sign it worked",
      "severity": "blocker",
      "where": "/bookings/new",
      "personas": ["06 · Tom", "02 · Marcus", "07 · Priya"],
      "what_happened": "Plain sentences: what the person did and saw.",
      "why_it_matters": "Plain sentences: the harm.",
      "steps": ["Open /bookings/new", "Fill the form", "Tap Save"],
      "screenshots": ["evidence/06-tom/07-save-did-nothing.png"],
      "error_text": "",
      "quotes": ["I honestly don't know if I just booked twice."],
      "code_hint": "app/bookings/new/page.tsx — the form's submit handler",
      "fixes": [
        { "name": "Show a clear result", "what": "Disable Save while it saves, then show 'Booking saved' and open the booking.", "effort": "small", "downside": "None worth noting." },
        { "name": "Block duplicates too", "what": "Same as above, plus refuse a second identical booking within a minute.", "effort": "medium", "downside": "Needs a server change." }
      ],
      "pick": 0,
      "pick_reason": "Fixes what every persona hit; the duplicate guard can follow."
    }
  ],
  "not_reproduced": [
    { "title": "...", "reported_by": "15 · Mo", "why_dropped": "Verifier followed the steps twice; it worked both times." }
  ],
  "not_verified": [
    { "title": "...", "reported_by": "09 · Lena", "severity": "polish", "where": "/settings", "why": "Verifier time limit ran out before reaching it." }
  ],
  "blocked": [
    { "area": "Billing", "reason": "No paid test account.", "unblock": "Add a seeded paid account." }
  ],
  "fine": ["Sign-in works on phone and desktop.", "Pages load in under a second locally."]
}
```

Rules for issues:

- Order by severity, then by how many personas hit it.
- One fix: `fixes` has one item and `pick` is 0. Real trade-off: 2-3 options.
- `effort` is `small`, `medium` or `large`.
- Every issue has at least one screenshot that exists on disk.
