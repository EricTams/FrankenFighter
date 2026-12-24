import { useState, type FormEvent } from 'react'

import { GuestGame, HostGame } from './games'
import { cleanCode, isCode } from './net/room'
import { cleanName, NAME_LENGTH } from './referee'

type Screen = { at: 'home' } | { at: 'host' } | { at: 'join'; code: string }

const NAME_KEY = 'frankenfighter:name'

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

const codeFromLink = () => cleanCode(/^#\/join\/(\w+)/.exec(location.hash)?.[1] ?? '')

export function App() {
  const [screen, setScreen] = useState<Screen>({ at: 'home' })
  const [name, setName] = useState(savedName)
  const [code, setCode] = useState(codeFromLink)
  // Someone who followed a link came to join, not to open an arena.
  const [invited] = useState(() => isCode(codeFromLink()))
  const [problem, setProblem] = useState<string | null>(null)

  const goHome = () => setScreen({ at: 'home' })
  if (screen.at === 'host') return <HostGame name={name} onLeave={goHome} />
  if (screen.at === 'join') return <GuestGame name={name} code={screen.code} onLeave={goHome} />

  const go = (next: Screen) => {
    const clean = cleanName(name)
    if (!clean) return setProblem('Type your name first.')
    if (next.at === 'join' && !isCode(next.code)) {
      return setProblem('Codes are four letters and numbers. Check it and try again.')
    }
    try {
      localStorage.setItem(NAME_KEY, clean)
    } catch {
      // It only saves typing it again.
    }
    setProblem(null)
    setName(clean)
    setScreen(next)
  }
  const join = (event: FormEvent) => {
    event.preventDefault()
    go({ at: 'join', code })
  }

  return (
    <main className="menu">
      <h1>FrankenFighter</h1>
      <p>Winner stays on. Loser goes to the back of the queue.</p>
      <form onSubmit={join}>
        <label>
          Your name
          <input
            className="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_LENGTH}
            autoComplete="nickname"
            autoFocus
          />
        </label>
        <label>
          Arena code
          <input
            className="join-code"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
            maxLength={4}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
        </label>
        <button type="submit" className={invited ? 'go' : undefined}>
          Join arena
        </button>
      </form>
      {problem && <p role="alert">{problem}</p>}
      <button
        type="button"
        className={invited ? undefined : 'go'}
        onClick={() => go({ at: 'host' })}
      >
        Open a new arena
      </button>
    </main>
  )
}
