import type { Art } from './art'
import { JOINTS, type Build, type Monster, type PartName, type Point } from './parts'

/**
 * A pose, in degrees, for a fighter facing right.
 *
 * Limbs are [upper, lower]: 0 hangs straight down, 90 points at the opponent,
 * negative swings behind. `lean` and `head` tip forward when positive. The
 * angles are measured from the joints rather than the drawing, so one pose
 * works for every monster however its art happens to be rotated.
 */
export interface Pose {
  lean: number
  head: number
  nearArm: Point
  farArm: Point
  nearLeg: Point
  farLeg: Point
}

interface PlacedPart {
  monster: Monster
  part: PartName
  far: boolean
  /** Which pixel of the art sits at `at`, and how far it is turned around it. */
  pivot: Point
  at: Point
  rotation: number
}

export interface Rig {
  /** Back to front. */
  parts: PlacedPart[]
  /** Points that matter for landing a hit, relative to the planted foot. */
  brow: Point
  fist: Point
  foot: Point
  chest: Point
  belly: Point
}

const RAD = Math.PI / 180
/** The far limbs sit slightly forward, so both of each pair can be seen. */
const FAR_SHOULDER: Point = [14, 0]
const FAR_HIP: Point = [8, -1]

const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]]

function toWorld(p: PlacedPart, joint: Point): Point {
  const x = joint[0] - p.pivot[0]
  const y = joint[1] - p.pivot[1]
  const cos = Math.cos(p.rotation)
  const sin = Math.sin(p.rotation)
  return [p.at[0] + x * cos - y * sin, p.at[1] + x * sin + y * cos]
}

/** The turn that makes the bone from `top` to `end` point along `degrees`. */
function boneRotation(top: Point, end: Point, degrees: number): number {
  return Math.PI / 2 - degrees * RAD - Math.atan2(end[1] - top[1], end[0] - top[0])
}

/**
 * Assemble a fighter. The origin is the toe of the back foot, on the ground,
 * so the body moves over a foot that stays put instead of sliding about.
 */
export function buildRig(build: Build, pose: Pose): Rig {
  const mid = JOINTS[build.middle]
  const low = JOINTS[build.bottom]
  const head = JOINTS[build.head].Head

  const place = (
    monster: Monster,
    part: PartName,
    pivot: Point,
    at: Point,
    rotation: number,
    far = false,
  ): PlacedPart => ({ monster, part, pivot, at, rotation, far })

  // Built outward from the hip, then moved so the feet meet the ground.
  const lean = pose.lean * RAD
  const pelvis = place(build.bottom, 'Torso', low.Torso.hip, [0, 0], lean * 0.4)
  const belly = place(
    build.middle,
    'Lower Body',
    mid['Lower Body'].bottom,
    toWorld(pelvis, low.Torso.top),
    lean * 0.8,
  )
  const chest = place(
    build.middle,
    'Upper Body',
    mid['Upper Body'].waist,
    toWorld(belly, mid['Lower Body'].top),
    lean,
  )
  const skull = place(
    build.head,
    'Head',
    head.neck,
    toWorld(chest, mid['Upper Body'].neck),
    pose.head * RAD,
  )

  const limb = (
    monster: Monster,
    upper: 'Arm' | 'Leg',
    lower: 'Hand' | 'Foot',
    at: Point,
    angles: Point,
    far: boolean,
  ) => {
    const u = JOINTS[monster][upper]
    const l = JOINTS[monster][lower]
    const a = place(monster, upper, u.top, at, boneRotation(u.top, u.end, angles[0]), far)
    const b = place(
      monster,
      lower,
      l.top,
      toWorld(a, u.end),
      boneRotation(l.top, l.end, angles[1]),
      far,
    )
    return { upper: a, lower: b }
  }

  const shoulder = toWorld(chest, mid['Upper Body'].shoulder)
  const nearArm = limb(build.middle, 'Arm', 'Hand', shoulder, pose.nearArm, false)
  const farArm = limb(build.middle, 'Arm', 'Hand', add(shoulder, FAR_SHOULDER), pose.farArm, true)
  const nearLeg = limb(build.bottom, 'Leg', 'Foot', [0, 0], pose.nearLeg, false)
  const farLeg = limb(build.bottom, 'Leg', 'Foot', FAR_HIP, pose.farLeg, true)

  const toe = toWorld(farLeg.lower, low.Foot.toe)
  const ground = Math.max(
    toe[1],
    toWorld(farLeg.lower, low.Foot.heel)[1],
    toWorld(nearLeg.lower, low.Foot.toe)[1],
    toWorld(nearLeg.lower, low.Foot.heel)[1],
    // Knees, for a fighter who is down on them.
    nearLeg.lower.at[1],
    farLeg.lower.at[1],
  )
  const shift: Point = [-toe[0], -ground]

  const parts = [
    farArm.upper,
    farArm.lower,
    farLeg.lower,
    farLeg.upper,
    pelvis,
    nearLeg.lower,
    nearLeg.upper,
    belly,
    chest,
    skull,
    nearArm.upper,
    nearArm.lower,
  ].map((p) => ({ ...p, at: add(p.at, shift) }))

  return {
    parts,
    brow: add(toWorld(skull, head.brow), shift),
    fist: add(toWorld(nearArm.lower, mid.Hand.end), shift),
    foot: add(toWorld(nearLeg.lower, low.Foot.end), shift),
    chest: add(chest.at, shift),
    belly: add(belly.at, shift),
  }
}

/** Draw a rig with its planted toe at (x, y). `facing` -1 mirrors it. */
export function drawRig(
  ctx: CanvasRenderingContext2D,
  art: Art,
  rig: Rig,
  x: number,
  y: number,
  facing: 1 | -1,
  hidden: boolean,
) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(facing, 1)
  for (const p of rig.parts) {
    const image = art.parts[p.monster][p.part]
    ctx.save()
    ctx.translate(p.at[0], p.at[1])
    ctx.rotate(p.rotation)
    ctx.drawImage(hidden ? image.secret : p.far ? image.shaded : image.lit, -p.pivot[0], -p.pivot[1])
    ctx.restore()
  }
  ctx.restore()
}
