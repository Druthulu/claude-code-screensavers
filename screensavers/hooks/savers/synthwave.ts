import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, mix } from '../shapes'

const GRID: Color = [255, 70, 215]
const PEAK: Color = [90, 225, 255]
const SUN_TOP: Color = [255, 235, 110]
const SUN_LOW: Color = [255, 60, 150]
const RAY: Color = [130, 235, 255]
const ACROSS = 13
const DEEP = 15
// Half of the flat road, in squares.
const ROAD = 2

const heightAt = (side: number, row: number): number => {
  const out = Math.abs(side) - ROAD

  if (out <= 0) {
    return 0
  }

  const rough = Math.sin(side * 12.9898 + row * 78.233) * 43758.5453
  const lump = rough - Math.floor(rough)

  return Math.min(1.9, out * 0.3) * (0.3 + 0.9 * lump)
}

export const createSynthwave: CreateSaver = (width, height) => {
  const twinkle = createTwinkles(Math.round(width / 5), width, height * 0.45)
  const horizon = height * 0.54
  const lens = width * 0.36
  let gone = 0
  let speed = 1
  let time = between(0, 60)
  let glare = 0
  let rays: { x: number; y: number; age: number }[] = []

  return {
    step: (seconds, energy) => {
      speed = 1.3 + 4.2 * energy
      gone += speed * seconds
      time += seconds
      glare = Math.max(0, glare - seconds / 3)

      for (const ray of rays) {
        ray.age += seconds
      }

      rays = rays.filter(({ age }) => age < 1.1)

      if (Math.random() < seconds * (0.12 + 0.5 * energy)) {
        rays.push({ x: between(0.1, 0.9) * width, y: between(0.02, 0.25) * height, age: 0 })
      }
    },
    draw: canvas => {
      twinkle(canvas, time)

      for (const { x, y, age } of rays) {
        const at = age * width * 0.35
        canvas.line([x + at, y + at * 0.3], [x + at - 26, y + at * 0.3 - 8], 255 * (1 - age / 1.1), RAY, 0)
      }

      // The sun, cut by bars that widen and sink toward the horizon.
      const radius = Math.min(height * 0.31, width * 0.19) * (1 + 0.06 * glare)
      const middleY = horizon - radius * 0.62

      for (let y = Math.ceil(middleY - radius); y < horizon; y += 1) {
        const down = (y - middleY + radius) / (radius * 1.62)
        const bar = (down * 9 - time * 0.35) % 1
        const isCut = down > 0.42 && (bar + 1) % 1 < (down - 0.36) * 0.75

        if (!isCut) {
          const half = Math.sqrt(Math.max(0, radius * radius - (y - middleY) ** 2))
          canvas.line(
            [width / 2 - half, y],
            [width / 2 + half, y],
            205 + 50 * glare,
            mix(SUN_TOP, SUN_LOW, Math.min(1, down * 1.15)),
          )
        }
      }

      const shift = gone % 1
      const row0 = Math.floor(gone)
      let far: (readonly [number, number, number])[] | undefined

      // The last row lies behind the eye: it carries the road off the window.
      for (let row = DEEP; row >= -1; row -= 1) {
        const away = Math.max(0.2, row - shift + 1.3)
        const scale = lens / away
        const near = 1 - away / (DEEP + 1)
        const points = Array.from({ length: ACROSS * 2 + 1 }, (_, at): readonly [number, number, number] => {
          const side = at - ACROSS
          const up = heightAt(side, row0 + row)

          return [width / 2 + side * scale * 0.52, horizon + (0.62 - up) * scale * 0.5, up]
        })

        for (const [at, [x, y, up]] of points.entries()) {
          const level = 45 + 210 * near ** 1.4
          const color = up > 0.75 ? PEAK : GRID
          const next = points[at + 1]
          const behind = far?.[at]

          if (next !== undefined && y < height && x < width && next[0] > 0) {
            canvas.line([x, y], [next[0], next[1]], level, color)
          }

          const isSeen = behind !== undefined && behind[1] < height && (x > 0 || behind[0] > 0) && (x < width || behind[0] < width)

          if (isSeen) {
            canvas.line([x, y], [behind[0], behind[1]], level * 0.85, color)
          }
        }

        far = points
      }

      canvas.line([0, horizon + 1], [width, horizon + 1], 150, GRID)
    },
    // The sun flares and stars shoot by.
    celebrate: () => {
      glare = 1
      rays.push(
        ...Array.from({ length: 9 }, (_, at) => ({
          x: between(0, 0.9) * width,
          y: between(0, 0.3) * height,
          age: -at * 0.09,
        })),
      )
    },
  }
}
