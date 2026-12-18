import { airportCodes, airports, pair, routes, type Code } from './airports'
import { evaluate } from './eligibility'
import { blank, examples, type Case } from './examples'
import { arrivals, email, notice, outcomes, reasons, replies, type Outcome, type Reply } from './scripts'

type Step = 'call' | 'examples' | 'route' | 'from' | 'to' | 'notice' | 'boundary' | 'offer' | 'arrival' |
  'reason' | 'result' | 'reply' | 'outcome' | 'email' | 'basis'
export type State = { step: Step, facts: Case, reply?: Reply, outcome?: Outcome, from?: Code }
export const initial: State = { step: 'call', facts: examples[0] }

const quote = JSON.stringify
const text = (value: string, size = 'default') => `TextContent(${quote(value)}, "${size}")`
const heading = (value: string) => text(value, 'large-heavy')
const label = (value: string) => text(value, 'small-heavy')
const stack = (...children: string[]) => `Stack([\n${children.filter(Boolean).join(',\n')}\n], "column", "s")`
const card = (...children: string[]) => `Card([${stack(...children)}], "card")`

export function screen(state: State) {
  const { facts: f, step, reply, outcome } = state
  const result = evaluate(f)
  const amount = result.potentialAmount
  const potential = amount ? `Potential compensation €${amount}` : 'No compensation on these facts'
  let copy = ''
  const actions = new Map<string, State>()
  function button(title: string, key: string, next?: State, variant = 'secondary') {
    if (next) actions.set(key, next)
    return `Button(${quote(title)}, @ToAssistant(${quote('action:' + key)}), "${variant}", "normal", "large")`
  }
  function go(title: string, step: Step, variant = 'primary') {
    return button(title, step, { ...state, step }, variant)
  }
  function choice(title: string, key: string, step: Step, change: Partial<Case>) {
    return button(title, key, { step, facts: { ...f, ...change } })
  }
  const reset = () => button('Start over', 'reset', undefined, 'tertiary')
  const back = () => button('Back', 'back', undefined, 'tertiary')
  const basis = () => go('View basis ↗', 'basis', 'tertiary')
  const interview = () => button('Start my own case', 'start', { step: 'route', facts: blank }, 'primary')
  const question = (stage: string, title: string, ...options: string[]) =>
    stack(card(label(stage), heading(title), ...options), back(), reset())
  const ticket = () => `Card([${stack(
    `Stack([${label('● Call mode')}, ${basis()}], "row", "xs", "center", "between")`,
    heading(f.route), text('Cancelled'), 'Separator()', text(potential, 'large'),
    text(notice(f.noticeDays), 'small'),
    text(f.date === blank.date ? 'Simulated call · your own case' : 'Simulated call · synthetic case', 'small'),
    result.conditional ? label('Conditional · confirm missing details') : '',
    result.reductionPercent ? label('Includes a possible 50% reduction') : '',
  )}], "sunk")`
  const after = () => go('After the call → Email draft', 'email')
  function content(): string {
    switch (step) {
      case 'examples':
        return question('SYNTHETIC CASES', 'Try another example',
          ...examples.map((facts, i) => button(`${'ABC'[i]} · ${facts.route} · ${['3 days', 'Weather', '15 days'][i]}`,
            'example' + i, { facts, step: 'result' })), interview())
      case 'route':
        return question('01 / ROUTE', 'Which flight was cancelled?',
          text('Direct EU flights in 2026 · One booking. Amounts show the base band.'),
          ...routes.map((route, i) => choice(`${route.route} · ${Math.round(route.km).toLocaleString('en-US')} km · €${evaluate({...blank, ...route}).baseAmount} band`,
            'route' + i, 'notice', route)),
          go('Choose any two airports →', 'from', 'secondary'),
          choice('Other route or disruption', 'other', 'result', { inScope: false }))
      case 'from':
        return question('01 / ROUTE', 'Where did the flight leave from?',
          text('12 EU airports · any direction · great-circle distance decides the band.'),
          ...airportCodes.map(code => button(`${airports[code][0]} (${code})`, 'from-' + code,
            { ...state, step: 'to', from: code })))
      case 'to': {
        const from = state.from ?? 'CDG'
        return question('01 / ROUTE', `From ${airports[from][0]} — where was it going?`,
          ...airportCodes.filter(code => code !== from).map(code => {
            const route = pair(from, code)
            return button(`${airports[code][0]} (${code}) · ${Math.round(route.km).toLocaleString('en-US')} km · €${evaluate({ ...blank, ...route }).baseAmount} band`,
              'to-' + code, { ...state, step: 'notice', facts: { ...blank, ...route } })
          }))
      }
      case 'notice':
        return question('02 / NOTICE', 'When were you told?',
          choice('15+ days', 'early', 'offer', { noticeDays: '15+' }),
          go('7–14 days', 'boundary', 'secondary'),
          choice('Less than 7 days', 'late', 'offer', { noticeDays: 'under7' }),
          choice('Not sure', 'unknown', 'offer', { noticeDays: 'unknown' }))
      case 'boundary':
        return question('02 / NOTICE', 'Was it exactly 14 days?',
          choice('Exactly 14 days', '14', 'offer', { noticeDays: 14 }),
          choice('7–13 days', 'middle', 'offer', { noticeDays: '7–13' }),
          choice('Not sure', 'unknown', 'offer', { noticeDays: 'unknown' }))
      case 'offer': {
        // With 14 or more days' notice, the time limits do not change compensation (Art. 5(1)(c)(i)),
        // so only whether a replacement was offered and taken matters for the remaining rights.
        if (f.noticeDays === '15+' || f.noticeDays === 14) return question('03 / REPLACEMENT', 'Was another flight offered?',
          text('With 14 or more days’ notice, the time limits do not change compensation. Your refund and re-routing rights still apply.'),
          choice('No replacement offered / found my own way', 'none', 'reason', { replacement: 'none', accepted: false }),
          choice('Offered & accepted', 'acceptedEarly', 'reason', { replacement: 'offered', accepted: true }),
          choice('Offered & declined', 'declinedEarly', 'reason', { replacement: 'offered', accepted: false }),
          choice('Not sure', 'unknown', 'reason', { replacement: 'unknown', accepted: 'unknown' }))
        const limits = f.noticeDays === '7–13' ? 'Departure at most 2 h earlier and arrival less than 4 h later.'
          : f.noticeDays === 'under7' ? 'Departure at most 1 h earlier and arrival less than 2 h later.'
          : 'Timing depends on notice. Choose Not sure if you cannot check the limits.'
        return question('03 / REPLACEMENT', 'Was another flight offered?', text(limits),
          choice('No replacement offered / found my own way', 'none', 'reason', { replacement: 'none', accepted: false }),
          choice('Offered & accepted — inside the time limits', 'inside', 'arrival', { replacement: 'inside', accepted: true }),
          choice('Offered & accepted — outside the time limits', 'outside', 'arrival', { replacement: 'outside', accepted: true }),
          choice('Offered — outside the time limits, declined', 'declined', 'arrival', { replacement: 'outside', accepted: false }),
          choice('Offered — inside the time limits, declined', 'declinedInside', 'reason', { replacement: 'inside', accepted: false }),
          choice('Not sure', 'unknown', 'reason', { replacement: 'unknown', accepted: 'unknown' }))
      }
      case 'arrival':
        return question('04 / ARRIVAL', f.accepted === true ? 'How late did you arrive?' : 'How late would the offered flight have arrived?',
          ...(['early', 'ontime', 'under2', 120, '2to3', '3to4', 240, 'over4', 'unknown'] as const).map(arrival =>
            choice(arrivals[arrival], String(arrival), 'reason', { arrival })))
      case 'reason':
        return question('05 / REASON', 'What reason did the airline give?',
          ...(['none', 'weather', 'atc', 'technical', 'unknown'] as const).map(reason =>
            choice(reasons[reason], reason, 'result', { reason })))
      case 'result':
        if (!result.scope) return question('SCOPE', 'Outside this tool’s scope',
          text('Only direct flights between the 12 listed EU airports (any pair, both directions) on one booking cancelled in 2026 are supported. Long-haul routes, connections, delays and denied boarding are excluded.'), basis())
        return stack(card(label(f.route), heading(result.status === 'needs_evidence' ? 'Needs evidence' : potential),
          result.status === 'needs_evidence' ? text(potential, 'large') : '',
          text(notice(f.noticeDays)), text(reasons[f.reason]),
          result.conditional ? heading('Conditional · Check notice, replacement timing and reason before relying on this estimate.') : '',
          amount ? text('The airline must prove extraordinary circumstances and all reasonable measures to rely on Art. 5(3).')
            : text(result.status === 'no_compensation_notice' ? 'Notice was at least 14 days before departure.'
              : f.accepted === true ? 'You took a replacement flight that arrived inside both time limits.' : 'The replacement offer met both time limits.'),
          result.reductionPercent ? text(`Art. 7(2) · The airline may reduce €${result.baseAmount} by 50%. Some national courts also refuse this reduction when the alternative flight departed much earlier than the original; this estimate does not check departure times.`) : '',
          text(result.basis.join(' · '), 'small'), go('Enter call mode', 'call'), basis()),
          f.accepted === true
            ? card(heading('Care during the wait'), text('You chose the replacement flight (Art. 8(1)). The refund and later-flight options were alternatives to that choice, so they are not listed again.'), ...result.rights.map(r => text(r)))
            : f.replacement === 'unknown'
              ? card(heading('Your rights'), text('You were not sure whether a replacement was offered. If you took one, the Art. 8(1) options below are no longer open — only Art. 9 care applies.'), ...result.rights.map(r => text(r)))
              : card(heading('Your remaining rights'), ...result.rights.map(r => text(r))), back(), reset())
      case 'call':
        return stack(ticket(), amount ? card(heading('What did the airline say?'),
          ...(Object.keys(replies) as Reply[]).map(key => button(replies[key].label, key, { ...state, step: 'reply', reply: key })),
          button('Other answer or no call → Email draft', 'email', { ...state, step: 'email' }, 'tertiary'))
          : card(heading(f.accepted === true ? 'Ask about care during the wait' : 'Ask about your remaining rights'),
              f.replacement === 'unknown' && f.accepted !== true ? text('You were not sure whether a replacement was offered. If you took one, the Art. 8(1) options are no longer open — only Art. 9 care applies.') : '',
              ...result.rights.map(r => text(r)), after()),
          interview(), go('Try another example', 'examples', 'tertiary'), state !== initial ? back() : '')
      case 'reply': {
        const item = replies[reply!]
        const say = item.say + (reply === 'voucher' ? (result.reductionPercent === 50
          ? ` I claim €${result.baseAmount}, or €${amount} only if the Art. 7(2) reduction applies. I’d like payment by bank transfer.`
          : ` I’d like the €${amount} by bank transfer.`) : '')
        return stack(ticket(), card(heading(item.title), label('SAY THIS NEXT'), text('“' + say + '”', 'large'),
          label('ASK IN WRITING'), text(item.ask), ...item.next.map(key =>
            button(outcomes[key].label, key, { ...state, step: 'outcome', outcome: key }))), back(), reset())
      }
      case 'outcome': {
        const item = outcomes[outcome!]
        return stack(ticket(), card(heading(item.title), label('SAY THIS NEXT'), text(item.say, 'large'),
          label('WHAT IT MEANS'), text(item.meaning), after()), back(), reset())
      }
      case 'email': {
        const draft = email(f, reply, outcome)
        copy = `Subject: ${draft.subject}\n\n${draft.body}`
        return stack(card(label('AFTER THE CALL'), heading('Email draft'), text('Replace the brackets before sending.'),
          button('Copy email', 'copy', undefined, 'primary'), label(draft.subject), text(draft.body)), back(), reset())
      }
      case 'basis':
        return stack(card(heading('What this is based on'),
          text('Law as in force in 2026 — Regulation (EC) No 261/2004. Regulation (EU) 2026/2202 applies from 23 Oct 2027 and is not used here.'),
          text('Art. 5(1)(c) · Exceptions: (i) at least 14 days’ notice, (ii) 7–13 days with an offer departing at most 2 h earlier and arriving less than 4 h later, (iii) under 7 days with at most 1 h earlier and less than 2 h later.'),
          text('Art. 5(3) · The airline must prove extraordinary circumstances and all reasonable measures. A weather claim alone is insufficient.'),
          text('Art. 5(4) · The airline must prove whether and when it informed you.'),
          text('Art. 7(1) · Up to 1,500 km: €250 base. Longer intra-EU flights: €400 base.'),
          text('Art. 7(2) · A 50% reduction is possible for re-routing arriving within 2 h or 3 h respectively.'),
          text('Art. 7(3) · Cash, bank transfer or cheque. Vouchers require signed agreement.'),
          ...evaluate(examples[0]).rights.map(r => text(r)),
          text('[EUR-Lex · 261/2004](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261) · [Your Europe · Passenger rights](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm)'),
          text('General information, not legal advice. This tool covers direct flights within the EU cancelled in 2026.')), back())
    }
  }
  const program = 'root = ' + content()
  return { program, actions, copy }
}
