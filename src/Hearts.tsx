import one from '../Hearts/Hearts-1.png?url'
import two from '../Hearts/Hearts-2.png?url'
import three from '../Hearts/Hearts-3.png?url'

import type { Side } from './rules'

const ART = [one, two, three]

export function Hearts({ side, left }: { side: Side; left: number }) {
  // Player 2's run the other way, so both lose the one nearest the middle first.
  const order = side === 0 ? [0, 1, 2] : [2, 1, 0]
  return (
    <div className="hearts" role="img" aria-label={`Player ${side + 1}: ${left} of 3 hearts`}>
      {order.map((i) => (
        <span
          key={i}
          className={i < left ? 'heart' : 'heart lost'}
          style={{ backgroundImage: `url("${ART[i]}")` }}
        />
      ))}
    </div>
  )
}
