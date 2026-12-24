import { hue } from '../canvas'
import { bounce, createBouncer } from '../saver'
import type { CreateSaver } from '../saver'

type Point = readonly [number, number]

const CORNERS = 4
const SHAPES = 2
const MOST_COPIES = 16

export const createMystify: CreateSaver = (width, height) => {
  const shapes = Array.from({ length: SHAPES }, (_, at) => ({
    corners: Array.from({ length: CORNERS }, () => createBouncer(width, height)),
    turn: at / SHAPES + Math.random() * 0.2,
    trail: [] as Point[][],
  }))
  let sinceCopy = 0
  let copies = 6

  return {
    step: (seconds, energy) => {
      const pace = seconds * (0.8 + 1.8 * energy)
      copies = 6 + (MOST_COPIES - 6) * energy
      sinceCopy += pace
      const isCopied = sinceCopy > 0.085

      if (isCopied) {
        sinceCopy = 0
      }

      for (const shape of shapes) {
        shape.turn += seconds * (0.025 + 0.06 * energy)

        for (const corner of shape.corners) {
          bounce(corner, width, height, pace)
        }

        if (isCopied) {
          shape.trail.unshift(shape.corners.map(({ x, y }): Point => [x, y]))
          shape.trail.length = Math.min(shape.trail.length, MOST_COPIES)
        }
      }
    },
    draw: canvas => {
      for (const { corners, trail, turn } of shapes) {
        const now = corners.map(({ x, y }): Point => [x, y])

        for (const [age, points] of [now, ...trail.slice(0, Math.round(copies))].entries()) {
          const level = 255 * (1 - age / (copies + 2)) ** 1.4
          const color = hue(turn - age * 0.008)

          for (const [at, point] of points.entries()) {
            canvas.line(point, points[(at + 1) % points.length] ?? point, level, color)
          }
        }
      }
    },
  }
}
