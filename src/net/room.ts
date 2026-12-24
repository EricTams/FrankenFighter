import { randomUUID } from './randomId'
import { CLOSE, parseJson, roomPath, type ClientToRelay, type HostToRelay } from './relayProtocol'
import { openRelaySocket, relayRoomUrl, type RelaySocket } from './relaySocket'

/**
 * Two-way messages between the host's device and its guest, through the relay
 * ArtSlicer and IceBreakers use. The relay carries strings and reads none of
 * them, so one serves every game. Its address is public: every player dials it.
 *
 * It only accepts pages from erictams.github.io, localhost and the LAN, so a
 * page opened straight from disk cannot play online.
 */
const RELAY: string =
  import.meta.env.VITE_RELAY_URL || 'wss://artslicer-relay.artslicer-relay.workers.dev'

/** No 0/O, 1/I/L, 5/S, 8/B: codes get read aloud. The relay checks this too. */
const ALPHABET = 'ACDEFGHJKMNPQRTUVWXY2346789'
const CODE_LENGTH = 4

export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const isCode = (code: string) =>
  code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c))
export const joinUrl = (code: string) =>
  `${location.origin}${import.meta.env.BASE_URL}#/join/${code}`

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('')
}

const retryDelay = (attempt: number) => Math.min(800 * 2 ** attempt, 8000)

/** Phones lock and tabs freeze: coming back is when to notice a dead socket. */
function onReturn(check: () => void): () => void {
  const listener = () => {
    if (document.visibilityState === 'visible') check()
  }
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

export interface HostRoom {
  send(guest: string, message: object): void
  close(): void
}

export interface HostRoomHandlers {
  onReady(code: string): void
  onMessage(guest: string, message: unknown): void
  onGone(guest: string): void
  /** Offline and retrying, or, when `final`, not coming back. */
  onTrouble(final: boolean): void
}

export function hostRoom(handlers: HostRoomHandlers): HostRoom {
  const guests = new Set<string>()
  // Proves the room is ours when reclaiming it after a dropped connection.
  const key = randomUUID()
  let code = newCode()
  let claimed = false
  let rerolls = 0
  let attempt = 0
  let closed = false
  let socket: RelaySocket | null = null
  let retry: ReturnType<typeof setTimeout> | undefined

  function claim() {
    clearTimeout(retry)
    const url = relayRoomUrl(RELAY, roomPath(code), { role: 'host', key })
    socket = openRelaySocket(url, {
      onOpen() {},
      onFrame({ t, c, d }) {
        if (t === 'ready') {
          claimed = true
          attempt = 0
          handlers.onReady(code)
        } else if (t === 'open' && typeof c === 'string') {
          guests.add(c)
        } else if (t === 'msg' && typeof c === 'string' && typeof d === 'string') {
          handlers.onMessage(c, parseJson(d))
        } else if (t === 'close' && typeof c === 'string') {
          if (guests.delete(c)) handlers.onGone(c)
        }
      },
      onDrop(reason) {
        socket = null
        if (closed) return
        const lost = [...guests]
        guests.clear()
        lost.forEach(handlers.onGone)
        if (reason === CLOSE.taken && !claimed && rerolls < 5) {
          rerolls += 1
          code = newCode()
          claim()
          return
        }
        const final = reason === CLOSE.replaced || reason === CLOSE.badRequest
        handlers.onTrouble(final)
        if (!final) retry = setTimeout(claim, retryDelay(attempt++))
      },
    })
  }

  const stopWatching = onReturn(() => {
    if (closed) return
    if (socket) socket.probe()
    else claim()
  })
  claim()

  const send = (frame: HostToRelay) => socket?.send(frame)
  return {
    send(guest, message) {
      if (guests.has(guest)) send({ t: 'send', c: guest, d: JSON.stringify(message) })
    },
    close() {
      closed = true
      stopWatching()
      clearTimeout(retry)
      socket?.close()
    },
  }
}

export interface GuestRoom {
  send(message: object): void
  close(): void
}

export interface GuestRoomHandlers {
  onOpen(): void
  onMessage(message: unknown): void
  /** Not connected, and trying again. `noRoom` when nobody holds that code. */
  onTrouble(noRoom: boolean): void
}

export function joinRoom(code: string, handlers: GuestRoomHandlers): GuestRoom {
  const url = relayRoomUrl(RELAY, roomPath(code), { role: 'client' })
  let attempt = 0
  let closed = false
  let ready = false
  let socket: RelaySocket | null = null
  let retry: ReturnType<typeof setTimeout> | undefined

  function dial() {
    clearTimeout(retry)
    socket = openRelaySocket(url, {
      onOpen() {},
      onFrame({ t, d }) {
        if (t === 'ready') {
          ready = true
          attempt = 0
          handlers.onOpen()
        } else if (t === 'msg' && typeof d === 'string') {
          handlers.onMessage(parseJson(d))
        }
      },
      onDrop(reason) {
        socket = null
        ready = false
        if (closed) return
        handlers.onTrouble(reason === CLOSE.noHost)
        retry = setTimeout(dial, retryDelay(attempt++))
      },
    })
  }

  const stopWatching = onReturn(() => {
    if (closed) return
    if (socket) socket.probe()
    else dial()
  })
  dial()

  return {
    send(message) {
      const frame: ClientToRelay = { t: 'msg', d: JSON.stringify(message) }
      if (ready) socket?.send(frame)
    },
    close() {
      closed = true
      stopWatching()
      clearTimeout(retry)
      socket?.close()
    },
  }
}
