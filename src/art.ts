import arenaUrl from '../Arena/Arena-Art.png?url'
import shadowUrl from '../Shadow/Shadow-Art.png?url'

import { JOINTS, MONSTERS, partUrl, type Monster, type PartName } from './parts'

export interface PartArt {
  lit: CanvasImageSource
  /** Darkened copy, for the arm and leg on the far side of the body. */
  shaded: CanvasImageSource
  /** A flat silhouette. */
  secret: CanvasImageSource
}

export interface Art {
  arena: HTMLImageElement
  shadow: HTMLImageElement
  parts: Record<Monster, Record<PartName, PartArt>>
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

function tint(image: HTMLImageElement, colour: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = colour
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

export async function loadArt(): Promise<Art> {
  const parts = {} as Art['parts']
  const [arena, shadow] = await Promise.all([
    loadImage(arenaUrl),
    loadImage(shadowUrl),
    ...MONSTERS.map(async (monster) => {
      const names = Object.keys(JOINTS[monster]) as PartName[]
      const loaded = await Promise.all(
        names.map(async (name) => {
          const image = await loadImage(partUrl(monster, name))
          return [name, {
            lit: image,
            shaded: tint(image, 'rgb(8 10 24 / 0.45)'),
            secret: tint(image, '#05060a'),
          }] as const
        }),
      )
      parts[monster] = Object.fromEntries(loaded) as Record<PartName, PartArt>
    }),
  ])
  return { arena, shadow, parts }
}
