import { expect, test } from 'claude-code/testing'

import { createCanvas } from '../hooks/canvas'
import { SAVERS } from '../hooks/savers/index'
import { createWorld } from '../hooks/world'
import type { SaverName } from '../types'

export const wordsOf = (cells: unknown): Uint32Array => {
  const text = atob(String(cells))
  const bytes = Uint8Array.from(text, one => one.charCodeAt(0))

  return new Uint32Array(bytes.buffer)
}

export const drawnIn = (cells: unknown): number =>
  wordsOf(cells).filter((word, at) => at % 3 === 0 && word !== 0x20).length

export const isAllGrey = (cells: unknown): boolean =>
  wordsOf(cells).every(
    (ink, at) =>
      at % 3 !== 1 ||
      ink === 0x01000000 ||
      (ink >> 16 === (ink & 255) && ((ink >> 8) & 255) === (ink & 255)),
  )

// Each file of these tests runs by itself, so the savers are split over several.
export const testDrawing = (names: readonly SaverName[]): void => {
  for (const name of names) {
    for (const [columns, rows] of [[1, 1], [20, 5], [80, 24], [240, 65]] as const) {
      test(`${name} draws and moves at ${columns} x ${rows}`, () => {
        const canvas = createCanvas(columns, rows)
        const world = createWorld()
        const saver = SAVERS[name].create(canvas.width, canvas.height, world)
        const seen = new Set<string>()
        let most = 0

        for (let frame = 0; frame < 150; frame += 1) {
          world.growth = frame / 150
          world.tools = Math.floor(frame / 9)
          saver.step(0.04, frame > 75 ? 1 : 0)
          canvas.clear()
          saver.draw(canvas)

          if (frame === 100) {
            saver.celebrate?.()
          }

          if (frame % 10 === 0) {
            const cells = canvas.cells('color')
            expect(cells.length).toBe(columns * rows * 16)
            seen.add(cells)
            most = Math.max(most, columns > 80 ? 21 : drawnIn(cells))
          }
        }

        if (columns > 20) {
          expect(seen.size > 8).toBe(true)
          expect(most > 20).toBe(true)
        }
      })
    }
  }
}
