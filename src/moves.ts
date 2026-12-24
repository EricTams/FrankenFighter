import type { Pose } from './rig'

export const ATTACKS = ['headbutt', 'punch', 'kick'] as const
export type Attack = (typeof ATTACKS)[number]
export type Move = Attack | 'flinch' | 'ko'

export const GUARD: Pose = {
  lean: 6,
  head: 2,
  nearArm: [12, 112],
  farArm: [38, 122],
  nearLeg: [24, 2],
  farLeg: [-6, -20],
}

const pose = (changes: Partial<Pose>): Pose => ({ ...GUARD, ...changes })

export interface Keyframe {
  /** Milliseconds taken to get here from the previous keyframe. */
  ms: number
  pose: Pose
  /** How much of the gap to the opponent is closed: 0 at home, 1 touching. */
  close: number
}

export interface MoveSpec {
  frames: Keyframe[]
  /** The keyframe on which the blow lands. */
  hitFrame?: number
}

const recover: Keyframe = { ms: 380, pose: GUARD, close: 0 }

/** An attack: wind up, strike, hold it long enough to read, step back. */
function attack(windUp: Pose, strike: Pose): MoveSpec {
  return {
    hitFrame: 1,
    frames: [
      { ms: 260, pose: windUp, close: 0.25 },
      { ms: 130, pose: strike, close: 1 },
      { ms: 200, pose: strike, close: 1 },
      recover,
    ],
  }
}

const BEATEN = pose({
  lean: 24,
  head: 62,
  nearArm: [8, 14],
  farArm: [14, 20],
  nearLeg: [34, -115],
  farLeg: [16, -118],
})

export const MOVES: Record<Move, MoveSpec> = {
  headbutt: attack(
    pose({
      lean: -14,
      head: -28,
      nearArm: [-20, 50],
      farArm: [10, 70],
      farLeg: [-2, -26],
    }),
    pose({
      lean: 42,
      head: 46,
      nearArm: [-50, -20],
      farArm: [-30, 0],
      nearLeg: [44, 4],
      farLeg: [-26, -40],
    }),
  ),
  punch: attack(
    pose({ lean: -4, head: -4, nearArm: [-60, 50], farArm: [50, 110] }),
    pose({
      lean: 20,
      head: 8,
      nearArm: [88, 92],
      farArm: [0, 105],
      nearLeg: [40, 4],
      farLeg: [-24, -36],
    }),
  ),
  kick: attack(
    pose({ lean: -4, head: 0, nearArm: [-10, 80], nearLeg: [80, 5], farLeg: [2, -8] }),
    pose({
      lean: -22,
      head: -8,
      nearArm: [-40, 10],
      farArm: [30, 100],
      nearLeg: [92, 88],
      farLeg: [-4, -8],
    }),
  ),
  flinch: {
    frames: [
      {
        ms: 90,
        pose: pose({
          lean: -20,
          head: -32,
          nearArm: [30, 70],
          farArm: [55, 90],
          nearLeg: [30, 14],
          farLeg: [4, -18],
        }),
        close: -0.12,
      },
      { ...recover, ms: 420 },
    ],
  },
  // Knocked back, down onto the knees, and held there while it sinks in.
  ko: {
    frames: [
      {
        ms: 140,
        pose: pose({ lean: -26, head: -44, nearArm: [50, 80], farArm: [70, 90] }),
        close: -0.12,
      },
      { ms: 420, pose: BEATEN, close: -0.12 },
      { ms: 700, pose: BEATEN, close: -0.12 },
    ],
  },
}

/** What each attack hits with, and what it aims for. */
interface Contact {
  striker: 'brow' | 'fist' | 'foot'
  target: 'brow' | 'chest' | 'belly'
  /** From the target joint, inside the body, out to its front. Negative presses in. */
  depth: number
}

export const CONTACT: Record<Attack, Contact> = {
  headbutt: { striker: 'brow', target: 'brow', depth: -14 },
  punch: { striker: 'fist', target: 'chest', depth: 24 },
  kick: { striker: 'foot', target: 'belly', depth: 30 },
}
