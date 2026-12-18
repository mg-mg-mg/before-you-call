export type Facts = {
  km: number
  inScope: boolean
  noticeDays: number | '15+' | '7–13' | 'under7' | 'unknown'
  replacement: 'none' | 'offered' | 'inside' | 'outside' | 'unknown' | {
    earlyMinutes: number
    lateMinutes: number
  }
  accepted: boolean | 'unknown'
  arrival: number | 'early' | 'ontime' | 'under2' | '2to3' | '3to4' | 'over4' | 'unknown' // minutes after scheduled arrival; negative = early, 0 = on time
  reason: 'none' | 'weather' | 'atc' | 'strike' | 'security' | 'external' | 'technical' | 'unknown'
}

const art8 = 'Art. 8(1) · Choose a refund within 7 days, re-routing at the earliest opportunity or a later flight at your convenience, subject to availability.'
const art9 = 'Art. 9 · Ask for meals and refreshments while waiting, two calls or emails, and a hotel with transfers if an overnight stay is needed.'

// Art. 5(1)(c)(ii)/(iii): the re-routed passenger must arrive less than 4 h (7–13 days' notice)
// or less than 2 h (under 7 days) after the scheduled arrival time.
export function arrivalWithinNoticeLimit(arrival: Facts['arrival'], lateLimit: number): boolean | 'unknown' {
  if (arrival === 'unknown') return 'unknown'
  if (arrival === 'early' || arrival === 'ontime' || arrival === 'under2') return true
  if (typeof arrival === 'number') return arrival < lateLimit
  if (arrival === '2to3') return lateLimit > 180
  if (arrival === '3to4') return lateLimit >= 240 // over 3 h and under 4 h
  return false // 240 (exactly 4 h), over4
}

export function evaluate(f: Facts) {
  if (!f.inScope || !Number.isFinite(f.km) || f.km <= 0) {
    return { scope: false, status: 'out_of_scope', baseAmount: 0, reductionPercent: 0,
      potentialAmount: 0, basis: ['Art. 3'], rights: [], conditional: false }
  }
  const short = f.km <= 1500
  const baseAmount = short ? 250 : 400
  const { noticeDays: days, replacement: offer, reason } = f
  const earlyNotice = days === '15+' || (typeof days === 'number' && days >= 14)
  const middle = days === '7–13' || (typeof days === 'number' && days >= 7 && days < 14)
  const earlyLimit = middle ? 120 : 60
  const lateLimit = middle ? 240 : 120
  const insideOffer = typeof offer === 'object'
    ? offer.earlyMinutes <= earlyLimit && offer.lateMinutes < lateLimit
    : offer === 'inside'
  const accepted = f.accepted === true
  // A passenger who accepted the replacement must actually have arrived inside the limit.
  const arrivalOk = accepted ? arrivalWithinNoticeLimit(f.arrival, lateLimit) : true
  const rerouteExempt = days !== 'unknown' && !earlyNotice && insideOffer && arrivalOk === true
  const external = ['weather', 'atc', 'strike', 'security', 'external'].includes(reason)
  const status = earlyNotice ? 'no_compensation_notice'
    : rerouteExempt ? 'no_compensation_reroute'
    : external ? 'needs_evidence' : 'potential'
  const excluded = status.startsWith('no_compensation')
  // Art. 7(2) can reduce compensation by 50% when an alternative flight was offered (accepted
  // or declined) whose arrival was within 2 h (<=1,500 km) or 3 h (>1,500 km intra-EU).
  // The arrival bucket is the actual arrival when accepted, and the offered arrival when declined.
  const offered = offer !== 'none' && offer !== 'unknown'
  const delay = f.arrival
  const within = delay === 'early' || delay === 'ontime' ? false
    : typeof delay === 'number' ? delay > 0 && delay <= (short ? 120 : 180)
    : delay === 'under2' || (!short && delay === '2to3')
  const reductionPercent = !excluded && offered && within ? 50 : 0
  const conditional = !excluded && (days === 'unknown' || offer === 'unknown' ||
    (offered && delay === 'unknown') ||
    (accepted && insideOffer && arrivalOk === 'unknown') || reason === 'unknown')
  const clause = days === 'unknown' ? '' : earlyNotice ? '(i)' : middle ? '(ii)' : '(iii)'
  const basis = [`Art. 5(1)(c)${clause}`, 'Art. 5(4)', 'Art. 8(1)', 'Art. 9']
  if (!excluded) basis.push('Art. 5(3)', 'Art. 7(1)', 'Art. 7(3)')
  if (!excluded && offered) basis.push('Art. 7(2)')
  // A passenger who took the replacement flight has used the Art. 8(1) choice; the refund
  // and later-flight alternatives are not open again. Care (Art. 9) can still be claimed.
  const rights = accepted ? [art9] : [art8, art9]
  return { scope: true, status, baseAmount, reductionPercent, conditional,
    potentialAmount: excluded ? 0 : baseAmount * (1 - reductionPercent / 100), basis, rights }
}
