import build from '../Sounds/build-your-fighter.wav?url'
import countdown from '../Sounds/countdown.wav?url'
import finishIt from '../Sounds/finish-it.wav?url'
import placeBets from '../Sounds/place-your-bets.wav?url'
import youreUp from '../Sounds/youre-up.wav?url'
import monkeyStrong from '../Sounds/monkey-strong.wav?url'
import monkeyWeak from '../Sounds/monkey-weak.wav?url'
import oldManStrong from '../Sounds/old-man-strong.wav?url'
import oldManWeak from '../Sounds/old-man-weak.wav?url'
import skeletonStrong from '../Sounds/skeleton-strong.wav?url'
import skeletonWeak from '../Sounds/skeleton-weak.wav?url'

import type { Monster } from './parts'

const LINES = { build, countdown, finishIt, placeBets, youreUp }
export type Line = keyof typeof LINES

export type Strength = 'weak' | 'strong'
const ATTACKS: Record<Monster, Record<Strength, string>> = {
  oldMan: { weak: oldManWeak, strong: oldManStrong },
  monkey: { weak: monkeyWeak, strong: monkeyStrong },
  skeleton: { weak: skeletonWeak, strong: skeletonStrong },
}

/** When each word of the countdown is spoken, in milliseconds from its start. */
export const COUNTDOWN = [
  { at: 0, word: '3' },
  { at: 700, word: '2' },
  { at: 1390, word: '1' },
  { at: 2120, word: 'Fight!' },
] as const

const context = new AudioContext()

// Otherwise an iPhone with its silent switch on plays nothing. Safari only.
const { audioSession } = navigator as Navigator & { audioSession?: { type: string } }
if (audioSession) audioSession.type = 'playback'

// Phones only let sound start during a touch, and stop it again after a call or
// a lock, so every touch makes sure that it is on.
for (const touch of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(
    touch,
    () => {
      if (context.state !== 'running') context.resume().catch(() => {})
    },
    { capture: true, passive: true },
  )
}

const output = context.createGain()
output.connect(context.destination)

const decode = async (url: string) =>
  context.decodeAudioData(await (await fetch(url)).arrayBuffer())

const buffers = new Map<string, Promise<AudioBuffer>>(
  [...Object.values(LINES), ...Object.values(ATTACKS).flatMap((a) => Object.values(a))].map(
    (url) => [url, decode(url)],
  ),
)
// A sound that fails to load is reported once here; the game plays on without it.
for (const loading of buffers.values()) loading.catch((error: unknown) => console.error(error))

async function play(url: string, stillWanted = () => true, delay = 0): Promise<AudioBufferSourceNode | null> {
  // Browsers keep sound off until the player has touched the page.
  // Drop what cannot be heard now, rather than have it all play at the first tap.
  if (context.state !== 'running') {
    await Promise.race([context.resume(), new Promise((done) => setTimeout(done, 300))])
    if ((context.state as AudioContextState) !== 'running') return null
  }
  const buffer = await buffers.get(url)!.catch(() => null)
  if (!buffer || !stillWanted()) return null
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(output)
  source.start(context.currentTime + delay / 1000)
  return source
}

let request = 0
let speaking: AudioBufferSourceNode[] = []

/** The announcer, saying each line in turn. New lines cut off the old ones. */
export function announce(...lines: Line[]) {
  request += 1
  speaking.forEach((source) => source.stop())
  speaking = []
  void speak(lines, request)
}

async function speak(lines: Line[], mine: number) {
  let delay = 0
  for (const line of lines) {
    const source = await play(LINES[line], () => mine === request, delay)
    if (!source) return
    speaking.push(source)
    delay += source.buffer!.duration * 1000
  }
}

/** `delay` in milliseconds, to meet the blow as it lands. */
export function playAttack(monster: Monster, strength: Strength, delay: number) {
  void play(ATTACKS[monster][strength], undefined, delay)
}

export const isMuted = () => output.gain.value === 0

export function setMuted(muted: boolean) {
  output.gain.value = muted ? 0 : 1
}
