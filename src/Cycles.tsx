import { useId } from 'react'

import { MONSTER_NAMES, MONSTERS, partUrl } from './parts'
import { ATTACK_BEATS, MONSTER_BEATS } from './rules'

interface Node {
  name: string
  icon?: string
}

/** Follow a cycle round from a starting point, so the drawing obeys the rules. */
function around<T extends string>(beats: Record<T, T>, start: T): [T, T, T] {
  const second = beats[start]
  return [start, second, beats[second]]
}

const attacks = around(ATTACK_BEATS, 'headbutt').map((a) => ({
  name: a[0]!.toUpperCase() + a.slice(1),
}))
const fighters = around(MONSTER_BEATS, MONSTERS[1]).map((m) => ({
  name: MONSTER_NAMES[m],
  icon: partUrl(m, 'Head'),
}))

/** Top, bottom right, bottom left: each arrow points at the one that loses. */
const PLACES = [
  { x: 90, y: 20 },
  { x: 142, y: 84 },
  { x: 38, y: 84 },
]
const ARROWS = ['M112 32 Q134 40 139 62', 'M116 90 Q90 102 64 90', 'M41 62 Q46 40 68 32']

function Cycle({ nodes }: { nodes: Node[] }) {
  const tip = useId()
  const label = nodes.map((n, i) => `${n.name} beats ${nodes[(i + 1) % 3]!.name}`).join(', ')
  return (
    <svg viewBox="0 0 180 120" role="img" aria-label={label}>
      <marker id={tip} viewBox="0 0 8 8" refX="5" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0 0L8 4L0 8Z" />
      </marker>
      {ARROWS.map((d) => (
        <path key={d} className="arrow" d={d} markerEnd={`url(#${tip})`} />
      ))}
      <text className="beats" x="90" y="68">
        beats
      </text>
      {nodes.map(({ name, icon }, i) => {
        const { x, y } = PLACES[i]!
        if (!icon) {
          return (
            <text key={name} x={x} y={y + 7}>
              {name}
            </text>
          )
        }
        return (
          <g key={name}>
            {/* The head fills only the middle of its 96x96 art. */}
            <svg x={x - 19} y={y - 20} width="38" height="38" viewBox="20 17 60 60">
              <image href={icon} width="96" height="96" />
            </svg>
            {i === 0 ? (
              <text x={x + 21} y={y - 4} className="beside">
                {name}
              </text>
            ) : (
              <text x={x} y={y + 33}>
                {name}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

export function Cycles() {
  return (
    <div className="cycles">
      <Cycle nodes={attacks} />
      <Cycle nodes={fighters} />
    </div>
  )
}
