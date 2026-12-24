import { MONSTER_NAMES, partUrl } from './parts'
import type { Round } from './rules'

/** Red, and pointing at whoever is about to be hurt. */
function Arrow({ won, loser }: { won: -1 | 0 | 1; loser: string }) {
  if (won === 0) return <span className="even">same</span>
  return (
    <svg className="hurts" viewBox="0 0 60 32" role="img" aria-label={`${loser} loses this one`}>
      <path
        d="M3 11H35V3L57 16L35 29V21H3Z"
        transform={won === -1 ? 'translate(60 0) scale(-1 1)' : undefined}
      />
    </svg>
  )
}

function verdict({ damage: [a, b], spared }: Round, names: [string, string]): string {
  if (spared) return 'Both on their last legs: nobody falls!'
  if (a && b) return 'Both take 1!'
  if (!a && !b) return 'No damage!'
  const who = names[a ? 0 : 1]
  return `${who} ${who === 'You' ? 'take' : 'takes'} ${a || b}!`
}

/** The two rock paper scissors results, shown before the blows are thrown. */
export function Showdown({ round, names }: { round: Round; names: [string, string] }) {
  const { choices, attack, monster } = round
  const loser = (won: -1 | 0 | 1) => names[won === 1 ? 1 : 0]
  const [a, b] = choices
  return (
    <div className="showdown" role="status">
      <div className="versus">
        <span className="player1">{names[0]}</span>
        <span />
        <span className="player2">{names[1]}</span>
        <span className="move">{a.attack}</span>
        <Arrow won={attack} loser={loser(attack)} />
        <span className="move">{b.attack}</span>
        <Fighter choice={a} />
        <Arrow won={monster} loser={loser(monster)} />
        <Fighter choice={b} />
      </div>
      <strong>{verdict(round, names)}</strong>
    </div>
  )
}

function Fighter({ choice: { monster } }: { choice: Round['choices'][0] }) {
  return (
    <span className="who">
      <img src={partUrl(monster, 'Head')} alt="" />
      {MONSTER_NAMES[monster]}
    </span>
  )
}
