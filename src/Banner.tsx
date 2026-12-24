import type { ReactNode } from 'react'

import { MONSTER_NAMES } from './parts'
import type { Choice, Round } from './rules'

const move = (c: Choice) => `${MONSTER_NAMES[c.monster]} ${c.attack}`

/** Which cycles were won, in words. */
function reasons({ choices: [a, b], attack, monster }: Round): string {
  const said: string[] = []
  if (attack) {
    const [w, l] = attack > 0 ? [a, b] : [b, a]
    said.push(`${w.attack} beats ${l.attack}`)
  }
  if (monster) {
    const [w, l] = monster > 0 ? [a, b] : [b, a]
    said.push(`${MONSTER_NAMES[w.monster]} beats ${MONSTER_NAMES[l.monster]}`)
  }
  const text = said.join(', ') || 'same move'
  return text[0]!.toUpperCase() + text.slice(1)
}

function result({ damage: [a, b], spared }: Round, names: [string, string]): string {
  if (spared) return 'Both on their last legs: nobody falls!'
  if (a && b) return 'Both take a hit!'
  if (!a && !b) return 'Clash! No damage'
  const who = names[b ? 0 : 1]
  return `${who} ${who === 'You' ? 'hit' : 'hits'} for ${a || b}!`
}

interface BannerProps {
  title?: string
  round?: Round
  names?: [string, string]
  children?: ReactNode
}

export function Banner({ title, round, names = ['Player 1', 'Player 2'], children }: BannerProps) {
  if (round) {
    return (
      <div className="banner" role="status">
        <span className="player1">{move(round.choices[0])}</span> vs{' '}
        <span className="player2">{move(round.choices[1])}</span>
        <strong>{result(round, names)}</strong>
        {reasons(round)}
      </div>
    )
  }
  return (
    <div className="banner" role="status">
      <strong>{title}</strong>
      {children}
    </div>
  )
}
