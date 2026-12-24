import type { Canvas, Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

const STRANDS: readonly [Color, Color] = [
  [95, 175, 255],
  [255, 110, 170],
]
// The four bases, each with the one it always pairs with.
const PAIRS: readonly [readonly [Color, Color], ...(readonly [Color, Color])[]] = [
  [[255, 200, 70], [90, 230, 140]],
  [[90, 230, 140], [255, 200, 70]],
  [[255, 105, 90], [185, 125, 255]],
  [[185, 125, 255], [255, 105, 90]],
]
const TURN = 0.052
const GAP = 7
// How long each short line of a strand is.
const BIT = 6

export const createDna: CreateSaver = (width, height) => {
  const long = Math.sqrt(width * width + height * height) / 2 + 20
  const rungs = Array.from({ length: Math.ceil((long * 2) / GAP) }, () => pick(PAIRS))
  const motes = Array.from({ length: 90 }, () => ({
    x: between(0, width),
    y: between(0, height),
    speed: between(2, 9),
    color: pick(pick(PAIRS)),
  }))
  let turn = between(0, 6)
  let time = between(0, 60)
  let copying = 0

  const drawHelix = (
    canvas: Canvas,
    offset: number,
    lean: number,
    radius: number,
    dim: number,
    open: number,
  ): void => {
    const cos = Math.cos(lean)
    const sin = Math.sin(lean)
    const place = (along: number, side: number): readonly [number, number] => [
      width / 2 + along * cos - (side + offset) * sin,
      height / 2 + along * sin + (side + offset) * cos,
    ]

    for (const [at, pair] of rungs.entries()) {
      const along = at * GAP - long
      const middleX = width / 2 + along * cos

      if (middleX < -radius * 2 || middleX > width + radius * 2) {
        continue
      }

      const angle = along * TURN + turn
      const wave = Math.sin(angle) * radius
      const front = Math.cos(angle)
      const parted = open * radius * 0.9

      for (const [half, color] of pair.entries()) {
        const way = half === 0 ? 1 : -1
        // Pairs part in the middle while the strand is being copied.
        const from = place(along, wave * way + parted * way)
        const to = place(along, wave * way * 0.06 * (1 - open) + parted * way + wave * way * open * 0.55)
        canvas.line(from, to, dim * (105 + 65 * front * way), color)
      }
    }

    // Each strand is short lines, side by side where it is in front.
    for (const [half, color] of STRANDS.entries()) {
      const way = half === 0 ? 1 : -1
      const shift = open * radius * 0.9 * way
      let last = place(-long, Math.sin(turn - long * TURN) * radius * way + shift)

      for (let along = -long + BIT; along < long; along += BIT) {
        const angle = along * TURN + turn
        const next = place(along, Math.sin(angle) * radius * way + shift)
        const front = Math.cos(angle) * way

        if (next[0] >= -BIT && last[0] <= width + BIT) {
          const level = dim * (165 + 90 * front)
          canvas.line(last, next, level, color)
          canvas.line([last[0], last[1] + 1], [next[0], next[1] + 1], level, color)

          if (front > 0.1 && dim === 1) {
            canvas.line([last[0], last[1] - 1], [next[0], next[1] - 1], level, color)
            canvas.line([last[0], last[1] + 2], [next[0], next[1] + 2], level, color)
          }
        }

        last = next
      }
    }
  }

  return {
    step: (seconds, energy) => {
      turn += seconds * (0.75 + 2.3 * energy)
      time += seconds
      copying = Math.max(0, copying - seconds / 6)

      for (const mote of motes) {
        mote.y -= mote.speed * seconds * (1 + 2 * energy)

        if (mote.y < 0) {
          mote.y = height
          mote.x = between(0, width)
        }
      }
    },
    draw: canvas => {
      const lean = -0.24 + 0.17 * Math.sin(time * 0.11)
      const radius = height * 0.19

      for (const { x, y, speed, color } of motes) {
        canvas.plot(x, y, 55 + speed * 11, color)
      }

      drawHelix(canvas, -height * 0.42, lean + 0.1, radius * 0.42, 0.42, 0)
      drawHelix(canvas, height * 0.44, lean - 0.08, radius * 0.42, 0.42, 0)
      drawHelix(canvas, 0, lean, radius, 1, Math.sin(copying * Math.PI))
    },
    // The strands part, as they do to be copied, and close again.
    celebrate: () => {
      copying = 1
    },
  }
}
