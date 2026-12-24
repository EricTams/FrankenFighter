import { useEffect, useRef, useState } from 'react'

import { Lobby } from './Lobby'
import { MatchScreen } from './MatchScreen'
import { randomUUID } from './net/randomId'
import { hostRoom, joinRoom, type GuestRoom, type HostRoom } from './net/room'
import { cleanName, createReferee, parseIntent, type Intent, type View } from './referee'
import { useWakeLock } from './useWakeLock'

/** Sent in every greeting: the relay is shared with other games. */
const GAME = 'frankenfighter'
/** Raise when the messages change, so an old cached page is told to reload. */
const VERSION = 1

type HostMessage = { t: 'view'; view: View } | { t: 'old' } | { t: 'bye' }

interface GameProps {
  name: string
  onLeave: () => void
}

/** The device that opened the arena. It runs the referee, and plays like anyone else. */
export function HostGame({ name, onLeave }: GameProps) {
  useWakeLock(true)
  const act = useRef<(intent: Intent) => void>(() => {})
  const sayBye = useRef<() => void>(() => {})
  const [code, setCode] = useState<string | null>(null)
  const [trouble, setTrouble] = useState<'retrying' | 'final' | null>(null)
  const [view, setView] = useState<View | null>(null)

  useEffect(() => {
    const ME = 'host'
    /** Each guest's current connection, and the device it belongs to. */
    const guests = new Map<string, string>()
    let room: HostRoom | null = null
    const tell = (conn: string, message: HostMessage) => room?.send(conn, message)

    const referee = createReferee(() => {
      setView(referee.view(ME))
      for (const [conn, id] of guests) tell(conn, { t: 'view', view: referee.view(id) })
    })

    room = hostRoom({
      onReady(claimed) {
        setCode(claimed)
        setTrouble(null)
      },
      onMessage(conn, message) {
        if (typeof message !== 'object' || message === null) return
        const m = message as Record<string, unknown>
        if (m['t'] === 'hello') {
          const wanted = cleanName(m['name'])
          if (m['game'] !== GAME || typeof m['id'] !== 'string' || !wanted) return
          if (m['v'] !== VERSION) return tell(conn, { t: 'old' })
          // Prefixed, so no guest can claim to be the host.
          const id = `guest:${m['id']}`
          // The same device again: its old connection is a dead one.
          for (const [old, owner] of guests) if (owner === id) guests.delete(old)
          guests.set(conn, id)
          referee.join(id, wanted)
          return
        }
        const id = guests.get(conn)
        if (!id) return
        if (m['t'] === 'bye') {
          guests.delete(conn)
          referee.leave(id)
          return
        }
        const intent = parseIntent(message)
        if (intent) referee.act(id, intent)
      },
      onGone(conn) {
        const id = guests.get(conn)
        guests.delete(conn)
        if (id) referee.drop(id)
      },
      onTrouble: (final) => setTrouble(final ? 'final' : 'retrying'),
    })

    referee.join(ME, name)
    act.current = (intent) => referee.act(ME, intent)
    sayBye.current = () => {
      for (const conn of guests.keys()) tell(conn, { t: 'bye' })
    }
    return () => {
      referee.stop()
      room.close()
    }
  }, [name])

  const leave = () => {
    sayBye.current()
    onLeave()
  }
  const notice =
    trouble === 'final'
      ? 'The arena lost its connection for good. Leave and open another.'
      : trouble
        ? 'Cannot reach the game server. Trying again…'
        : null
  if (!view || !code) return <Lobby code={code} view={view} notice={notice} onLeave={leave} />
  return (
    <Play
      code={code}
      view={view}
      send={(intent) => act.current(intent)}
      notice={notice}
      onLeave={leave}
      leaveLabel="Close arena"
    />
  )
}

/** Remembered for this tab, so reloading or reconnecting gets the same place back. */
function deviceId(): string {
  const key = 'frankenfighter:id'
  try {
    const id = sessionStorage.getItem(key) ?? randomUUID()
    sessionStorage.setItem(key, id)
    return id
  } catch {
    return randomUUID()
  }
}

/** Everyone else, who sees only what the host sends. */
export function GuestGame({ name, code, onLeave }: GameProps & { code: string }) {
  useWakeLock(true)
  const room = useRef<GuestRoom | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [notice, setNotice] = useState<string | null>(`Joining ${code}…`)
  const [over, setOver] = useState(false)

  useEffect(() => {
    const id = deviceId()
    let quiet: ReturnType<typeof setTimeout> | undefined
    const end = (why: string) => {
      setNotice(why)
      setOver(true)
      r.close()
    }
    const r = joinRoom(code, {
      onOpen() {
        r.send({ t: 'hello', game: GAME, v: VERSION, id, name })
        // Some other game's room would never answer that.
        quiet = setTimeout(() => setNotice(`${code} is not answering. Check the code.`), 5000)
      },
      onMessage(message) {
        if (typeof message !== 'object' || message === null) return
        const m = message as HostMessage
        clearTimeout(quiet)
        if (m.t === 'view') {
          setView(m.view)
          setNotice(null)
        } else if (m.t === 'old') {
          end('This page is out of date. Reload it, and have the host do the same.')
        } else if (m.t === 'bye') {
          end('The host closed the arena.')
        }
      },
      onTrouble(noRoom) {
        clearTimeout(quiet)
        setNotice(
          noRoom ? `No arena is open with the code ${code}. Still looking…` : 'Reconnecting…',
        )
      },
    })
    room.current = r
    return () => {
      clearTimeout(quiet)
      r.close()
    }
  }, [code, name])

  const leave = () => {
    room.current?.send({ t: 'bye' })
    onLeave()
  }
  if (over || !view) return <Lobby code={null} view={null} notice={notice} onLeave={leave} />
  return (
    <Play
      code={code}
      view={view}
      send={(intent) => room.current?.send(intent)}
      notice={notice}
      onLeave={leave}
      leaveLabel="Leave"
    />
  )
}

interface PlayProps {
  code: string
  view: View
  send: (intent: Intent) => void
  notice: string | null
  onLeave: () => void
  leaveLabel: string
}

function Play(props: PlayProps) {
  // The fight screen stays mounted between matches, but not with nobody to fight.
  return props.view.phase === 'waiting' ? <Lobby {...props} /> : <MatchScreen {...props} />
}
