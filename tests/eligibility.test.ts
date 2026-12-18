import { expect, test } from 'bun:test'
import { evaluate, type Facts } from '../src/eligibility'
import { distance } from '../src/airports'
import { examples } from '../src/examples'

const check = (facts: Partial<Facts>) => evaluate({ ...examples[0], ...facts })

test('great-circle kilometres', () => {
  expect(distance('CDG', 'ATH')).toBeCloseTo(2110, -1)
  expect(distance('ATH', 'CDG')).toBe(distance('CDG', 'ATH'))
  expect(distance('CDG', 'CDG')).toBe(0)
})

for (const [km, amount] of [[1499, 250], [1500, 250], [1501, 400]]) {
  test(`distance ${km}`, () => expect(check({ km }).baseAmount).toBe(amount))
}
for (const noticeDays of [15, 14, 13, 7, 6, 0]) {
  test(`notice ${noticeDays}`, () => {
    const result = check({ noticeDays })
    expect(result.status).toBe(noticeDays >= 14 ? 'no_compensation_notice' : 'potential')
    expect(result.rights).toHaveLength(2)
    expect(result.potentialAmount).toBe(noticeDays >= 14 ? 0 : 400)
  })
}
for (const days of [13, 7, 6]) {
  const early = days >= 7 ? 120 : 60
  const late = days >= 7 ? 240 : 120
  for (const [earlyMinutes, lateMinutes, exempt] of [
    [early, late - 1, true], [early + 1, late - 1, false], [early, late, false], [early, late + 1, false],
  ] as const) {
    test(`${days} days, depart -${earlyMinutes}, arrive +${lateMinutes}`, () => {
      const result = check({ noticeDays: days, replacement: { earlyMinutes, lateMinutes }, accepted: false })
      expect(result.status).toBe(exempt ? 'no_compensation_reroute' : 'potential')
      if (exempt) expect(result.potentialAmount).toBe(0)
    })
  }
}
for (const km of [1500, 1501]) {
  const limit = km === 1500 ? 120 : 180
  for (const arrival of [limit - 1, limit, limit + 1]) {
    test(`${km} km reduction at ${arrival} min`, () => {
      const result = check({ km, arrival, replacement: 'outside', accepted: true })
      expect(result.reductionPercent).toBe(arrival <= limit ? 50 : 0)
      expect(result.potentialAmount).toBe((km === 1500 ? 250 : 400) / (arrival <= limit ? 2 : 1))
    })
  }
}
for (const reason of ['weather', 'atc', 'strike', 'security', 'external', 'technical', 'none'] as const) {
  test(reason, () => expect(check({ reason }).status).toBe(
    reason === 'technical' || reason === 'none' ? 'potential' : 'needs_evidence'))
}
for (const facts of [
  { noticeDays: 'unknown', replacement: 'inside' }, { replacement: 'unknown' },
  { reason: 'unknown' }, { replacement: 'outside', accepted: true, arrival: 'unknown' },
] as const) {
  test('conditional ' + JSON.stringify(facts), () => expect(check(facts).conditional).toBe(true))
}
test('declined outside offer can still be reduced when the offered arrival was within the limit', () => {
  const base = { noticeDays: 3, replacement: 'outside', accepted: false, reason: 'none' } as const
  // Paris → Athens (>1,500 km): 150 min offered arrival is outside the 2 h notice exception but inside the 3 h Art. 7(2) limit.
  expect(check({ ...base, arrival: 150 })).toMatchObject({ status: 'potential', reductionPercent: 50, potentialAmount: 200, conditional: false })
  expect(check({ ...base, arrival: 'over4' })).toMatchObject({ status: 'potential', reductionPercent: 0, potentialAmount: 400 })
  expect(check({ ...base, arrival: 'unknown' })).toMatchObject({ reductionPercent: 0, conditional: true })
})
test('declined inside offer still fits the Art. 5(1)(c) exception', () =>
  expect(check({ noticeDays: 3, replacement: 'inside', accepted: false, reason: 'none', arrival: 'unknown' })).toMatchObject({ status: 'no_compensation_reroute', conditional: false }))
test('a minute-level offer object gives the same result as the string form', () => {
  const asString = check({ noticeDays: 3, km: 2110, replacement: 'inside', accepted: true, arrival: 241 })
  const asObject = check({ noticeDays: 3, km: 2110, replacement: { earlyMinutes: 0, lateMinutes: 60 }, accepted: true, arrival: 241 })
  expect(asString).toMatchObject({ status: 'potential', reductionPercent: 0, potentialAmount: 400 })
  expect(asObject).toMatchObject({ status: asString.status, reductionPercent: asString.reductionPercent, potentialAmount: asString.potentialAmount })
  const withinString = check({ noticeDays: 3, km: 2110, replacement: 'inside', accepted: true, arrival: 150 })
  const withinObject = check({ noticeDays: 3, km: 2110, replacement: { earlyMinutes: 0, lateMinutes: 150 }, accepted: true, arrival: 150 })
  expect(withinObject.potentialAmount).toBe(withinString.potentialAmount)
})
test('unsupported case', () => {
  expect(check({ inScope: false })).toMatchObject({ status: 'out_of_scope', scope: false, potentialAmount: 0, rights: [] })
})
test('arrival alone cannot reduce compensation', () => expect(check({ arrival: 90 }).reductionPercent).toBe(0))

test('accepted inside-limit offer still needs the actual arrival inside the notice limit', () => {
  const base = { noticeDays: 3 as const, replacement: 'inside' as const, accepted: true, reason: 'none' as const }
  expect(check({ ...base, arrival: 'under2' }).status).toBe('no_compensation_reroute')
  expect(check({ ...base, arrival: 'over4' })).toMatchObject({ status: 'potential', potentialAmount: 400, conditional: false })
  expect(check({ ...base, arrival: 120 })).toMatchObject({ status: 'potential', potentialAmount: 200 })
  expect(check({ ...base, noticeDays: 10, arrival: '3to4' }).status).toBe('no_compensation_reroute')
  expect(check({ ...base, noticeDays: 10, arrival: 240 })).toMatchObject({ status: 'potential', potentialAmount: 400, conditional: false })
  expect(check({ ...base, noticeDays: 10, arrival: 239 }).status).toBe('no_compensation_reroute')
  expect(check({ ...base, noticeDays: 10, arrival: 'under2' }).status).toBe('no_compensation_reroute')
})
test('Art. 8(1) alternatives are listed only when no replacement flight was taken', () => {
  expect(check({ accepted: false }).rights).toHaveLength(2)
  expect(check({ accepted: false }).rights.join(' ')).toContain('Art. 8(1)')
  const accepted = check({ replacement: 'inside', accepted: true, arrival: 'under2' })
  expect(accepted.rights).toHaveLength(1)
  expect(accepted.rights[0]).toContain('Art. 9')
  expect(accepted.rights[0]).not.toContain('Art. 8(1)')
})

test('arriving ahead of schedule never triggers the Art. 7(2) reduction', () => {
  const base = { noticeDays: 3 as const, km: 2110, replacement: 'outside' as const, accepted: true, reason: 'none' as const }
  for (const arrival of [-60, 0, 'early', 'ontime'] as const) {
    const result = check({ ...base, arrival })
    expect(result.reductionPercent).toBe(0)
    expect(result.potentialAmount).toBe(400)
  }
  // An early arrival still satisfies the Art. 5(1)(c) notice exception when the offer fits the limits.
  expect(check({ ...base, replacement: 'inside', arrival: 'early' }).status).toBe('no_compensation_reroute')
  expect(check({ ...base, replacement: 'inside', arrival: 'ontime' }).status).toBe('no_compensation_reroute')
})
