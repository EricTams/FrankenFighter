import monkey from '../Win Art/Win Art-Monkey Head.png?url'
import oldMan from '../Win Art/Win Art-Old Man Head.png?url'
import skeleton from '../Win Art/Win Art-Skeleton Head.png?url'

import type { Monster } from './parts'
import type { Win } from './referee'

const WIN_ART: Record<Monster, string> = { oldMan, monkey, skeleton }

interface Props {
  win: Win
  yours: boolean
  /** Who steps up next. With nobody waiting, it is a rematch. */
  next: string | undefined
}

export function WinScreen({ win, yours, next }: Props) {
  return (
    <div className={win.winner === 0 ? 'win red' : 'win blue'} role="status">
      <h2>{yours ? 'You win!' : `${win.name} wins!`}</h2>
      <blockquote>{win.line}</blockquote>
      <p>{next ? `Next challenger: ${next}` : 'Rematch coming up'}</p>
      <img src={WIN_ART[win.head]} alt="" />
    </div>
  )
}
