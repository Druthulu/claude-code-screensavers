import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'

type Star = { x: number; y: number; z: number; color: Color }

const NEAREST = 0.04
const DRIFT = 0.12
const WARP = 0.7
// How many seconds of travel a star's streak covers.
const STREAK_SECONDS = 0.09
const WHITE: Color = [255, 255, 255]
// Real star colors, then the green and purple of nebulae. A color listed
// twice comes up twice as often.
const COLORS: readonly Color[] = [
  WHITE,
  WHITE,
  [175, 205, 255], // blue-white
  [175, 205, 255],
  [90, 150, 255], // blue
  [90, 150, 255],
  [255, 225, 120], // yellow
  [255, 160, 60], // orange
  [255, 160, 60],
  [255, 85, 75], // red
  [255, 85, 75],
  [90, 235, 140], // green
  [185, 115, 255], // purple
  [255, 120, 210], // pink
]

const newStar = (z: number): Star => ({
  x: between(-1, 1),
  y: between(-1, 1),
  z,
  color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? WHITE,
})

const isOutside = (star: Star): boolean =>
  star.z <= NEAREST ||
  Math.abs(star.x / star.z) > 1 ||
  Math.abs(star.y / star.z) > 1

export const createStars: CreateSaver = (width, height) => {
  const count = Math.round(Math.min(260, Math.max(40, (width * height) / 400)))
  let speed = DRIFT
  let stars = Array.from({ length: count }, () => newStar(between(NEAREST, 1)))

  return {
    step: (seconds, energy) => {
      speed = DRIFT + (WARP - DRIFT) * energy
      stars = stars.map(star => {
        const next = { ...star, z: star.z - speed * seconds }

        return isOutside(next) ? newStar(between(0.9, 1)) : next
      })
    },
    draw: canvas => {
      for (const star of stars) {
        const near = 1 - star.z
        const level = 105 + 150 * Math.min(1, near * 1.25)
        const at = (z: number): [number, number] => [
          Math.floor((star.x / z + 1) * 0.5 * width),
          Math.floor((star.y / z + 1) * 0.5 * height),
        ]
        const [x, y] = at(star.z)
        const tail = at(Math.min(1, star.z + speed * STREAK_SECONDS))
        canvas.line([x, y], tail, level, star.color, level * 0.3)

        // Like the original, a star is a square that grows as it comes closer.
        const size = near > 0.88 ? 3 : near > 0.6 ? 2 : 1

        for (let dot = 0; dot < size * size; dot += 1) {
          canvas.plot(x + (dot % size), y + Math.floor(dot / size), level, star.color)
        }
      }
    },
  }
}
