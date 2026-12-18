import { expect, test } from 'bun:test'
import { createParser } from '@openuidev/lang-core'
import { openuiLibrary } from '@openuidev/react-ui'
import { Renderer } from '@openuidev/react-lang'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { initial, screen, type State } from '../src/screens'
import { replies, outcomes, followText, type Reply } from '../src/scripts'
import { examples } from '../src/examples'
import { popKey, pushKey, restorePath } from '../src/history'

const parser = createParser(openuiLibrary.toJSONSchema(), openuiLibrary.root)
function checked(state: State) {
  const view = screen(state)
  const { root, meta } = parser.parse(view.program)
  expect(root?.typeName).toBe('Stack')
  expect(meta.errors).toEqual([])
  expect(meta.unresolved).toEqual([])
  expect(meta.incomplete).toBe(false)
  return view
}

function walk(...keys: string[]) {
  let view = checked(initial)
  for (const key of keys) {
    expect(view.program).toContain(`@ToAssistant("action:${key}")`)
    const state = view.actions.get(key)
    if (!state) throw Error('Missing transition ' + key)
    view = checked(state)
  }
  return view
}

test('default call rendered by the React Renderer', () => {
  const html = renderToStaticMarkup(createElement(Renderer, {
    response: checked(initial).program, library: openuiLibrary, isStreaming: false,
  }))
  for (const line of ['Paris → Athens', 'Cancelled', 'Potential compensation €400',
    'Notified 3 days before departure', 'What did the airline say?', ...Object.values(replies).map(r => r.label)]) {
    expect(html).toContain(line)
  }
})
test('basis', () => {
  const { program } = walk('basis')
  expect(program).toContain('23 Oct 2027')
  expect(program).toContain('CELEX:32004R0261')
})
test('other route', () => expect(walk('start', 'other').program).toContain('Outside this tool’s scope'))
test('interview alternatives and arrival buckets', () => {
  for (let i = 0; i < 6; i++) {
    const start = ['start', 'route' + i]
    for (const timing of [['early'], ['boundary', '14'], ['boundary', 'middle'], ['late'], ['unknown']]) {
      const offer = walk(...start, ...timing)
      for (const state of offer.actions.values()) {
        const view = checked(state)
        for (const next of view.actions.values()) {
          const nextView = checked(next)
          if (next.step === 'reason') {
            for (const result of nextView.actions.values()) checked(result)
          }
        }
      }
    }
  }
})
test('interview → possible reduction', () => {
  expect(walk('start', 'route0', 'late', 'outside', '2to3', 'technical').program).toContain('Potential compensation €200')
  expect(walk('start', 'route1', 'late', 'outside', '120', 'none').program).toContain('Potential compensation €125')
  expect(walk('start', 'route1', 'late', 'outside', 'unknown', 'none').program).toContain('Conditional')
})
for (const key of Object.keys(replies) as Reply[]) {
  const reply = replies[key]
  for (const follow of reply.next) {
    test(`${key} → ${follow} → email`, () => {
      const first = walk(key).program
      expect(first).toContain(reply.title)
      expect(first).toContain(reply.say)
      expect(first).toContain(reply.ask)
      expect(walk(key, follow).program).toContain(outcomes[follow].title)
      const draft = walk(key, follow, 'email')
      expect(draft.program).toContain('Email draft')
      expect(draft.copy).toContain(followText[follow])
      expect(draft.copy).not.toContain(outcomes[follow].label + '.')
    })
  }
}
for (const [i, headline] of ['Potential compensation €400', 'Needs evidence', 'No compensation on these facts'].entries()) {
  test('demo ' + 'ABC'[i], () => {
    const path = ['examples', 'example' + i]
    const result = walk(...path).program
    expect(result).toContain(headline)
    expect(result).toContain('Art. 8(1)')
    expect(result).toContain('Art. 9')
    const end = walk(...path, 'call', ...(i === 2 ? [] : ['weather', 'refused']), 'email')
    expect(end.copy).toContain(examples[i].route)
  })
}
test('quotes, slash and newline cannot inject a statement', () => {
  const route = 'P"aris\\Port\nother = Button("Oops")'
  const { program } = checked({ ...initial, facts: { ...initial.facts, route } })
  expect(program).toContain(JSON.stringify(route))
  expect(parser.parse(program).meta.statementCount).toBe(1)
})

test('any two of the 12 EU airports, either direction', () => {
  const fromDublin = walk('start', 'from', 'from-DUB')
  expect(fromDublin.program).toContain('From Dublin')
  expect(fromDublin.program).toContain('Athens (ATH)')
  expect(fromDublin.program).not.toContain('Dublin (DUB)')
  expect(fromDublin.program).toContain('€400 band')
  const athensToParis = walk('start', 'from', 'from-ATH', 'to-CDG')
  expect(athensToParis.program).toContain('02 / NOTICE')
  const parisToAthens = walk('start', 'from', 'from-CDG', 'to-ATH', 'late', 'none', 'none')
  expect(parisToAthens.program).toContain('Paris → Athens')
  expect(parisToAthens.program).toContain('Potential compensation €400')
})

test('opening the example list keeps the current case on the path', () => {
  const path = pushKey(['start', 'route0', 'late', 'none', 'none'], 'examples', false)
  expect(path).toEqual(['start', 'route0', 'late', 'none', 'none', 'examples'])
  expect(popKey(path)).toEqual(['start', 'route0', 'late', 'none', 'none'])
  expect(pushKey(['examples'], 'example0', false)).toEqual(['examples', 'example0'])
  expect(pushKey(['start', 'route0'], 'start', false)).toEqual(['start', 'route0', 'start'])
  expect(pushKey([], 'weather', true)).toEqual(['weather'])
})

test('accepted replacement with a late arrival is not shown as excluded', () => {
  expect(walk('start', 'route0', 'late', 'inside', 'over4', 'none').program).toContain('Potential compensation €400')
  expect(walk('start', 'route0', 'late', 'inside', 'under2', 'none').program).toContain('No compensation on these facts')
  expect(walk('start', 'route0', 'late', 'inside', 'under2', 'none').program).toContain('Care during the wait')
  expect(walk('start', 'route0', 'late', 'none', 'none').program).toContain('Your remaining rights')
})

test('restorePath keeps long action histories and rejects corrupt values', () => {
  const long = Array.from({ length: 21 }, (_, i) => 'action' + i)
  expect(restorePath(JSON.stringify(long))).toEqual(long)
  expect(restorePath(JSON.stringify(Array.from({ length: 201 }, () => 'x')))).toEqual([])
  expect(restorePath('not json')).toEqual([])
  expect(restorePath(null)).toEqual([])
})

test('a declined offer asks how late the offered flight would have arrived', () => {
  const offer = walk('start', 'route0', 'late', 'declined')
  expect(offer.program).toContain('How late would the offered flight have arrived?')
  expect(walk('start', 'route0', 'late', 'declined', '2to3', 'none').program).toContain('Potential compensation €200')
  expect(walk('start', 'route0', 'late', 'declined', 'over4', 'none').program).toContain('Potential compensation €400')
})
test('unsure replacement shows a conditional rights note', () => {
  expect(walk('start', 'route0', 'early', 'unknown', 'none').program).toContain('You were not sure whether a replacement was offered')
})

test('exactly 4 h is offered as an arrival choice', () => {
  expect(walk('start', 'route0', 'late', 'inside').program).toContain('Exactly 4 h')
  expect(walk('start', 'route0', 'boundary', 'middle', 'inside', '3to4', 'none').program).toContain('No compensation on these facts')
  expect(walk('start', 'route0', 'boundary', 'middle', 'inside', '240', 'none').program).toContain('Potential compensation €400')
})
test('the Art. 8(1) note stays in call mode when a replacement was unsure', () => {
  const call = walk('start', 'route0', 'boundary', '14', 'unknown', 'none', 'call')
  expect(call.program).toContain('You were not sure whether a replacement was offered')
  const replied = walk('start', 'route0', 'late', 'declined', '2to3', 'none', 'call', 'voucher')
  expect(replied.program).toContain('I claim €400, or €200 only if the Art. 7(2) reduction applies')
})
test('the call card labels the simulated case', () => {
  expect(checked(initial).program).toContain('Simulated call · synthetic case')
  expect(walk('start', 'route0', 'late', 'none', 'none', 'call').program).toContain('Simulated call · your own case')
})

test('14+ days notice asks only whether a replacement was offered', () => {
  const offer = walk('start', 'route0', 'early')
  expect(offer.program).toContain('Offered & accepted')
  expect(offer.program).not.toContain('inside the time limits')
  expect(walk('start', 'route0', 'early', 'acceptedEarly', 'none').program).toContain('Care during the wait')
  expect(walk('start', 'route0', 'early', 'declinedEarly', 'none').program).toContain('Your remaining rights')
})

test('14+ days accepted replacement email does not claim a time-limit finding', () => {
  const end = walk('start', 'route0', 'early', 'acceptedEarly', 'none', 'call', 'email')
  expect(end.copy).toContain('Replacement: offered. Accepted.')
  expect(end.copy).not.toContain('inside the time limits')
  expect(end.copy).not.toContain('Arrival delay: Not sure')
})

test('early arrival is a separate answer and keeps the full amount', () => {
  const arrival = walk('start', 'route0', 'late', 'outside')
  expect(arrival.program).toContain('Arrived earlier than scheduled')
  const result = walk('start', 'route0', 'late', 'outside', 'early', 'none')
  expect(result.program).toContain('Potential compensation €400')
  expect(result.program).not.toContain('€200')
})

test('an email can be drafted without picking one of the three airline answers', () => {
  const call = walk('start', 'route0', 'late', 'none', 'none', 'call')
  expect(call.program).toContain('Other answer or no call → Email draft')
  const end = walk('start', 'route0', 'late', 'none', 'none', 'call', 'email')
  expect(end.copy).toContain('Paris → Athens')
  expect(end.copy).toContain('€400')
  expect(end.copy).not.toContain('Your representative said')
})

test('on-time arrival is its own answer and keeps the full amount', () => {
  expect(walk('start', 'route0', 'late', 'outside').program).toContain('On time')
  expect(walk('start', 'route0', 'late', 'outside', 'ontime', 'none').program).toContain('Potential compensation €400')
  expect(walk('start', 'route0', 'late', 'outside', 'ontime', 'none').program).not.toContain('€200')
  expect(walk('start', 'route0', 'late', 'inside', 'ontime', 'none').program).toContain('No compensation on these facts')
})
