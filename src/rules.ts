import type { Attack } from './moves'
import type { Monster, Slot } from './parts'

export type Side = 0 | 1
export const HEARTS = 3

/** Each section of the body brings one attack. */
export const SLOT_ATTACKS: Record<Slot, Attack> = {
  head: 'headbutt',
  middle: 'punch',
  bottom: 'kick',
}

/** The two cycles. Each key beats its value. */
export const ATTACK_BEATS: Record<Attack, Attack> = {
  headbutt: 'punch',
  punch: 'kick',
  kick: 'headbutt',
}
export const MONSTER_BEATS: Record<Monster, Monster> = {
  monkey: 'oldMan',
  oldMan: 'skeleton',
  skeleton: 'monkey',
}

export interface Choice {
  attack: Attack
  monster: Monster
}

export interface Outcome {
  /** Who won each cycle: 1 the first player, -1 the second, 0 the same. */
  attack: -1 | 0 | 1
  monster: -1 | 0 | 1
  /** Hearts each player loses. */
  damage: [number, number]
}

function compare<T extends string>(beats: Record<T, T>, a: T, b: T): -1 | 0 | 1 {
  return a === b ? 0 : beats[a] === b ? 1 : -1
}

/** Win both for 2, win one for 1. Win one each and both are hit. */
export function resolve(a: Choice, b: Choice): Outcome {
  const attack = compare(ATTACK_BEATS, a.attack, b.attack)
  const monster = compare(MONSTER_BEATS, a.monster, b.monster)
  const score = attack + monster
  const damage: [number, number] =
    score === 0 && attack !== 0 ? [1, 1] : [Math.max(0, -score), Math.max(0, score)]
  return { attack, monster, damage }
}

export interface Round extends Outcome {
  choices: [Choice, Choice]
  /** Both would have fallen at once, so neither blow counts. */
  spared: boolean
}

/** Play two moves against each other, given the hearts each player has left. */
export function settle(hearts: readonly [number, number], choices: [Choice, Choice]): Round {
  const outcome = resolve(...choices)
  const spared = hearts.every((h, i) => outcome.damage[i]! >= h)
  return { ...outcome, damage: spared ? [0, 0] : outcome.damage, choices, spared }
}
