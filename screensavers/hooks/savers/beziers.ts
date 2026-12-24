import { hue } from '../canvas'
import type { Canvas } from '../canvas'
import { bounce, createBouncer } from '../saver'
import type { CreateSaver } from '../saver'

type Point = readonly [number, number]

const POINTS = 5
const LOOPS = 2
const PIECES = 8
const MOST_COPIES = 15

const middle = (one: Point, two: Point): Point => [
  (one[0] + two[0]) / 2,
  (one[1] + two[1]) / 2,
]

// A smooth closed loop: one curve per point, joined at the midpoints.
const drawLoop = (
  canvas: Canvas,
  points: readonly Point[],
  level: number,
  turn: number,
): void => {
  const count = points.length

  for (const [at, point] of points.entries()) {
    const from = middle(points[(at + count - 1) % count] ?? point, point)
    const to = middle(point, points[(at + 1) % count] ?? point)
    let last = from

    for (let piece = 1; piece <= PIECES; piece += 1) {
      const t = piece / PIECES
      const s = 1 - t
      const next: Point = [
        s * s * from[0] + 2 * s * t * point[0] + t * t * to[0],
        s * s * from[1] + 2 * s * t * point[1] + t * t * to[1],
      ]
      canvas.line(last, next, level, hue(turn + ((at + t) / count) * 0.18))
      last = next
    }
  }
}

export const createBeziers: CreateSaver = (width, height) => {
  const loops = Array.from({ length: LOOPS }, (_, at) => ({
    points: Array.from({ length: POINTS }, () => createBouncer(width, height)),
    turn: at / LOOPS + Math.random() * 0.2,
    trail: [] as Point[][],
  }))
  let sinceCopy = 0
  let copies = 8

  return {
    step: (seconds, energy) => {
      const pace = seconds * (0.9 + 2 * energy)
      copies = 8 + (MOST_COPIES - 8) * energy
      sinceCopy += pace
      const isCopied = sinceCopy > 0.14

      if (isCopied) {
        sinceCopy = 0
      }

      for (const loop of loops) {
        loop.turn += seconds * (0.03 + 0.07 * energy)

        for (const point of loop.points) {
          bounce(point, width, height, pace)
        }

        if (isCopied) {
          loop.trail.unshift(loop.points.map(({ x, y }): Point => [x, y]))
          loop.trail.length = Math.min(loop.trail.length, MOST_COPIES)
        }
      }
    },
    draw: canvas => {
      for (const { points, trail, turn } of loops) {
        const now = points.map(({ x, y }): Point => [x, y])

        for (const [age, copy] of [now, ...trail.slice(0, Math.round(copies))].entries()) {
          const level = 255 * (1 - age / (copies + 2)) ** 1.3
          drawLoop(canvas, copy, level, turn - age * 0.02)
        }
      }
    },
  }
}
