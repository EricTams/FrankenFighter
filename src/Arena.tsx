import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import { loadArt, type Art } from './art'
import { GROUND, isStriking, layout, STAGE, step, type Fight } from './fight'
import { drawRig } from './rig'

/** Left edge of the square cut out of the wide arena art. Keeps the moon in. */
const ARENA_CROP_X = 194

export function drawScene(ctx: CanvasRenderingContext2D, art: Art, fight: Fight) {
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(art.arena, ARENA_CROP_X, 0, STAGE, STAGE, 0, 0, STAGE, STAGE)
  const placed = layout(fight)
  for (const { x, facing } of placed) {
    const middle = x + facing * 22
    ctx.drawImage(art.shadow, Math.round(middle - art.shadow.width / 2), GROUND - 9)
  }
  // Whoever is landing a blow goes on top, so the blow is not hidden.
  if (isStriking(fight[0]) && !isStriking(fight[1])) placed.reverse()
  for (const { rig, x, facing, hidden } of placed) {
    drawRig(ctx, art, rig, x, GROUND, facing, hidden)
  }
}

interface ArenaProps {
  fight: RefObject<Fight>
  onHearts: (left: [number, number]) => void
  children?: ReactNode
}

/** `onHearts` must keep its identity, or the loop restarts. */
export function Arena({ fight, onHearts, children }: ArenaProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let frame = 0
    let stopped = false
    loadArt().then(
      (art) => {
        if (stopped) return
        const ctx = canvas.current!.getContext('2d')!
        let last = performance.now()
        const tick = (now: number) => {
          // A hidden tab pauses; do not leap ahead when it comes back.
          const [a, b] = fight.current
          const hearts = a.hearts + b.hearts
          step(fight.current, Math.max(0, Math.min(now - last, 50)))
          if (a.hearts + b.hearts !== hearts) onHearts([a.hearts, b.hearts])
          last = now
          drawScene(ctx, art, fight.current)
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      },
      (error: unknown) => {
        console.error(error)
        if (!stopped) setFailed(true)
      },
    )
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
    }
  }, [fight, onHearts])

  return (
    <div className="arena">
      <canvas
        ref={canvas}
        width={STAGE}
        height={STAGE}
        role="img"
        aria-label="Two fighters facing each other in a stadium"
      />
      {children}
      {failed && <p className="failed" role="alert">The art did not load. Reload the page to try again.</p>}
    </div>
  )
}
