# Before You Call

Turn a cancelled flight into an interactive call guide that adapts to what the airline says and drafts your follow-up email.

**Your flight was cancelled. The airline blames the weather. What do you say next?**

Burn The Chat · OpenUI Buildathon · Application

- **Live demo** — https://mg-mg-mg.github.io/before-you-call/ (no login, no API key)
- **60-second demo video** — [docs/demo.mp4](docs/demo.mp4) (YouTube upload pending; see the submission note)
- **Screenshots** — [call mode](docs/screenshots/01-call.png) · [weather claimed](docs/screenshots/02-weather-claimed.png) · [put it in writing](docs/screenshots/03-put-it-in-writing.png) · [email draft](docs/screenshots/04-email-draft.png) · [no compensation](docs/screenshots/05-no-compensation.png) · [desktop](docs/screenshots/06-desktop-call.png)

![Call mode](docs/screenshots/01-call.png)
![Weather claimed](docs/screenshots/02-weather-claimed.png)
![Email draft](docs/screenshots/04-email-draft.png)

Open the app to see Paris → Athens, cancelled with three days’ notice. Tap **It was bad weather.** → **They refused** → **After the call → Email draft**. Review the facts and replace the bracketed fields before sending anything.

## Why this is an Application

| Judging criterion | What to try |
| --- | --- |
| Usefulness | Start a case to check notice, re-routing and compensation. If a notice exception applies, the guide still explains refund and care options. |
| Interface fit | Pick the airline’s answer mid-call. Read the next line aloud and ask for specific evidence without typing a prompt. |
| UX polish | Large answer buttons, a persistent flight summary, keyboard focus, Back, saved progress and a copyable email support one-handed use. |

## How OpenUI does the work

The rules in `src/eligibility.ts` calculate the result locally. For each state, `src/screens.ts` builds a complete OpenUI Lang program and a map of the actions available on that screen. Dynamic strings are quoted with `JSON.stringify`. The React shell passes the program to `Renderer` with the default `openuiLibrary` and `isStreaming={false}`. The library supplies the cards, text, links and buttons across the interview, result, call, email and basis screens.

These short excerpts show the question card before and after the weather tap. **View OpenUI Lang** shows the full current program including the flight summary.

Before

```text
Card([Stack([
TextContent("What did the airline say?", "large-heavy"),
Button("It was bad weather.", @ToAssistant("action:weather"), "secondary", "normal", "large"),
Button("We already offered a voucher.", @ToAssistant("action:voucher"), "secondary", "normal", "large"),
Button("You’re not eligible.", @ToAssistant("action:denied"), "secondary", "normal", "large")
], "column", "s")], "card")
```

The renderer calls `onAction` with `humanFriendlyMessage` equal to `action:weather`. The app looks up the next state, regenerates the program and passes it back to the same renderer. Each second answer changes the next line and the email.

After

```text
Card([Stack([
TextContent("EXCEPTION CLAIMED · Needs evidence", "large-heavy"),
TextContent("SAY THIS NEXT", "small-heavy"),
TextContent("“Could you tell me which weather event affected my flight, and what alternatives you considered?”", "large"),
TextContent("ASK IN WRITING", "small-heavy"),
TextContent("Specific disruption details and all reasonable measures the airline took (Art. 5(3)).", "default"),
Button("They provided evidence", @ToAssistant("action:provided_evidence"), "secondary", "normal", "large"),
Button("They refused", @ToAssistant("action:refused"), "secondary", "normal", "large")
], "column", "s")], "card")
```

## Law as of 18 Dec 2026

General information, not legal advice. The guide uses [Regulation (EC) No 261/2004 on EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261). [Regulation (EU) 2026/2202, Art. 3, second paragraph](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32026R2202) applies from **23 October 2027**. This version excludes those changes, including the future nine-month claim deadline. The email's 14 days is a requested response or payment period. See [Your Europe passenger rights](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm).

- Art. 5(1)(c) uses 14 days as the early notice cutoff. Selecting 7–14 days asks a follow-up to distinguish exactly 14. For 7–13 days, an offer must depart at most two hours earlier and arrive less than four hours later to qualify for the exception. Under seven days, the limits are at most one hour earlier and less than two hours later. Arrival answers separate 2 h and 4 h exactly ("Exactly 2 h", "Over 3 h to under 4 h", "Exactly 4 h").
- Arts. 5(3) and 5(4) place proof of extraordinary circumstances and reasonable measures, and proof of notification, on the carrier. An airline explanation alone cannot settle the claim.
- Art. 7 uses great-circle distance. The base is €250 through 1,500 km and €400 above that within scope. A possible 50% reduction uses inclusive two- and three-hour arrival limits (Art. 7(2)); it is applied when a replacement flight was offered — accepted or declined — and only when the arrival is later than scheduled and within the limit (arriving ahead of schedule does not reduce the amount). For an accepted flight the app uses the actual arrival; for a declined offer it asks how late the offered flight would have arrived, and the email records the refusal, the offered arrival, the €400/€250 base and the possible 50% reduction. The voucher line reads the base amount when a reduction is possible. The interview separates exactly two hours. A voucher requires signed agreement (Art. 7(3): cash, bank transfer or cheque unless the passenger agrees otherwise in writing).
- Arts. 8 and 9 cover reimbursement, re-routing and care. Example C requests these remedies without asking for a compensation payment. Once a passenger takes the replacement flight, the Art. 8(1) alternatives (refund, later flight) are not offered again — only Art. 9 care is shown. If the passenger was not sure whether a replacement was offered, the rights card says the Art. 8(1) options may already be closed; when there is no compensation to claim, the call-mode screen repeats that note and the email asks to treat the request as Art. 9 care only in that case. If someone accepted the check and reports an actual arrival outside the notice time limit, the result is not treated as excluded. With 14 or more days' notice the offer question no longer asks about the time limits (they do not change compensation under Art. 5(1)(c)(i)) — only whether a replacement was offered and taken.

## What is out of scope

Six one-tap preset routes plus **any directional pair among the 12 EU airports** (132 pairs, both directions) on one booking cancelled in 2026 are supported. Other routes, long-haul claims, connections, delays and denied boarding are outside the guide. Airport coordinates are bundled approximations. The interview relies on the passenger's assessment of the offered schedule and arrival bucket. Missing facts can make the amount conditional. The guide cannot verify evidence or resolve a dispute.

## What is simulated

All three cases are synthetic and the call card says so ("Simulated call · synthetic case", or "your own case" once the interview starts). The airline voice and caller dialogue are simulated through buttons and scripts. No calls are placed and no email is sent. There is no model, airline integration, account, payment, analytics or API key. After static assets load, the guide requires no network requests. Opening a source link navigates to the external site. Only the action history is saved in localStorage and replayed on reload. Start over clears it. Copy email writes the draft to the user's clipboard.

## Run locally

Use Bun with the committed lockfile.

```sh
bun install
bun run dev
bun test
bunx tsc --noEmit
bun run build
```

Serve the contents of `dist/` from a static host. Vite's `base: "./"` keeps entry assets relative to the HTML file.

## Verification

Measured with Bun 1.4.5 and Vite 8.4.4. OpenUI react-lang and lang-core are 1.3.1 and react-ui is 0.20.6.

Measured in headless Chromium (Playwright, Chromium 1259, LD_LIBRARY_PATH deps) against the production build served at `127.0.0.1:4173`, and the same flow was re-run on the live GitHub Pages URL.

| Check | Result |
| --- | --- |
| Bun tests | 92 passed, 0 failed across 3 files, 16,684 assertions in 4.55 s |
| Rules | 47 tests including distance, notice, minute thresholds, exceptional claims, accepted offers whose actual arrival falls outside the limit, Art. 7(2) reduction for accepted and declined offers (never for an early or on-time arrival), exactly 2 h and exactly 4 h boundaries, Art. 8(1) options after a replacement flight, unknown facts and scope |
| Screens | 29 tests covering all screen types, the any-two-airport picker (either direction), the declined-offer arrival question, the early-arrival and on-time choices, the exactly-4 h choice, the reduced offer question for 14+ days' notice, the 14+ day email with no time-limit finding, the email path without an airline reply, the unsure-replacement note in result and call mode, the simulated-call label, the voucher line when a reduction is possible, case history across the examples list and Start my own case, long-path restore, 6 reply paths, escaped literals and actual React server rendering of the first screen. Zero parser errors and zero unresolved references in tested programs |
| Scripts | 16 tests covering facts, remedies, articles, evidence, weather-claim consistency in all follow-up outcomes, neutral email wording without raw option labels, no unsigned-voucher claim in the email, reduced subject with base amount, interview reasons kept in the email, declined-offer facts and reduction basis, no unasked arrival text, 14+ day offered-only email, unsure-replacement request, voucher script wording and disclaimer |
| Synthetic paths through email | A Paris → Athens, 3 days' notice, potential compensation €400. B same route and date, airline claims weather → Needs evidence. C same route, 15 days' notice → no compensation and remaining rights. All 3 passed at the state/program level |
| TypeScript and production build | Passed (`tsc --noEmit`; `vite build` 2.1–5.0 s across runs). Relative JS and CSS entry URLs. Main JS 659.93 kB gzip, CSS 39.47 kB gzip. Vite warned about dependency use-client directives and chunk size |
| Tap → next screen | 40 transitions per run; across repeated runs: median 38–40 ms, p95 51–69 ms, with occasional single outliers up to about 420 ms under load (click to updated `<main>` text, headless Chromium, 390×844) |
| Interview click-through | 5 taps from “Start my own case” to the result screen: 556–574 ms across runs; this includes 360 ms of fixed script waits and is a harness figure, not a human reading-time measure |
| Early or on-time arrival | “Arrived earlier than scheduled” and “On time” are separate answers; later answers read “… late”. An early or on-time arrival keeps the full amount (no Art. 7(2) reduction) but still satisfies the Art. 5(1)(c) notice exception when the offer fits the limits. When a reduction is shown, the result notes that some national courts refuse it if the alternative departed much earlier, and that departure times are not checked |
| No airline reply | On a call screen with compensation on the table, “Other answer or no call → Email draft” goes straight to the email without inventing what the airline said. The email uses plain sentences for every follow-up instead of the on-screen option labels |
| Keyboard only | Tab + Enter reached “It was bad weather.”, then “They refused”, then “After the call → Email draft”, then “Copy email”; the status line read “Email copied” |
| Case survives examples | Personal case (Dublin → Lisbon) → “Enter call mode” → “Try another example” → A → Back → Back returns the personal case |
| Accepted replacement | An accepted offer whose actual arrival is outside the Art. 5(1)(c) limit is not shown as excluded (Paris → Athens, under 7 days, accepted, over 4 h → Potential compensation €400). For 7–13 days' notice, “Over 3 h to under 4 h” is exempt and “Exactly 4 h” is not. The Art. 8(1) alternatives are listed only when no replacement flight was taken. An unsure answer gets the conditional note on the result screen, and — when there is no compensation to claim — on the call screen and in the email. With 14 or more days' notice the email records only “offered · accepted/declined”, never a time-limit finding |
| Email facts | After “It was bad weather.” + “They refused” the email says no evidence has been provided yet; after “They provided evidence” it asks for the specifics in writing instead. A reason entered in the interview (weather, technical, etc.) is kept; “not stated” / “not sure” replace the on-screen “No reason yet”. A declined offer records the refusal, the offered arrival delay, the base amount and the possible 50% reduction (the subject shows the base too). The email carries the early-departure caveat and never claims the passenger has or has not signed a voucher |
| Mobile overflow | 6 screens per width (call, reply, outcome, email, result, basis): max scrollWidth − clientWidth = 0 at 360, 390 and 430 px |
| Network and console | 4 same-origin requests (HTML, main JS, CSS, rehype-katex chunk), 0 external requests, 0 console/page errors; on live Pages the flow also reported 0 errors |
| Demo video | 62.45 s, 1280×720, H.264 + AAC; title card, real screen recording of the call flow (about 18 s), four-question interview, no-compensation path and the OpenUI Lang panel |
| Live URL | HTTP 200, title “Before You Call · EU 261”, screenshots 01–06 captured from the build served at https://mg-mg-mg.github.io/before-you-call/ |

Reproduce the browser rows with [`scripts/measure.mjs`](scripts/measure.mjs): `PLAYWRIGHT_CORE=<path to playwright-core/index.mjs> CHROMIUM_PATH=<chromium binary> node scripts/measure.mjs http://127.0.0.1:4173` after `bunx vite preview --port 4173`.

Limits: these measurements come from a single Linux host with headless Chromium, not from real phones; the recorded video and browser flow use synthetic cases. `scripts/measure.mjs` checks that “Copy email” is reachable by keyboard but does not read the system clipboard. Safari/iOS and VoiceOver were not tested.
