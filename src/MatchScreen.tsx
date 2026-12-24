import { useCallback, useEffect, useRef, useState } from 'react'

import { Arena } from './Arena'
import { Banner } from './Banner'
import { Cycles } from './Cycles'
import { HIT_AT, newFight, startRound, type Fight } from './fight'
import { Hearts } from './Hearts'
import { Invite } from './Lobby'
import {
  MONSTER_NAMES,
  MONSTERS,
  partUrl,
  SLOTS,
  type Build,
  type Monster,
  type PartName,
  type Slot,
} from './parts'
import { BUILD_MS, PICK_MS, randomBuild, SHOWDOWN_MS, type Intent, type View } from './referee'
import { SLOT_ATTACKS, type Side } from './rules'
import { announce, COUNTDOWN, isMuted, playAttack, setMuted } from './sound'
import { Showdown } from './Showdown'
import { WinScreen } from './WinScreen'

/** The same silhouette whatever is behind it, so its shape gives nothing away. */
const SECRET_BUILD: Build = { head: 'oldMan', middle: 'oldMan', bottom: 'oldMan' }

const SLOT_NAMES: Record<Slot, string> = { head: 'head', middle: 'torso', bottom: 'legs' }
const SLOT_ICONS: Record<Slot, PartName> = { head: 'Head', middle: 'Hand', bottom: 'Foot' }

/** Laid out like the grid. */
const KEYS = ['q', 'w', 'e', 'a', 's', 'd', 'z', 'x', 'c']

/** The attack sounds build up for this long before their loudest moment. */
const SOUND_LEAD = 150

interface Props {
  code: string
  view: View
  send: (intent: Intent) => void
  onLeave: () => void
  leaveLabel: string
  /** Something to say about the connection, over everything else. */
  notice: string | null
}

export function MatchScreen({ code, view, send, onLeave, leaveLabel, notice }: Props) {
  const { seat, phase, m, n, round, win } = view
  // Kept between matches, so players start from the fighter they last built.
  const [draft, setDraft] = useState(randomBuild)
  const [chosen, setChosen] = useState<{ n: number; slot: Slot } | null>(null)
  const [hearts, setHearts] = useState(view.hearts)
  const [word, setWord] = useState<string | null>(null)
  const [striking, setStriking] = useState(false)
  const [muted, setMutedState] = useState(isMuted)
  const invite = useRef<HTMLDialogElement>(null)
  const fight = useRef<Fight>(newFight(SECRET_BUILD, SECRET_BUILD))
  const finishItSaid = useRef(false)

  const building = phase === 'build' && seat !== null && !view.ready[seat]
  const picking = phase === 'pick' && seat !== null && !view.picked[seat]
  /** In the queue, getting a fighter ready for when they are called up. */
  const planning = seat === null && !view.sittingOut
  const editing = building || planning
  const own = seat === null ? null : (view.builds[seat] ?? draft)
  const shown = planning ? draft : own

  const onHearts = useCallback((left: [number, number]) => {
    setHearts(left)
    if (Math.min(...left) === 1 && !finishItSaid.current) {
      finishItSaid.current = true
      announce('finishIt')
    }
  }, [])

  // Show each body, or a silhouette while it is a secret.
  const [left, right] = ([0, 1] as const).map((s) => (s === seat ? own : view.builds[s]))
  useEffect(() => {
    ;[left, right].forEach((build, s) => {
      const fighter = fight.current[s as Side]
      fighter.build = build ?? SECRET_BUILD
      fighter.hidden = !build
    })
  }, [left, right])

  // Each new phase: put the fighters in their places, and say what it is.
  const latest = useRef(view)
  latest.current = view
  useEffect(() => {
    const now = latest.current
    if (phase !== 'won') {
      for (const side of [0, 1] as const) {
        fight.current[side].action = null
        fight.current[side].incoming = 0
        fight.current[side].hearts = now.hearts[side]
      }
    }
    setHearts(now.hearts)

    if (phase === 'build') {
      finishItSaid.current = false
      if (now.seat === null) announce('placeBets')
      else if (now.calledUp) announce('youreUp', 'build')
      else announce('build')
    } else if (phase === 'countdown') {
      announce('countdown')
      const timers = COUNTDOWN.map(({ at, word }) => setTimeout(() => setWord(word), at))
      return () => {
        timers.forEach(clearTimeout)
        setWord(null)
      }
    } else if (phase === 'resolve' && now.round) {
      const { choices, damage } = now.round
      const { round } = now
      const timer = setTimeout(() => {
        startRound(fight.current, round)
        setStriking(true)
      }, SHOWDOWN_MS)
      // A blow that lands makes a sound; if none does, both are heard clashing.
      const quiet = damage[0] + damage[1] === 0
      choices.forEach((c, i) => {
        const dealt = damage[i === 0 ? 1 : 0]
        if (dealt || quiet) {
          playAttack(c.monster, dealt === 2 ? 'strong' : 'weak', SHOWDOWN_MS + HIT_AT - SOUND_LEAD)
        }
      })
      return () => {
        clearTimeout(timer)
        setStriking(false)
      }
    }
  }, [phase, m, n])

  // Out of time: go with the fighter as it stands.
  const draftNow = useRef(draft)
  draftNow.current = draft
  const sendNow = useRef(send)
  sendNow.current = send
  useEffect(() => {
    if (!building) return
    const timer = setTimeout(
      () => sendNow.current({ t: 'ready', build: draftNow.current, m }),
      latest.current.endsIn ?? BUILD_MS,
    )
    return () => clearTimeout(timer)
  }, [building, m])

  const press = (slot: Slot, monster: Monster) => {
    if (editing) setDraft({ ...draft, [slot]: monster })
    else if (picking && own?.[slot] === monster) {
      setChosen({ n, slot })
      send({ t: 'pick', slot, n })
    }
  }
  const pressNow = useRef(press)
  pressNow.current = press
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      const cell = KEYS.indexOf(event.key.toLowerCase())
      if (cell >= 0) pressNow.current(SLOTS[Math.floor(cell / 3)]!, MONSTERS[cell % 3]!)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleSound = () => {
    setMuted(!muted)
    setMutedState(!muted)
  }

  const names = view.names.map((name, s) => (s === seat ? 'You' : (name ?? 'Nobody'))) as [
    string,
    string,
  ]
  const title = building
    ? 'Build your fighter in secret'
    : phase === 'build'
      ? seat === null
        ? 'The fighters are building'
        : 'Waiting for your opponent to build'
      : picking
        ? 'Pick your move'
        : seat === null
          ? 'The fighters are picking'
          : 'Waiting for your opponent to pick'
  const timed = phase === 'build' || phase === 'pick'

  return (
    <main>
      <header>
        <Hearts side={0} left={hearts[0]} />
        <h1>FrankenFighter</h1>
        <Hearts side={1} left={hearts[1]} />
      </header>
      <Arena fight={fight} onHearts={onHearts}>
        {timed && !notice && (
          <Banner title={title}>
            {view.endsIn !== null && (
              <Clock view={view} total={phase === 'build' ? BUILD_MS : PICK_MS} />
            )}
          </Banner>
        )}
        {phase === 'resolve' &&
          round &&
          !notice &&
          (striking ? (
            <Banner round={round} names={names} />
          ) : (
            <Showdown round={round} names={names} />
          ))}
        {word && (
          <div key={word} className="count" role="status">
            {word}
          </div>
        )}
        {win && <WinScreen win={win} yours={win.winner === seat} next={view.queue[0]} />}
        {!win &&
          ([0, 1] as const).map((s) => (
            <div key={s} className={s === 0 ? 'tag red' : 'tag blue'}>
              {names[s]}
              {timed && (phase === 'build' ? view.ready : view.picked)[s] && ' ✓'}
              {view.streak?.side === s &&
                ` (${view.streak.wins} ${view.streak.wins === 1 ? 'win' : 'wins'})`}
            </div>
          ))}
        {notice && <Banner title={notice} />}
      </Arena>
      <section
        className={`controls ${seat === null ? '' : seat === 0 ? 'red' : 'blue'}`}
        aria-label="Controls"
      >
        {shown ? (
          <>
            <div className="grid">
              {SLOTS.flatMap((slot, row) =>
                MONSTERS.map((monster, column) => {
                  const owned = shown[slot] === monster
                  const isChosen =
                    owned &&
                    chosen?.n === n &&
                    chosen.slot === slot &&
                    (phase === 'pick' || phase === 'resolve')
                  return (
                    <button
                      key={`${slot}-${monster}`}
                      type="button"
                      className={`cell${owned ? ' owned' : ''}${isChosen ? ' chosen' : ''}`}
                      disabled={!editing && !(picking && owned)}
                      aria-pressed={editing ? owned : undefined}
                      onClick={() => press(slot, monster)}
                    >
                      <kbd aria-hidden="true">{KEYS[row * 3 + column]!.toUpperCase()}</kbd>
                      <img src={partUrl(monster, SLOT_ICONS[slot])} alt="" />
                      <span>
                        {MONSTER_NAMES[monster]}{' '}
                        {editing || phase === 'build' ? SLOT_NAMES[slot] : SLOT_ATTACKS[slot]}
                      </span>
                    </button>
                  )
                }),
              )}
            </div>
            <p className="next">
              {planning && (
                <strong>
                  {view.place === 0
                    ? 'You are up next! '
                    : `You are number ${(view.place ?? 0) + 1} in the queue. `}
                </strong>
              )}
              {view.queue.length === 0 ? 'Nobody waiting' : `Queue: ${view.queue.join(', ')}`}
            </p>
          </>
        ) : (
          <QueueList view={view} />
        )}
        <Cycles />
        <div className="actions">
          {building ? (
            <button
              type="button"
              className="go"
              onClick={() => send({ t: 'ready', build: draft, m })}
            >
              Ready!
            </button>
          ) : (
            seat === null && (
              <button type="button" onClick={() => send({ t: 'sit', out: !view.sittingOut })}>
                {view.sittingOut ? 'Join queue' : 'Just watch'}
              </button>
            )
          )}
          <button type="button" onClick={() => invite.current!.showModal()}>
            Invite
          </button>
          <button type="button" onClick={toggleSound}>
            Sound: {muted ? 'off' : 'on'}
          </button>
          <button type="button" onClick={onLeave}>
            {leaveLabel}
          </button>
        </div>
      </section>
      <dialog ref={invite}>
        <Invite code={code} />
        <form method="dialog">
          <button type="submit">Done</button>
        </form>
      </dialog>
    </main>
  )
}

/** For someone just watching. */
function QueueList({ view }: { view: View }) {
  return (
    <div className="queue">
      <h2>You are just watching</h2>
      {view.queue.length === 0 ? (
        <p>Nobody is waiting for a turn.</p>
      ) : (
        <ol>
          {view.queue.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** The time left, as a number and a shrinking bar. */
function Clock({ view, total }: { view: View; total: number }) {
  const [left, setLeft] = useState(view.endsIn ?? 0)
  useEffect(() => {
    const end = performance.now() + (view.endsIn ?? 0)
    const tick = () => setLeft(Math.max(0, end - performance.now()))
    tick()
    const timer = setInterval(tick, 100)
    return () => clearInterval(timer)
  }, [view])
  return (
    <div className="clock" role="timer">
      <span>{Math.ceil(left / 1000)}</span>
      <div style={{ transform: `scaleX(${left / total})` }} />
    </div>
  )
}
