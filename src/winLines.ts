import type { Monster } from './parts'

/** Win screen phrases, said by the head of whoever won. */
export const WIN_LINES: Record<Monster, readonly string[]> = {
  skeleton: ['Pull up, not out!', 'I’ve got a bone to pick with you!', 'I’m taking this to the grave!'],
  oldMan: [
    'Say hi to Cheryl for me!',
    'Looks like you’re a bit closer to death than me, sonny!',
    'And I thought that we could be golf friends!',
  ],
  monkey: [
    'Looks like someone went bananas!',
    'Bet you regret showing your teeth around these parts!',
    'Couldn’t get into the swing of things?',
  ],
}

export function pickWinLine(winnerHead: Monster): string {
  const lines = WIN_LINES[winnerHead]
  return lines[Math.floor(Math.random() * lines.length)]!
}
