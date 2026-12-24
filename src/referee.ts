import { MONSTERS, SLOTS, type Build, type Slot } from './parts'
import { HEARTS, settle, SLOT_ATTACKS, type Choice, type Round, type Side } from './rules'
import { pickWinLine } from './winLines'

/**
 * Runs the arena: winner stays on, loser goes to the back of the queue.
 *
 * It holds the whole truth and every deadline, and lives on the host's device.
 * Players send intents, and each is shown a `View` with others' secrets left out.
 */
export type Phase = 'waiting' | 'build' | 'countdown' | 'pick' | 'resolve' | 'won'

export type Intent =
  /** `m` and `n` say which match and round it was for, so a late one is ignored. */
  | { t: 'ready'; build: Build; m: number }
  | { t: 'pick'; slot: Slot; n: number }
  /** Watch without queueing, or come back to the end of the queue. */
  | { t: 'sit'; out: boolean }

export interface Win {
  winner: Side
  name: string
  head: Build['head']
  line: string
}

export interface View {
  /** Which fighter you are, or null when watching. */
  seat: Side | null
  phase: Phase
  /** Just called up to face the winner. */
  calledUp: boolean
  sittingOut: boolean
  names: [string | null, string | null]
  /** Null while secret. */
  builds: [Build | null, Build | null]
  ready: [boolean, boolean]
  picked: [boolean, boolean]
  hearts: [number, number]
  /** Match and round counters. Neither ever goes back. */
  m: number
  n: number
  round: Round | null
  win: Win | null
  /** Milliseconds left to build or pick, as this was sent. */
  endsIn: number | null
  /** Wins in a row, for the reigning fighter's side. */
  streak: { side: Side; wins: number } | null
  queue: string[]
  /** Your place in the queue, from 0. */
  place: number | null
}

export const BUILD_MS = 10_000
export const PICK_MS = 5_000
/** Extra time for something sent at the last moment to arrive. */
const GRACE_MS = 600
/** "3, 2, 1, Fight!", and a breath. */
const COUNTDOWN_MS = 2_950
/** The pause to show who beat whom, before the blows are thrown. */
export const SHOWDOWN_MS = 1_800
/** After that, long enough for the slowest knockout to finish. */
const ROUND_MS = SHOWDOWN_MS + 2_700
const WIN_MS = 6_000
/** How long a dropped player's place is kept. */
const DROP_MS = 15_000

interface Person {
  name: string
  here: boolean
  out: boolean
  dropped?: ReturnType<typeof setTimeout>
}

const any = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)]!
export const randomBuild = (): Build => ({
  head: any(MONSTERS),
  middle: any(MONSTERS),
  bottom: any(MONSTERS),
})

export type Referee = ReturnType<typeof createReferee>

export function createReferee(onChange: () => void) {
  const people = new Map<string, Person>()
  let queue: string[] = []
  let seats: [string | null, string | null] = [null, null]
  let arrived: [boolean, boolean] = [false, false]
  let champion: { id: string; wins: number } | null = null

  let phase: Phase = 'waiting'
  let builds: [Build | null, Build | null] = [null, null]
  let picks: [Slot | null, Slot | null] = [null, null]
  let hearts: [number, number] = [HEARTS, HEARTS]
  let round: Round | null = null
  let win: Win | null = null
  let m = 0
  let n = 0
  let deadline: number | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const later = (ms: number, run: () => void) => {
    clearTimeout(timer)
    timer = setTimeout(run, ms)
  }
  const allow = (ms: number, run: () => void) => {
    deadline = performance.now() + ms
    later(ms + GRACE_MS, run)
  }

  /** Call up whoever is next, and start if there are two to fight. */
  function callUp() {
    clearTimeout(timer)
    deadline = null
    builds = [null, null]
    picks = [null, null]
    hearts = [HEARTS, HEARTS]
    round = null
    win = null
    arrived = [false, false]
    for (const side of [0, 1] as const) {
      if (seats[side]) continue
      const next = queue.find((id) => people.get(id)!.here)
      if (!next) break
      queue = queue.filter((id) => id !== next)
      seats[side] = next
      arrived[side] = true
    }
    if (!seats[0] || !seats[1]) {
      phase = 'waiting'
      return
    }
    phase = 'build'
    m += 1
    allow(BUILD_MS, () => {
      builds = [builds[0] ?? randomBuild(), builds[1] ?? randomBuild()]
      startCountdown()
    })
  }

  function startCountdown() {
    phase = 'countdown'
    deadline = null
    later(COUNTDOWN_MS, startPick)
    onChange()
  }

  function startPick() {
    phase = 'pick'
    n += 1
    picks = [null, null]
    round = null
    allow(PICK_MS, () => {
      picks = [picks[0] ?? any(SLOTS), picks[1] ?? any(SLOTS)]
      play()
    })
    onChange()
  }

  function play() {
    const choose = (side: Side): Choice => {
      const slot = picks[side]!
      return { attack: SLOT_ATTACKS[slot], monster: builds[side]![slot] }
    }
    round = settle(hearts, [choose(0), choose(1)])
    phase = 'resolve'
    deadline = null
    later(ROUND_MS, finishRound)
    onChange()
  }

  function finishRound() {
    const { damage } = round!
    hearts = [Math.max(0, hearts[0] - damage[0]), Math.max(0, hearts[1] - damage[1])]
    if (hearts[0] && hearts[1]) return startPick()
    const winner: Side = hearts[0] ? 0 : 1
    const id = seats[winner]!
    const { head } = builds[winner]!
    champion = { id, wins: champion?.id === id ? champion.wins + 1 : 1 }
    win = { winner, name: people.get(id)!.name, head, line: pickWinLine(head) }
    phase = 'won'
    later(WIN_MS, () => {
      const loser: Side = winner === 0 ? 1 : 0
      const beaten = seats[loser]
      seats[loser] = null
      if (beaten) queue.push(beaten)
      callUp()
      onChange()
    })
    onChange()
  }

  /** Take someone out of the fight or the queue. */
  function stepDown(id: string) {
    queue = queue.filter((q) => q !== id)
    if (champion?.id === id) champion = null
    const side = seats.indexOf(id)
    if (side < 0) return
    seats[side] = null
    // A finished match is left on show; the next one starts by itself.
    if (phase !== 'won') callUp()
  }

  function remove(id: string) {
    const person = people.get(id)
    if (!person) return
    clearTimeout(person.dropped)
    stepDown(id)
    people.delete(id)
    onChange()
  }

  /** The name asked for, numbered if someone here already has it. */
  function freeName(wanted: string, id: string): string {
    const taken = new Set(
      [...people].filter(([other]) => other !== id).map(([, p]) => p.name.toLowerCase()),
    )
    let name = wanted
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${wanted} ${i}`
    return name
  }

  return {
    join(id: string, wanted: string) {
      const name = freeName(wanted, id)
      const known = people.get(id)
      if (known) {
        clearTimeout(known.dropped)
        known.here = true
        known.name = name
      } else {
        people.set(id, { name, here: true, out: false })
        queue.push(id)
      }
      if (phase === 'waiting') callUp()
      onChange()
    },
    /** Lost, perhaps only for a moment. The clocks carry on without them. */
    drop(id: string) {
      const person = people.get(id)
      if (!person) return
      person.here = false
      clearTimeout(person.dropped)
      person.dropped = setTimeout(() => remove(id), DROP_MS)
      onChange()
    },
    leave: remove,
    act(id: string, intent: Intent) {
      const person = people.get(id)
      if (!person) return
      if (intent.t === 'sit') {
        if (person.out === intent.out) return
        person.out = intent.out
        if (intent.out) stepDown(id)
        else {
          queue.push(id)
          if (phase === 'waiting') callUp()
        }
        onChange()
        return
      }
      const side = seats.indexOf(id) as Side | -1
      if (side === -1) return
      if (intent.t === 'ready' && phase === 'build' && intent.m === m && !builds[side]) {
        builds[side] = intent.build
        if (builds[0] && builds[1]) startCountdown()
        else onChange()
      } else if (intent.t === 'pick' && phase === 'pick' && intent.n === n && !picks[side]) {
        picks[side] = intent.slot
        if (picks[0] && picks[1]) play()
        else onChange()
      }
    },
    view(id: string): View {
      const at = seats.indexOf(id)
      const seat = at < 0 ? null : (at as Side)
      const nameOf = (who: string | null) => (who ? (people.get(who)?.name ?? null) : null)
      const secret = phase === 'build' || phase === 'waiting'
      const place = queue.indexOf(id)
      const reigning = champion ? seats.indexOf(champion.id) : -1
      return {
        seat,
        phase,
        calledUp: seat !== null && arrived[seat] && !arrived[seat === 0 ? 1 : 0],
        sittingOut: people.get(id)?.out ?? false,
        names: [nameOf(seats[0]), nameOf(seats[1])],
        builds: [
          secret && seat !== 0 ? null : builds[0],
          secret && seat !== 1 ? null : builds[1],
        ],
        ready: [builds[0] !== null, builds[1] !== null],
        picked: [picks[0] !== null, picks[1] !== null],
        hearts: [...hearts],
        m,
        n,
        round,
        win,
        endsIn: deadline === null ? null : Math.max(0, deadline - performance.now()),
        streak: reigning < 0 ? null : { side: reigning as Side, wins: champion!.wins },
        queue: queue.map((q) => people.get(q)!.name),
        place: place < 0 ? null : place,
      }
    },
    stop() {
      clearTimeout(timer)
      for (const p of people.values()) clearTimeout(p.dropped)
    },
  }
}

export const NAME_LENGTH = 12

/** A name fit to show everyone, or null if there is nothing left of it. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()
  return [...name].slice(0, NAME_LENGTH).join('').trim() || null
}

/** An intent from another device, or null if it is not a sound one. */
export function parseIntent(value: unknown): Intent | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (v['t'] === 'sit') return { t: 'sit', out: v['out'] === true }
  if (v['t'] === 'pick') {
    const slot = SLOTS.find((s) => s === v['slot'])
    return slot && typeof v['n'] === 'number' ? { t: 'pick', slot, n: v['n'] } : null
  }
  if (v['t'] === 'ready' && typeof v['build'] === 'object' && v['build'] !== null) {
    const sent = v['build'] as Record<string, unknown>
    const [head, middle, bottom] = SLOTS.map((s) => MONSTERS.find((x) => x === sent[s]))
    if (!head || !middle || !bottom || typeof v['m'] !== 'number') return null
    return { t: 'ready', build: { head, middle, bottom }, m: v['m'] }
  }
  return null
}
