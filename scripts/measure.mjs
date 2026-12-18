// Reproducible browser measurements for the README "Verification" table.
// Usage:
//   PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs \
//   CHROMIUM_PATH=/path/to/chrome \
//   node scripts/measure.mjs http://127.0.0.1:4173
// Start a static server for the build first (e.g. `bunx vite preview --port 4173`).
import { pathToFileURL } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:4173'
const core = process.env.PLAYWRIGHT_CORE ?? 'playwright-core'
const { chromium } = await import(core.startsWith('.') || core.startsWith('/') ? pathToFileURL(core).href : core)
const executablePath = process.env.CHROMIUM_PATH
if (!executablePath) {
  console.error('Set CHROMIUM_PATH to a Chromium/Chrome binary.')
  process.exit(2)
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
})
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
const requests = []
const errors = []
page.on('request', (r) => requests.push(r.url()))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(base, { waitUntil: 'networkidle' })
await page.waitForTimeout(300)
const afterLoad = requests.length
const btn = (name) => page.getByRole('button', { name }).first()
const mainText = () => page.locator('main').innerText()

// 1) Tap -> next screen latency across 40 transitions.
const tapTimes = []
async function timedTap(name, expectText) {
  const t0 = performance.now()
  await btn(name).click()
  await page.waitForFunction((t) => document.querySelector('main')?.innerText.includes(t), expectText, { timeout: 3000 })
  tapTimes.push(performance.now() - t0)
  await page.waitForTimeout(60)
}
for (let i = 0; i < 5; i++) {
  await timedTap('It was bad weather.', 'EXCEPTION CLAIMED')
  await timedTap('They provided evidence', 'Check the evidence')
  await timedTap('Back', 'EXCEPTION CLAIMED')
  await timedTap('Back', 'What did the airline say?')
  await timedTap('We already offered a voucher.', 'A VOUCHER NEEDS YOUR AGREEMENT')
  await timedTap('They insist on voucher only', 'You do not have to accept a voucher')
  await timedTap('Back', 'A VOUCHER NEEDS YOUR AGREEMENT')
  await timedTap('Back', 'What did the airline say?')
}
tapTimes.sort((a, b) => a - b)
const p = (q) => tapTimes[Math.min(tapTimes.length - 1, Math.floor(q * tapTimes.length))]
console.log('tap n=', tapTimes.length, 'median=', p(0.5).toFixed(0), 'p95=', p(0.95).toFixed(0), 'max=', tapTimes[tapTimes.length - 1].toFixed(0), 'ms')

// 2) Click-through time (includes fixed script waits of 120+80+80+80 ms).
const t0 = performance.now()
await btn('Start my own case').click(); await page.waitForTimeout(120)
await btn('Paris → Athens').click(); await page.waitForTimeout(80)
await btn('Less than 7 days').click(); await page.waitForTimeout(80)
await btn('No replacement offered').click(); await page.waitForTimeout(80)
await btn('No reason yet').click()
await page.waitForFunction(() => document.querySelector('main')?.innerText.includes('Potential compensation'), null, { timeout: 3000 })
console.log('interview click-through ms=', (performance.now() - t0).toFixed(0), '(includes 360 ms of fixed waits)')

// 3) Keyboard only: Tab + Enter to the first answer, to "They refused", then to the email draft.
await page.getByRole('button', { name: 'Start over' }).first().click()
await page.waitForTimeout(200)
let focused = ''
for (let i = 0; i < 12; i++) {
  await page.keyboard.press('Tab')
  focused = await page.evaluate(() => document.activeElement?.textContent ?? '')
  if (focused.includes('It was bad weather')) break
}
await page.keyboard.press('Enter'); await page.waitForTimeout(200)
const kb1 = (await mainText()).includes('EXCEPTION CLAIMED')
for (let i = 0; i < 14; i++) {
  await page.keyboard.press('Tab')
  focused = await page.evaluate(() => document.activeElement?.textContent ?? '')
  if (focused.includes('They refused')) break
}
await page.keyboard.press('Enter'); await page.waitForTimeout(200)
const kb2 = (await mainText()).includes('Put it in writing')
for (let i = 0; i < 14; i++) {
  await page.keyboard.press('Tab')
  focused = await page.evaluate(() => document.activeElement?.textContent ?? '')
  if (focused.includes('After the call')) break
}
await page.keyboard.press('Enter'); await page.waitForTimeout(200)
const kb3 = (await mainText()).includes('Email draft')
for (let i = 0; i < 12; i++) {
  await page.keyboard.press('Tab')
  focused = await page.evaluate(() => document.activeElement?.textContent ?? '')
  if (focused.includes('Copy email')) break
}
await page.keyboard.press('Enter'); await page.waitForTimeout(300)
const status = await page.evaluate(() => document.querySelector('[role=status]')?.textContent ?? '')
console.log('keyboard-only:', kb1, kb2, kb3, '| copy via keyboard:', focused.trim().slice(0, 12), '| status:', JSON.stringify(status), '| reached:', focused.trim().slice(0, 24))

// 4) Case survives examples -> Back; email no longer contradicts the call.
await page.getByRole('button', { name: 'Start over' }).first().click(); await page.waitForTimeout(150)
await btn('Start my own case').click(); await page.waitForTimeout(120)
await btn('Dublin → Lisbon').click(); await page.waitForTimeout(120)
await btn('Less than 7 days').click(); await page.waitForTimeout(120)
await btn('No replacement offered').click(); await page.waitForTimeout(120)
await btn('No reason yet').click(); await page.waitForTimeout(250)
const ownResult = await mainText()
await btn('Enter call mode').click(); await page.waitForTimeout(200)
await btn('Try another example').click(); await page.waitForTimeout(200)
await btn('A ·').click(); await page.waitForTimeout(200)
await btn('Back').click(); await page.waitForTimeout(200)
await btn('Back').click(); await page.waitForTimeout(200)
console.log('own result had Dublin:', ownResult.includes('Dublin → Lisbon'), '| after examples → Back:', (await mainText()).includes('Dublin → Lisbon'))
await btn('Back').click(); await page.waitForTimeout(150)
await btn('Start over').click(); await page.waitForTimeout(150)
await btn('It was bad weather.').click(); await page.waitForTimeout(150)
await btn('They refused').click(); await page.waitForTimeout(150)
await btn('After the call').click(); await page.waitForTimeout(200)
const mail = await mainText()
console.log('email weather reason line fixed:', !mail.includes('Reason given: No reason yet.') && mail.includes('said it was bad weather'))
console.log('voucher says cheque:', await (async () => {
  await btn('Start over').click(); await page.waitForTimeout(150)
  await btn('We already offered a voucher.').click(); await page.waitForTimeout(150)
  return (await mainText()).includes('cheque')
})())

// 5) Horizontal overflow at 360 / 390 / 430 px across several screens.
for (const w of [360, 390, 430]) {
  const c = await browser.newContext({ viewport: { width: w, height: 800 } })
  const pg = await c.newPage()
  const over = async () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const b = (n) => pg.getByRole('button', { name: n }).first()
  await pg.goto(base, { waitUntil: 'networkidle' }); await pg.waitForTimeout(200)
  const values = []
  const take = async () => { values.push(await over()) }
  await take()                                   // call
  await b('It was bad weather.').click(); await pg.waitForTimeout(150); await take() // reply
  await b('They refused').click(); await pg.waitForTimeout(150); await take()         // outcome
  await b('After the call').click(); await pg.waitForTimeout(150); await take()       // email
  await b('Start over').click(); await pg.waitForTimeout(150)
  await b('Try another example').click(); await pg.waitForTimeout(150)
  await b('C ·').click(); await pg.waitForTimeout(150); await take()                   // result
  await b('View basis').click(); await pg.waitForTimeout(150); await take()            // basis
  console.log('overflow', w, 'max', Math.max(...values), 'screens', values.length)
  await c.close()
}
console.log('requests before interaction:', afterLoad, 'total:', requests.length)
console.log('request paths:', requests.map((u) => new URL(u).pathname).join(' '))
console.log('console/page errors:', errors.length)
await browser.close()
