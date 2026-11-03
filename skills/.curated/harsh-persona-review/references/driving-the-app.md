# Driving the app

Every persona needs its **own** browser or simulator. Shared state (one login, one tab, one device) makes agents trip over each other and produces fake bugs.

## Web apps — Playwright agent CLI (default)

Each persona uses a named browser session, so 15 can run side by side without sharing cookies or tabs.

```bash
pw() { npx -y @playwright/cli@0.1.19 "$@"; }   # pin a version at least two weeks old
pw -s=06-tom open "http://localhost:3000"       # session name = persona slug
pw -s=06-tom snapshot                           # page structure with element refs (e.g. e21)
pw -s=06-tom click e21
pw -s=06-tom fill e34 "test@example.com"
pw -s=06-tom press Tab
pw -s=06-tom screenshot --filename=<run>/evidence/06-tom/04-dead-button.png
pw -s=06-tom console                            # console errors
pw -s=06-tom requests                           # failed network calls
pw -s=06-tom close                              # always close at the end
```

Device and condition setup, by persona card:

- Phone: `open --device "iPhone 15"`. Small old phone: `open --device "iPhone SE"`.
- Tablet: `open --device "iPad Pro 11"`.
- 200% zoom: `resize 640 800` straight after `open`.
- Keyboard only: never use `click`; move with `press Tab`, `press Shift+Tab`, `press Enter`, `press Space`, `press Escape`. Screenshot to show where focus is.

`run-code` takes a function of `page`, in quotes:

- Slow network: `run-code "async page => { await page.context().route('**/*', async r => { await new Promise(x => setTimeout(x, 2000)); await r.continue(); }); }"`
- Slow CPU (6×): `run-code "async page => { const s = await page.context().newCDPSession(page); await s.send('Emulation.setCPUThrottlingRate', { rate: 6 }); }"`
- Dark mode: `run-code "async page => { await page.emulateMedia({ colorScheme: 'dark' }); }"`

If one of these fails, say so in the persona file; don't fake the condition.

- Signed-in personas: log in once in their own session. Do not share a saved login file between personas.
- Starting from a link (Leo): `open` the shared or invite link directly, signed out.

Run every `pw` command from the run folder (`cd <run>` first). The CLI writes a `.playwright-cli/` log folder wherever it runs, and it must not land in the project.

`file:` URLs are blocked by the CLI; serve local files over `http://localhost` instead.

If the CLI won't start, fall back in this order and record which one was used:

1. The project's own Playwright install, with a small script per persona in the run folder (one browser context each).
2. The built-in browser (`mcp__Claude_Browser__*`) with one tab per persona via `tabs_create`, passing that `tabId` on every call. Only if the Phase 0 smoke test showed subagents can use it.
3. No subagent can drive a browser: run the personas yourself, one after another, in your own browser. Slower, still real.

## iOS apps — simulator

One simulator can only be driven by one persona at a time. Give each persona its own simulator, and run at most **5 at once** (each simulator uses a lot of memory). Start the next batch when one finishes.

Set up (you, the main agent):

```bash
xcrun simctl list runtimes                      # pick the iOS runtime
xcrun simctl create "HPR-06-tom" "iPhone 17" <runtime-id>
xcrun simctl boot <udid>
xcrun simctl install <udid> <path/to/App.app>   # the build from Phase 0
```

Per persona card, before handing it over:

- Large text: `xcrun simctl ui <udid> content_size accessibility-extra-large`
- Dark mode: `xcrun simctl ui <udid> appearance dark`
- Small or old phone: create the simulator from the smallest iPhone model the runtime offers.
- Tablet: create an iPad simulator, if the app supports iPad.
- Starting from a link: `open_url` with the shared or invite link on that device.

Each persona drives its own device with the iOS simulator tool (`mcp__Claude_Code_iOS_Simulator__control`), passing `device: <udid>` on **every** call: `launch`, `screenshot`, `tap`, `swipe`, `text`, `press_key`. Screenshots must be saved into the persona's evidence folder (`xcrun simctl io <udid> screenshot <path>` works for saving to disk).

If the Phase 0 smoke test shows subagents cannot use the simulator tool, run the personas yourself, one at a time, on one simulator, resetting the app between personas (`xcrun simctl uninstall` then `install`). Say this in the report.

Clean up at the end: `xcrun simctl shutdown <udid>` and `xcrun simctl delete <udid>` for every `HPR-*` simulator you created. Never delete a simulator you did not create.

## Both

- The persona's evidence folder gets every screenshot it mentions. A finding that points to a missing file is dropped.
- Name screenshots `<step>-<short-name>.png`, e.g. `07-save-did-nothing.png`.
- Record the console/network error text exactly when a failure has one.
