import { test, expect } from 'bun:test'
import { arrivals, email, followText, outcomes } from '../src/scripts'
import { examples } from '../src/examples'

test('email contains flight, notice, requested remedy, reason, evidence and disclaimer', () => {
  const { subject, body } = email(examples[0], 'weather', 'refused')
  expect(subject).toBe('EU 261 compensation — cancelled flight Paris → Athens on 12 Dec 2026 — €400')
  for (const value of ['Paris → Athens', '3 days', '€400', 'Art. 5(3)', 'Art. 7(1)', 'bad weather',
    'reasonable measures', 'bank transfer within 14 days', 'not legal advice', '[your name]']) {
    expect(body).toContain(value)
  }
})
test('weather from interview', () => expect(email(examples[1]).body).toContain('Weather'))
test('an interview weather reason stays in the email after a weather call', () => {
  for (const outcome of ['provided_evidence', 'refused'] as const) {
    const { body } = email(examples[1], 'weather', outcome)
    expect(body).toContain('Reason given: Weather.')
    expect(body).not.toContain('no reason in my answers')
  }
})
test('voucher script does not claim what the passenger has signed', () => {
  expect(outcomes.insist_voucher.say).not.toContain('haven’t signed')
  expect(outcomes.insist_voucher.say).toContain('Art. 7(3)')
})
test('notice exclusion requests assistance only', () => {
  const { subject, body } = email(examples[2])
  expect(subject).not.toContain('€')
  expect(body).toContain('refund or re-routing')
  expect(body).not.toContain('by bank transfer')
})

test('weather + evidence provided does not claim no evidence was provided', () => {
  const { body } = email(examples[0], 'weather', 'provided_evidence')
  expect(body).toContain('said it had evidence')
  expect(body).not.toContain('no evidence has been provided yet')
  expect(body).not.toContain('No reason yet')
})
test('weather + refused says no evidence yet and keeps an interview reason', () => {
  const refused = email(examples[0], 'weather', 'refused').body
  expect(refused).toContain('no evidence has been provided yet')
  expect(refused).not.toContain('said it had evidence')
  const technical = email({ ...examples[0], reason: 'technical' }, 'weather', 'refused').body
  expect(technical).toContain('Technical or crew')
  expect(technical).toContain('also said it was bad weather')
})
test('accepted replacement asks for care under Art. 9, not refund or re-routing options', () => {
  const accepted = { ...examples[0], noticeDays: 3 as const, replacement: 'inside' as const, accepted: true, arrival: 'under2' as const }
  const { body } = email(accepted)
  expect(body).toContain('Art. 9')
  expect(body).toContain('Accepted')
  expect(body).not.toContain('refund or re-routing options')
})

test('declined offer email records the refusal, offered arrival and the reduction basis', () => {
  const declined = { ...examples[0], noticeDays: 3 as const, replacement: 'outside' as const, accepted: false, arrival: '2to3' as const, reason: 'none' as const }
  const { body } = email(declined)
  expect(body).toContain('Declined')
  expect(body).toContain('Offered flight arrival delay')
  expect(body).toContain('€400')
  expect(body).toContain('50%')
  expect(body).toContain('€200')
  expect(body).toContain('Art. 7(2)')
})
test('unsure replacement email asks for Art. 9 only if a replacement was taken', () => {
  const { body } = email({ ...examples[0], noticeDays: 15, replacement: 'unknown', accepted: 'unknown', arrival: 'unknown', reason: 'none' })
  expect(body).toContain('Art. 8(1) choice has already been made')
})
test('exactly four hours is a separate arrival label', () => {
  expect(arrivals[240]).toBe('Exactly 4 h late')
  expect(arrivals['3to4']).toBe('Over 3 h to under 4 h late')
})

test('a declined empty-delay answer is not written into the email', () => {
  const { body } = email({ ...examples[0], noticeDays: 3, replacement: 'inside', accepted: false, arrival: 'unknown', reason: 'none' })
  expect(body).toContain('Declined.')
  expect(body).not.toContain('Offered flight arrival delay')
})

test('14+ days notice email records only that a replacement was offered', () => {
  const accepted = email({ ...examples[0], noticeDays: 15, replacement: 'offered', accepted: true, arrival: 'unknown', reason: 'none' }).body
  expect(accepted).toContain('Replacement: offered. Accepted.')
  expect(accepted).not.toContain('inside the time limits')
  expect(accepted).not.toContain('Arrival delay')
  const declined = email({ ...examples[0], noticeDays: 14, replacement: 'offered', accepted: false, arrival: 'unknown', reason: 'none' }).body
  expect(declined).toContain('Replacement: offered. Declined.')
  expect(declined).not.toContain('inside the time limits')
})

test('email never exposes raw outcome labels such as "They hang up."', () => {
  for (const [key, outcome] of Object.entries(outcomes)) {
    const body = email(examples[0], 'denied', key as keyof typeof outcomes).body
    expect(body).not.toContain(outcome.label + '.')
    expect(body).toContain(followText[key as keyof typeof outcomes].slice(0, 20))
  }
})

test('voucher follow-up in the email does not claim what the passenger signed', () => {
  expect(followText.insist_voucher).not.toContain('have not agreed')
  expect(followText.insist_voucher).toContain('Art. 7(3)')
})
test('reduced subject shows the base amount and the email carries the caveats', () => {
  const reduced = email({ ...examples[0], noticeDays: 3, replacement: 'outside', accepted: true, arrival: '2to3', reason: 'none' })
  expect(reduced.subject).toContain('€200 if the 50% reduction applies (base €400)')
  expect(reduced.body).toContain('some national courts also refuse that reduction')
  expect(reduced.body).toContain('Reason given: not stated.')
  expect(email({ ...examples[0], reason: 'unknown' }).body).toContain('Reason given: not sure.')
})
