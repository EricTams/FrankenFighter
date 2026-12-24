/**
 * Every body part and where its joints are.
 *
 * Joints are pixel positions inside the part's 96x96 PNG. If a part is redrawn
 * or sits wrong on the body, this is the only file to change.
 *
 * Some art file names mean something other than they say:
 *   "Upper Body" chest and shoulders    "Lower Body" belly
 *   "Torso"      hips and butt          "Hand"       forearm and hand
 *   "Leg"        thigh                  "Foot"       shin and foot
 */

export const MONSTERS = ['oldMan', 'monkey', 'skeleton'] as const
export type Monster = (typeof MONSTERS)[number]

export const MONSTER_NAMES: Record<Monster, string> = {
  oldMan: 'Old Man',
  monkey: 'Monkey',
  skeleton: 'Skeleton',
}

/** The three swappable sections of a fighter. */
export const SLOTS = ['head', 'middle', 'bottom'] as const
export type Slot = (typeof SLOTS)[number]
export type Build = Record<Slot, Monster>

export type Point = readonly [x: number, y: number]

interface Joints {
  // Head slot
  Head: { neck: Point; brow: Point }
  // Middle slot
  'Upper Body': { neck: Point; shoulder: Point; waist: Point }
  'Lower Body': { top: Point; bottom: Point }
  Arm: { top: Point; end: Point }
  Hand: { top: Point; end: Point }
  // Bottom slot
  Torso: { top: Point; hip: Point }
  Leg: { top: Point; end: Point }
  Foot: { top: Point; end: Point; heel: Point; toe: Point }
}
export type PartName = keyof Joints

export const JOINTS: Record<Monster, Joints> = {
  oldMan: {
    Head: { neck: [43, 65], brow: [66, 32] },
    'Upper Body': { neck: [48, 29], shoulder: [28, 42], waist: [54, 54] },
    'Lower Body': { top: [50, 11], bottom: [44, 78] },
    Arm: { top: [52, 26], end: [32, 62] },
    Hand: { top: [53, 20], end: [41, 80] },
    Torso: { top: [47, 36], hip: [49, 54] },
    Leg: { top: [42, 30], end: [57, 69] },
    Foot: { top: [20, 12], end: [47, 78], heel: [44, 94], toe: [87, 76] },
  },
  monkey: {
    Head: { neck: [42, 63], brow: [66, 30] },
    'Upper Body': { neck: [53, 20], shoulder: [37, 57], waist: [50, 70] },
    'Lower Body': { top: [52, 31], bottom: [44, 66] },
    Arm: { top: [43, 20], end: [62, 78] },
    Hand: { top: [42, 24], end: [53, 70] },
    Torso: { top: [48, 27], hip: [48, 52] },
    Leg: { top: [36, 32], end: [60, 69] },
    Foot: { top: [49, 19], end: [43, 70], heel: [27, 80], toe: [78, 78] },
  },
  skeleton: {
    Head: { neck: [42, 58], brow: [65, 38] },
    'Upper Body': { neck: [46, 24], shoulder: [37, 46], waist: [56, 73] },
    'Lower Body': { top: [54, 41], bottom: [45, 78] },
    Arm: { top: [47, 22], end: [44, 72] },
    Hand: { top: [35, 13], end: [54, 64] },
    Torso: { top: [45, 39], hip: [48, 50] },
    Leg: { top: [46, 13], end: [48, 81] },
    Foot: { top: [43, 9], end: [38, 72], heel: [29, 81], toe: [75, 81] },
  },
}

const partUrls = import.meta.glob<string>('/{Old Man,Monkey,Skeleton}/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function partUrl(monster: Monster, part: PartName): string {
  const name = MONSTER_NAMES[monster]
  const url = partUrls[`/${name}/${name}-${part}.png`]
  if (!url) throw new Error(`Missing art: ${name}-${part}.png`)
  return url
}
