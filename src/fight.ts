import { ATTACKS, CONTACT, GUARD, MOVES, type Attack, type Move } from './moves'
import type { Build, Point } from './parts'
import { buildRig, type Pose, type Rig } from './rig'
import { HEARTS, type Round, type Side } from './rules'

/** The square stage, in art pixels. The arena art is 431 tall. */
export const STAGE = 431
export const GROUND = 398
/** How far in from the edge each fighter's back toe is planted. */
const INSET = 92
const GAP = STAGE - INSET * 2

/** A pose, and how far forward of home the fighter has moved. */
interface Stance {
  pose: Pose
  x: number
}

interface Action {
  move: Move
  elapsed: number
  /** Below 1, too slow: the other blow lands first. */
  speed: number
  /** Pixels covered when a keyframe is fully closed. */
  distance: number
  /** Where the fighter was when it began, so moves can interrupt smoothly. */
  from: Stance
}

export interface Fighter {
  build: Build
  /** Drawn as a silhouette, while the build is secret. */
  hidden: boolean
  hearts: number
  /** Hearts to lose when the other fighter's blow lands. */
  incoming: number
  action: Action | null
  /** Offsets the breathing so the two do not bob in step. */
  clock: number
}

export type Fight = [Fighter, Fighter]

export function newFight(a: Build, b: Build): Fight {
  return [
    { build: a, hidden: false, hearts: HEARTS, incoming: 0, action: null, clock: 0 },
    { build: b, hidden: false, hearts: HEARTS, incoming: 0, action: null, clock: 900 },
  ]
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpPoint = (a: Point, b: Point, t: number): Point => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
]

function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    lean: lerp(a.lean, b.lean, t),
    head: lerp(a.head, b.head, t),
    nearArm: lerpPoint(a.nearArm, b.nearArm, t),
    farArm: lerpPoint(a.farArm, b.farArm, t),
    nearLeg: lerpPoint(a.nearLeg, b.nearLeg, t),
    farLeg: lerpPoint(a.farLeg, b.farLeg, t),
  }
}

/** The guard, breathing. */
function idle(clock: number): Pose {
  const s = Math.sin(clock / 420)
  return {
    ...GUARD,
    lean: GUARD.lean + s * 1.5,
    nearArm: [GUARD.nearArm[0] + s * 3, GUARD.nearArm[1] + s * 5],
    farArm: [GUARD.farArm[0] - s * 3, GUARD.farArm[1] + s * 4],
  }
}

function sampleAction(action: Action): Stance {
  let left = action.elapsed
  let previous = action.from
  for (const frame of MOVES[action.move].frames) {
    const next = { pose: frame.pose, x: frame.close * action.distance }
    if (left < frame.ms) {
      const t = left / frame.ms
      const eased = t * t * (3 - 2 * t)
      return {
        pose: blend(previous.pose, next.pose, eased),
        x: lerp(previous.x, next.x, eased),
      }
    }
    left -= frame.ms
    previous = next
  }
  return previous
}

const sample = (f: Fighter): Stance =>
  f.action ? sampleAction(f.action) : { pose: idle(f.clock), x: 0 }

function hitTime(move: Move): number {
  const { frames, hitFrame } = MOVES[move]
  if (hitFrame === undefined) return Infinity
  return frames.slice(0, hitFrame + 1).reduce((sum, f) => sum + f.ms, 0)
}

const duration = (move: Move) => MOVES[move].frames.reduce((sum, f) => sum + f.ms, 0)

function begin(f: Fighter, move: Move, distance: number, speed = 1) {
  f.action = { move, elapsed: 0, speed, distance, from: sample(f) }
}

/** Mid-attack, and not one that is about to be beaten. */
export const isStriking = (f: Fighter) =>
  f.action?.speed === 1 && ATTACKS.some((a) => a === f.action?.move)

/** Attacks play out in slow motion. */
const SLOW = 0.55
/** How quickly a beaten attack comes out, next to the one that beats it. */
const LATE = 0.75
/** How far a fighter is knocked about when hit. */
const KNOCK = 100

/** When the blow lands, in real milliseconds from the start of the round. */
export const HIT_AT = hitTime('punch') / SLOW

const strikePose = (attack: Attack) => MOVES[attack].frames[MOVES[attack].hitFrame!]!.pose

/**
 * How far this attack must travel to connect with an opponent in a given pose.
 * Worked out from both bodies, since reach and height change with every mix.
 */
function travel(me: Fighter, attack: Attack, them: Fighter, theirPose: Pose): number {
  const { striker, target, depth } = CONTACT[attack]
  const reach = buildRig(me.build, strikePose(attack))[striker][0]
  const theirs = buildRig(them.build, theirPose)[target][0] + depth
  return Math.max(0, GAP - theirs - reach)
}

/** Act out a round that has been settled. */
export function startRound(fight: Fight, { choices, damage }: Round) {
  const [a, b] = fight
  const [first, second] = [choices[0].attack, choices[1].attack]
  a.incoming = damage[0]
  b.incoming = damage[1]

  const winner = damage[0] > 0 === damage[1] > 0 ? null : damage[1] > 0 ? 0 : 1
  if (winner === null) {
    // Both connect, so they meet in the middle.
    const apart =
      travel(a, first, b, strikePose(second)) + travel(b, second, a, strikePose(first))
    begin(a, first, apart / 4)
    begin(b, second, apart / 4)
  } else {
    const loser = winner === 0 ? 1 : 0
    const beaten = fight[loser]
    // The loser stands their ground and is caught part way through.
    begin(beaten, choices[loser].attack, 0, LATE)
    const attack = choices[winner].attack
    const caught = sampleAction({ ...beaten.action!, elapsed: hitTime(attack) * LATE })
    begin(fight[winner], attack, travel(fight[winner], attack, beaten, caught.pose))
  }
}

export function step(fight: Fight, ms: number) {
  const rate = fight.some(isStriking) ? SLOW : 1
  const landed: Side[] = []
  for (const side of [0, 1] as const) {
    const f = fight[side]
    f.clock += ms
    if (!f.action) continue
    const { move, elapsed: before } = f.action
    f.action.elapsed += ms * rate * f.action.speed
    const hit = hitTime(move)
    if (before < hit && f.action.elapsed >= hit) landed.push(side)
    // A knocked out fighter stays down.
    if (move !== 'ko' && f.action.elapsed >= duration(move)) f.action = null
  }
  for (const side of landed) {
    const other = fight[side === 0 ? 1 : 0]
    if (other.incoming === 0) continue
    other.hearts = Math.max(0, other.hearts - other.incoming)
    other.incoming = 0
    begin(other, other.hearts === 0 ? 'ko' : 'flinch', KNOCK)
  }
}

export interface Placement {
  rig: Rig
  x: number
  facing: 1 | -1
  hidden: boolean
}

export function layout(fight: Fight): [Placement, Placement] {
  const [a, b] = [sample(fight[0]), sample(fight[1])]
  return [
    { rig: buildRig(fight[0].build, a.pose), x: INSET + a.x, facing: 1, hidden: fight[0].hidden },
    {
      rig: buildRig(fight[1].build, b.pose),
      x: STAGE - INSET - b.x,
      facing: -1,
      hidden: fight[1].hidden,
    },
  ]
}
