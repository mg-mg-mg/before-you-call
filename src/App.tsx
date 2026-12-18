import { useEffect, useRef, useState } from 'react'
import { Renderer } from '@openuidev/react-lang'
import { openuiLibrary } from '@openuidev/react-ui'
import { initial, screen } from './screens'
import { popKey, pushKey, restorePath } from './history'

const storageKey = 'before-you-call:v1'

function restore() {
  try {
    return restorePath(localStorage.getItem(storageKey))
  } catch {
    return []
  }
}

async function copyEmail(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return 'Email copied'
  } catch {
    const field = document.createElement('textarea')
    field.value = value
    field.style.position = 'fixed'
    field.style.top = '-10000px'
    const focused = document.activeElement
    document.body.append(field)
    try {
      field.select()
      if (document.execCommand('copy')) return 'Email copied'
    } catch { /* Manual selection remains available. */ }
    finally {
      field.remove()
      if (focused instanceof HTMLElement) focused.focus()
    }
    return 'Copy unavailable. Select and copy the draft below.'
  }
}

export default function App() {
  const [path, setPath] = useState(restore)
  const [message, setMessage] = useState('')
  const main = useRef<HTMLElement>(null)
  let state = initial
  for (const key of path) {
    const next = screen(state).actions.get(key)
    if (!next) {
      state = initial
      break
    }
    state = next
  }
  const { program, copy, actions } = screen(state)
  useEffect(() => {
    try {
      if (path.length) localStorage.setItem(storageKey, JSON.stringify(path))
      else localStorage.removeItem(storageKey)
    } catch { setMessage('Local storage unavailable. This case is temporary.') }
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [path])

  function handle(message: string) {
    if (!message.startsWith('action:')) return
    const key = message.slice(7)
    setMessage('')
    if (key === 'copy') void copyEmail(copy).then(setMessage)
    else if (key === 'reset') setPath([])
    else if (key === 'back') setPath(popKey(path))
    else if (actions.has(key)) setPath(pushKey(path, key, state === initial))
  }

  return <>
    <header>
      <h1><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 6h18v15H15l-6 5v-5H7Z" /><path d="M12 13v2m4-5v8m4-6v4" /></svg>Before You Call</h1>
      <small>Not legal advice · EU 261 (2026)</small>
    </header>
    <main ref={main} tabIndex={-1} aria-label="Call guide" data-step={state.step}>
      <Renderer response={program} library={openuiLibrary} isStreaming={false}
        onAction={event => handle(event.humanFriendlyMessage)} />
    </main>
    <div role="status">{message}</div>
    <details>
      <summary>View OpenUI Lang</summary>
      <pre>{program}</pre>
    </details>
  </>
}
