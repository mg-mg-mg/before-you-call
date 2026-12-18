import { evaluate, type Facts } from './eligibility'
import type { Case } from './examples'

export const replies = {
  weather: {
    label: 'It was bad weather.',
    title: 'EXCEPTION CLAIMED · Needs evidence',
    say: 'Could you tell me which weather event affected my flight, and what alternatives you considered?',
    ask: 'Specific disruption details and all reasonable measures the airline took (Art. 5(3)).',
    next: ['provided_evidence', 'refused'],
  },
  voucher: {
    label: 'We already offered a voucher.',
    title: 'A VOUCHER NEEDS YOUR AGREEMENT',
    say: 'EU 261 compensation is paid in cash, by bank transfer or cheque unless I agree to a voucher in writing.',
    ask: 'Was the voucher offered instead of cash? A voucher needs your signed agreement (Art. 7(3)).',
    next: ['agreed_transfer', 'insist_voucher'],
  },
  denied: {
    label: 'You’re not eligible.',
    title: 'ASK FOR THE REASON IN WRITING',
    say: 'Could you tell me which exemption you are relying on, and when you say I was told?',
    ask: 'The exemption relied on and the date and time you were informed (Art. 5(4)).',
    next: ['claim_notified_in_time', 'hang_up'],
  },
} as const
export type Reply = keyof typeof replies

export const outcomes = {
  provided_evidence: {
    label: 'They provided evidence', title: 'Check the evidence',
    say: 'Could you send a written reply naming the event and the measures you took?',
    meaning: 'Under Art. 5(3), check both the specific event and all reasonable measures. Ask again if the explanation is generic.',
  },
  refused: {
    label: 'They refused', title: 'Put it in writing',
    say: 'Please send me the reason for cancellation and the steps you took in writing.',
    meaning: 'Request evidence under Art. 5(3). If notice is disputed, the airline must prove when it informed you (Art. 5(4)).',
  },
  agreed_transfer: {
    label: 'They agreed to bank transfer', title: 'Get the payment confirmed',
    say: 'Please confirm the transfer amount and payment date in writing.',
    meaning: 'Keep their confirmation with your booking record.',
  },
  insist_voucher: {
    label: 'They insist on voucher only', title: 'You do not have to accept a voucher',
    say: 'Art. 7(3) requires my written agreement for a voucher. Please pay the compensation in cash, by bank transfer or by cheque.',
    meaning: 'Art. 7(3) requires your signed agreement for a voucher. Ask for any voucher terms in writing first.',
  },
  claim_notified_in_time: {
    label: 'They claim I was told in time', title: 'Make them show the message',
    say: 'Could you send a copy of the message showing the date and time you notified me?',
    meaning: 'The airline must prove whether and when you were informed (Art. 5(4)).',
  },
  hang_up: {
    label: 'They hang up', title: 'A refused call is not a refused claim',
    say: 'My call ended before this was resolved. Please respond to my claim in writing.',
    meaning: 'Email the airline. If they still refuse, contact a national enforcement body (NEB) or European Consumer Centre.',
  },
}
export type Outcome = keyof typeof outcomes
export const followText: Record<Outcome, string> = {
  provided_evidence: 'The airline said on the call that it had provided evidence, and I asked for a written reply naming the event and the measures taken.',
  refused: 'The airline refused on the call to put the reason in writing. Please send me the reason for cancellation and the steps you took in writing.',
  agreed_transfer: 'The airline agreed on the call to pay by bank transfer. Please confirm the transfer amount and payment date in writing.',
  insist_voucher: 'The airline said on the call that it would offer a voucher only. Art. 7(3) requires my written agreement for a voucher; please pay the compensation in cash, by bank transfer or by cheque.',
  claim_notified_in_time: 'The airline said on the call that I was told in time. Please send a copy of the message showing the date and time you notified me.',
  hang_up: 'The call ended before this was resolved. Please respond to my claim in writing.',
}
export const reasons = {
  none: 'No reason yet', weather: 'Weather', atc: 'ATC / strike', strike: 'Strike',
  technical: 'Technical or crew', security: 'Security', external: 'Other external event', unknown: 'Not sure',
}
export const arrivals = {
  early: 'Arrived earlier than scheduled', ontime: 'On time', under2: 'Under 2 h late', 120: 'Exactly 2 h late',
  '2to3': 'Over 2 h to 3 h late', '3to4': 'Over 3 h to under 4 h late', 240: 'Exactly 4 h late', over4: 'Over 4 h late', unknown: 'Not sure',
}

export function notice(days: Facts['noticeDays']) {
  if (days === 'unknown') return 'Notice timing unknown'
  return `Notified ${days === 'under7' ? 'less than 7' : days} ${days === 1 ? 'day' : 'days'} before departure`
}

export function email(f: Case, reply?: Reply, outcome?: Outcome) {
  const result = evaluate(f)
  const amount = result.potentialAmount
  const flight = `cancelled flight ${f.route} on ${f.date}`
  const subject = amount
    ? result.reductionPercent === 50
      ? `EU 261 compensation — ${flight} — €${amount} if the 50% reduction applies (base €${result.baseAmount})`
      : `EU 261 compensation — ${flight} — €${amount}`
    : `EU 261 assistance — ${flight}`
  const delay = typeof f.arrival === 'number' ? f.arrival + ' minutes' : arrivals[f.arrival]
  const offer = typeof f.replacement === 'object'
    ? `${f.replacement.earlyMinutes} min early departure, ${f.replacement.lateMinutes} min late arrival`
    : ({ none: 'none', offered: 'offered', inside: 'offered, inside the time limits', outside: 'offered, outside the time limits', unknown: 'uncertain' })[f.replacement]
  const offerNote = f.accepted === true
    ? ` Accepted.${f.arrival !== 'unknown' ? ' Arrival delay: ' + delay + '.' : ''}`
    : f.accepted === false && (f.replacement === 'inside' || f.replacement === 'outside' || f.replacement === 'offered')
      ? ` Declined.${f.arrival !== 'unknown' ? ' Offered flight arrival delay: ' + delay + '.' : ''}`
      : ''
  const call = reply ? `\nYour representative said “${replies[reply].label}”` : ''
  const follow = outcome ? ` ${followText[outcome]}` : ''
  const hadReason = f.reason !== 'none' && f.reason !== 'unknown'
  const baseReason = f.reason === 'none' ? 'not stated' : f.reason === 'unknown' ? 'not sure' : reasons[f.reason]
  const reasonLine = reply === 'weather' && !hadReason
    ? outcome === 'provided_evidence'
      ? 'Reason given: not stated. On the call the airline said it was bad weather and said it had evidence; please send the specific disruption details and the reasonable measures taken in writing (Art. 5(3)).'
      : 'Reason given: not stated. On the call the airline said it was bad weather; no evidence has been provided yet.'
    : reply === 'weather' && f.reason !== 'weather'
      ? `Reason given: ${baseReason}. On the call the airline also said it was bad weather.`
      : `Reason given: ${baseReason}.`
  const accepted = f.accepted === true
  const request = amount
    ? result.reductionPercent === 50
      ? `I claim €${result.baseAmount} under Art. 7(1). The airline may reduce this by 50% under Art. 7(2) only if the offered alternative flight’s arrival met the 2-hour (or 3-hour for flights over 1,500 km) limit, and some national courts also refuse that reduction when the alternative departed much earlier than the original; please confirm the alternative flight’s departure and arrival times. On the facts above I request €${amount} by bank transfer within 14 days if that condition is met. I do not agree to a voucher.`
      : `I request €${amount} by bank transfer within 14 days if eligible. I do not agree to a voucher.`
    : accepted
      ? 'Please confirm in writing the assistance provided while I waited (meals and refreshments, two calls or emails, and a hotel with transfers if an overnight stay was needed) under Art. 9.'
      : f.replacement === 'unknown'
        ? 'Please confirm my refund or re-routing options and applicable care in writing within 14 days. If I was offered and took a replacement flight, please treat this request as covering Art. 9 assistance only, as the Art. 8(1) choice has already been made.'
        : 'Please confirm my refund or re-routing options and applicable care in writing within 14 days.'
  const body = `Dear airline team,

I am [your name], writing about my ${flight}, flight [number], booking [reference].
${notice(f.noticeDays)}. ${reasonLine}
Replacement: ${offer}.${offerNote}${call}${follow}

Under Regulation (EC) No 261/2004 (${result.basis.join(', ')}), ${request}
Please confirm the timing of notice and supply the original message. If you rely on an exemption, identify it and provide evidence of the specific disruption and all reasonable measures taken.${reply === 'voucher' ? ' Please confirm whether the voucher replaced a cash offer.' : ''}

Kind regards,
[your name]

This is not legal advice.`
  return { subject, body }
}
