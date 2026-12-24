# FrankenFighter

A fighting game for a queue of friends, each on their own device. Build a
monster out of an old man, a monkey and a skeleton, then outguess your opponent.
Winner stays on; loser goes to the back of the queue.

## How it plays

1. Someone opens an arena. Everyone else scans the code, or types it in.
2. The two fighters get 10 seconds to build in secret. People in the queue can
   get theirs ready while they wait.
3. Each round, both fighters have 5 seconds to pick one of their three attacks.
   Run out of time and one is picked at random.
4. The moves play out together, and the first to lose three hearts is beaten.

Every move is two games of rock paper scissors at once:

- **Attack:** headbutt beats punch, punch beats kick, kick beats headbutt.
- **Fighter:** Monkey beats Old Man, Old Man beats Skeleton, Skeleton beats Monkey.

Win both and you deal 2. Win one and you deal 1. Win one each and you both take 1.

## How it works

The device that opens the arena runs the game (`src/referee.ts`). It keeps every
secret and every deadline, and sends each player only what they may see. If that
device leaves, the arena closes.

Messages travel through ArtSlicer's WebSocket relay, shared with IceBreakers. It
accepts `erictams.github.io`, localhost and the local network.

- `src/rules.ts`: who beats whom, and for how much
- `src/parts.ts`: where each body part's joints are
- `src/moves.ts`: the poses and timing of each attack
- `src/winLines.ts`: what the winners say

## Development

```bash
npm install
npm run dev     # http://localhost:5180/FrankenFighter/, also on the LAN
npm run build
```

On a Mac, double-clicking `Start FrankenFighter.command` does the same.
