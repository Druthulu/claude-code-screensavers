import { hue, inkOf } from '../canvas'
import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { mix } from '../shapes'

type Blob = { x: number; y: number; vx: number; vy: number; size: number; heat: number }

// How long the lamp takes to go once around the color wheel.
const WHEEL_SECONDS = 600
// How far apart on the wheel the lamp's top and bottom are.
const APART = 0.14
const SHADES = 24

// Between two steps of the wheel, so that the change is never seen.
const colorAt = (turn: number): Color => {
  const step = turn * 32

  return mix(hue(Math.floor(step) / 32), hue((Math.floor(step) + 1) / 32), step % 1)
}

export const createLava: CreateSaver = (width, height) => {
  const columns = width / 2
  const rows = height / 4
  const field = new Float32Array(columns * rows)
  const count = Math.round(Math.min(13, Math.max(3, width / 34)))
  const newBlob = (): Blob => ({
    x: between(0.05, 0.95) * width,
    y: between(0.1, 1) * height,
    vx: 0,
    vy: 0,
    size: between(0.09, 0.19) * Math.min(height, width),
    heat: Math.random(),
  })
  let blobs = Array.from({ length: count }, newBlob)
  let time = between(0, WHEEL_SECONDS)

  return {
    step: (seconds, energy) => {
      const pace = seconds * (1 + 1.7 * energy)
      time += seconds

      for (const blob of blobs) {
        const down = blob.y / height
        // Warmed at the bottom, cooled at the top.
        blob.heat += ((down > 0.75 ? 1.1 : down < 0.25 ? -0.15 : 0.45) - blob.heat) * pace * 0.32
        blob.vy += (0.5 - blob.heat) * height * 0.11 * pace
        blob.vx += Math.sin(time * 0.3 + blob.size) * width * 0.004 * pace
        blob.vy *= 1 - 0.5 * pace
        blob.vx *= 1 - 0.4 * pace
        blob.x += blob.vx * pace
        blob.y += blob.vy * pace

        if (blob.x < blob.size * 0.4 || blob.x > width - blob.size * 0.4) {
          blob.vx = Math.abs(blob.vx) * (blob.x < width / 2 ? 1 : -1)
          blob.x = Math.max(0, Math.min(width, blob.x))
        }

        blob.y = Math.max(-blob.size * 0.2, Math.min(height + blob.size * 0.3, blob.y))
      }

      blobs = blobs.filter((blob, at) => at < count || blob.y > height * 0.12)
    },
    draw: ({ raw }) => {
      field.fill(0)

      for (const { x, y, size } of blobs) {
        const out = size * 2.1
        const limit = out * out
        const firstRow = Math.max(0, Math.floor((y - out) / 4))
        const lastRow = Math.min(rows - 1, Math.floor((y + out) / 4))
        const firstColumn = Math.max(0, Math.floor((x - out) / 2))
        const lastColumn = Math.min(columns - 1, Math.floor((x + out) / 2))

        for (let row = firstRow; row <= lastRow; row += 1) {
          const dy = row * 4 + 1.5 - y
          const left = limit - dy * dy

          for (let column = firstColumn; column <= lastColumn; column += 1) {
            const dx = column * 2 + 0.5 - x
            const near = left - dx * dx

            if (near > 0) {
              const cell = row * columns + column
              const part = near / limit
              field[cell] = field[cell]! + part * part * 1.68
            }
          }
        }
      }

      const top = colorAt(time / WHEEL_SECONDS)
      const bottom = colorAt(time / WHEEL_SECONDS + APART)

      for (let row = 0, cell = 0; row < rows; row += 1) {
        const color = mix(top, bottom, row / rows)
        const inks = Array.from({ length: SHADES }, (_, shade) => inkOf(105 + (150 * shade) / SHADES, color))

        for (let column = 0; column < columns; column += 1, cell += 1) {
          const value = field[cell]!

          if (value > 0.72) {
            // A bright rim, and a softer middle.
            const isRim = value < 1.08
            const shade = isRim ? SHADES - 1 : Math.min(SHADES - 4, ((value - 1) * 9) | 0)
            raw.masks[cell] = value > 0.9 ? 0xff : value > 0.8 ? 0xed : 0x54
            raw.inks[cell] = inks[shade]!
            raw.light[cell] = 200
          }
        }
      }
    },
    // The lamp boils: small blobs rush up.
    celebrate: () => {
      blobs = [
        ...blobs,
        ...Array.from({ length: 7 }, () => ({
          ...newBlob(),
          y: height,
          vy: -between(0.25, 0.5) * height,
          size: between(0.045, 0.08) * Math.min(height, width),
          heat: 1.6,
        })),
      ]
    },
  }
}
