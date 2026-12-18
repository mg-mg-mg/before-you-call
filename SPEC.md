# Before You Call — SPEC (v1, 2026-12-18)

**One-liner** — Turn a cancelled flight into an interactive call guide that adapts to what the airline says and drafts your follow-up email.

**Track** — Burn The Chat · OpenUI Buildathon → **Application** (judged on Usefulness · Interface fit · UX polish, each 1–5, equal weight).

**Hook** — “Your flight was cancelled. The airline blames the weather. What do you say next?”

---

## 1. Scope (deliberately narrow)

- **2026 law**: Regulation (EC) No 261/2004 as in force in 2026. Regulation (EU) 2026/2202 (OJ 2 Oct 2026) amends it but **applies from 23 October 2027** (Art. 3, second paragraph) — do NOT use the amended rules (captured in 2026: the 9-month claim deadline etc. are future law). State this on the Basis screen.
- Supported cases: **direct flights within the EU/EEA** (departure airport in an EU Member State, arrival airport in the EU), one booking. Everything else → “Outside this tool’s scope” screen with a short explanation (long-haul, connecting flights, delays, denied boarding are not covered by this version).
- Distances: great-circle distance in km. Base compensation (Art. 7(1)):
  - ≤ 1,500 km → **€250**
  - > 1,500 km, intra-EU → **€400**
  - (€600 long-haul is outside this version’s scope)
- Never say “You are owed €X”. Always **“Potential compensation €X”** — under Art. 5(3) the airline avoids compensation only if it proves extraordinary circumstances and that it took all reasonable measures. Unknown inputs → “Not sure” is allowed and produces a conditional answer.

## 2. Legal rules the engine implements (quote article + paragraph in the UI)

- **Art. 5(1)(c)** — compensation is due unless:
  - (i) notified **at least 2 weeks (14 days)** before scheduled departure → no compensation (refund/re-routing still due, Art. 8); or
  - (ii) notified **between 2 weeks and 7 days** before, and offered re-routing departing **≤ 2 h earlier** and arriving **< 4 h later** than scheduled → no compensation; or
  - (iii) notified **less than 7 days** before, and offered re-routing departing **≤ 1 h earlier** and arriving **< 2 h later** → no compensation.
  - Boundary convention: noticeDays ≥ 14 → (i); 7 ≤ noticeDays ≤ 13 → (ii); noticeDays < 7 → (iii).
- **Art. 5(3)** — airline can avoid compensation if it proves extraordinary circumstances + all reasonable measures. “Weather” or “ATC” is a claim, not proof → status **Needs evidence**. “Technical/crew” is the airline’s own → still potential.
- **Art. 5(4)** — burden of proof about whether and when the passenger was informed is on the airline.
- **Art. 7(2)** — when an alternative flight was offered (accepted or declined) arriving within **2 h** (≤ 1,500 km) or **3 h** (> 1,500 km intra-EU) of the scheduled arrival time, the airline **may reduce compensation by 50%**. For an accepted flight the arrival bucket is the actual arrival; for a declined offer the app asks how late the offered flight would have arrived. An accepted offer that fits the notice limits is still exempt only if the passenger's actual arrival is inside the Art. 5(1)(c) limit.
- **Art. 8(1) options after re-routing** — once the passenger takes the replacement flight, the refund / later-flight alternatives are not shown again as remaining rights; the result screen lists Art. 9 care only. When no replacement was taken, both Art. 8(1) and Art. 9 are listed. If the answer about a replacement was “Not sure”, the rights card notes that the Art. 8(1) options may no longer be open if a replacement was taken.
- **Art. 7(3)** — compensation is paid in cash, by bank transfer or cheque; a travel voucher needs the passenger’s **signed agreement**.
- **Art. 8(1)** — passenger may choose: reimbursement within 7 days, re-routing at the earliest opportunity, or re-routing at a later date.
- **Art. 9** — meals/refreshments, hotel + transfers when a stay is needed, two calls/e-mails — even when compensation is not due.

Statuses returned by the engine:
`no_compensation_notice`, `no_compensation_reroute`, `potential`, `needs_evidence` (extraordinary claimed — weather / ATC / strike / security / other external), `out_of_scope`.
Every result carries: `baseAmount`, `reductionPercent` (0 or 50), `potentialAmount`, `basis` (list of citations), `rights` (what is still due: Art. 8 / Art. 9).

## 3. State machine

```
intro (try 3 examples / start interview)
  → interview step 1: route (6 preset EU routes with km + band, or any directional pair among 12 EU airports — 132 pairs)
  → step 2: notice timing  [15+ days | 7–14 days | Less than 7 days | Not sure]
  → step 3: replacement offered? (options depend on step 2)
        [No replacement offered / found my own way]
        [Offered & accepted — inside the time limits]
        [Offered — outside the time limits]
        [Not sure]
  → step 4 (only if offered & accepted): how late did you arrive?
        [Under 2 h | 2–3 h | 3–4 h | Over 4 h | Not sure]
  → step 5: reason the airline gave
        [No reason yet | Weather | ATC / strike | Technical or crew | Not sure]
  → result screen  (“Potential compensation €400” / “No compensation on these facts” / “Needs evidence”)
       → call mode (the hero screen)
       → after-call → email draft
  → basis screen (articles + date + scope note)
```

### Call mode (hero)

Header: `● Call mode` · route · `Cancelled` · `Potential compensation €400` · `Notified 3 days before departure` · `View basis ↗`.

Prompt: **“What did the airline say?”** — three big buttons:
1. “It was bad weather.”
2. “We already offered a voucher.”
3. “You’re not eligible.”

Tapping one **replaces the whole OpenUI screen**:

| Tap | Screen headline | “Say this next” (read aloud) | Ask in writing | Follow-up buttons |
|---|---|---|---|---|
| weather | **EXCEPTION CLAIMED · Needs evidence** | “Could you tell me which weather event affected my flight, and what alternatives you considered?” | specific disruption details; measures the airline took | They provided evidence · They refused |
| voucher | **A VOUCHER NEEDS YOUR AGREEMENT** | “EU 261 compensation is paid in cash, by bank transfer or cheque unless I agree to a voucher in writing. I’d like the €400 by bank transfer.” | whether the voucher was offered instead of cash | They agreed to bank transfer · They insist on voucher only |
| not eligible | **ASK FOR THE REASON IN WRITING** | “Could you tell me which exemption you are relying on, and when you say I was told?” | the exemption relied on; date and time I was informed (Art. 5(4)) | They claim I was told in time · They hang up |

Second-level taps (6 branches) each show one more screen with a next line / what it means, then lead to **After the call → email draft**:

- `provided_evidence` → “Check the evidence” — the explanation must name the specific event and the measures taken (Art. 5(3)); if it is generic, ask again; anyway request written reply.
- `refused` → “Put it in writing” — Art. 5(4) burden of proof; ask for the written explanation; then email.
- `agreed_transfer` → “Get the payment confirmed” — ask for written confirmation, amount, and payment date.
- `insist_voucher` → “You do not have to accept a voucher” — Art. 7(3) signed agreement; pay in cash/bank transfer.
- `claim_notified_in_time` → “Make them show the message” — Art. 5(4); ask for the date and time of the message they sent.
- `hang_up` → “A refused call is not a refused claim” — put it in writing to the airline; email draft; if they still refuse → national enforcement body (NEB) / European Consumer Centre.

### After the call — email draft

Generator builds a plain-text email from the case: subject `EU 261 compensation — cancelled flight {route} on {date} — €{amount}`, body including name placeholder, flight/route, notice days, facts (weather claim etc. from the branch), the articles relied on, the remedy requested (payment by bank transfer within 14 days), evidence requests, and “this is not legal advice”. Buttons: **Copy email** (React side, navigator.clipboard + fallback), **Start over**, **Back**.

### Basis screen

- “What this is based on”: Art. 5(1)(c), 5(3), 5(4), 7(1), 7(2), 7(3), 8(1), 9.
- “Law as in force in 2026 — Regulation (EC) No 261/2004. Regulation (EU) 2026/2202 applies from 23 Oct 2027 and is not used here.”
- Links: EUR-Lex 32004R0261; europa.eu/youreurope passenger rights page.
- Disclaimer: “General information, not legal advice. This tool covers direct flights within the EU cancelled in 2026.”

## 4. OpenUI usage (must be real)

- Use `@openuidev/react-lang` `<Renderer response={program} library={library} isStreaming={false} onAction={...} />`.
- All three kinds of screen (interview, result, call mode, after-call email, basis) are **OpenUI Lang programs generated by `src/screens.ts` from app state** — React renders no screen layout of its own except the shell/utility buttons (copy, reset).
- Buttons in OpenUI Lang use `@ToAssistant("<action>")`; the Renderer's `onAction` callback receives the event; the app maps `action:<name>` → state transition → new OpenUI Lang program.
- Use the default library (`openuiLibrary` from `@openuidev/react-ui`) unless a custom library is clearly needed; inspect `node_modules/@openuidev/react-ui` and `@openuidev/react-lang` for the exact component signatures and allowed props (call `openuiLibrary.prompt(...)` / `toSpec()` in a scratch script) before writing Lang. Every generated program must parse with **0 errors and 0 unresolved refs** (`@openuidev/lang-core` parser) — test it.
- Escape dynamic strings (quotes, newlines) so a route name or airline quote can never break the Lang program.
- Keep an in-app “View OpenUI Lang” disclosure (or show it in README) that displays the raw program of the current screen — judges can see OpenUI doing the work.

## 5. Tech and files

Vite + React 18/19 + TypeScript, bun as package manager (`bun install`, `bun run build`, `bun test`).

```
before-you-call/
├── src/
│   ├── main.tsx
│   ├── App.tsx           # state machine, Renderer wiring, copy/reset
│   ├── eligibility.ts    # pure rules engine (scope, amount, notice, reroute, delay, reason, reduction)
│   ├── scripts.ts        # branch copy: say-this-next, ask-in-writing, emails
│   ├── screens.ts        # state → OpenUI Lang program (escaped)
│   ├── examples.ts       # 3 synthetic demo cases
│   ├── airports.ts       # ~20 EU airports + great-circle distance
│   └── styles.css        # shell, typography, mobile-first; call card readable at arm's length
├── tests/
│   ├── eligibility.test.ts   # ≥ 24 boundary tests
│   ├── screens.test.ts       # every screen parses with 0 errors, escaping, branch coverage 3 × 2
│   └── scripts.test.ts       # email contents
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts        # base: './' (static GitHub Pages)
├── README.md
├── LICENSE (MIT)
└── .github/workflows/pages.yml (optional; or commit built docs/)
```

UI shell: top bar `BEFORE YOU CALL` + small “Not legal advice · EU 261 (2026)” note. Do not build a landing-page hero: the first screen must already show the call-in-progress frame or the three-answer card for the default example (Paris → Athens, notified 3 days before, no alternative, €400) so a judge understands in 5 seconds. Provide “Try another example” and “Start my own case”.

## 6. Tests / evidence to record in README

- `bun test` — eligibility ≥ 24 boundary cases (distance 1,499/1,500/1,501; notice 14/13/7/6; reroute thresholds exactly at the limit and 1 minute over; reduction 2 h / 3 h boundaries; weather vs technical; unknown; out-of-scope).
- Every screen program parses with 0 errors (lang-core) and contains the right amount/route/headline.
- Branch table 3 first replies × 2 follow-ups = 6 transitions tested.
- Manual/automated flow: 3 demo cases end-to-end (Example A potential €400 · B weather → Needs evidence · C 15 days before → no compensation, rights remain).
- Mobile widths 360 / 390 / 430 px — no horizontal overflow (measure in headless Chromium if available; otherwise document).
- Keyboard-only run; copy-email works.
- No network calls at runtime (privacy: case data stays in localStorage only; no analytics).

## 7. README must include

- One-liner, hook, 60-second video link (placeholder until uploaded), live demo URL, screenshots.
- “Why this is an Application: usefulness / interface fit / UX polish” mapping.
- “How OpenUI does the work”: before/after OpenUI Lang code sample for the “weather” tap + description of the Renderer + onAction loop.
- “What is out of scope” and “Law as of 18 Dec 2026” with the EUR-Lex link and the 2026/2202 note.
- How to run (`bun install`, `bun run dev`, `bun test`, `bun run build`).
- “What is simulated”: the airline voice/caller is simulated; demo cases are synthetic.

## 8. Acceptance criteria (audit will check)

1. No claim of guaranteed compensation; “Potential compensation €X” wording everywhere.
2. Correct boundary logic per §2 with tests proving it.
3. Every screen is an OpenUI Lang program rendered by the OpenUI Renderer; the “weather” tap visibly changes the same screen’s headline, next line, checklist and buttons.
4. 60-second demo path works in the built app with no console errors.
5. No secrets, no network, no analytics; English UI; accessible buttons (aria labels, focus).
6. README complete; tests green; build green.
