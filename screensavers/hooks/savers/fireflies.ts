import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, disc, mix } from '../shapes'

const GLOW: Color = [215, 255, 90]
const WARM: Color = [255, 225, 110]
const GRASS: readonly Color[] = [
  [60, 130, 85],
  [80, 155, 90],
  [50, 110, 95],
]
const MOON: Color = [235, 235, 215]
// How long they stay together once they blink as one.
const TOGETHER_SECONDS = 14

export const createFireflies: CreateSaver = (width, height) => {
  const count = Math.round(Math.min(150, Math.max(8, (width * height) / 430)))
  const flies = Array.from({ length: count }, () => ({
    x: between(0, width),
    y: between(0.3, 0.95) * height,
    beat: between(0, 6.28),
    speed: between(1.7, 2.3),
    way: between(0, 6.28),
    size: between(1.4, 3.2),
  }))
  const blades = Array.from({ length: Math.round(width / 1.7) }, (_, at) => ({
    x: at * 1.7 + between(-1, 1),
    tall: between(0.05, 0.2) * height * (0.65 + 0.35 * Math.sin(at * 0.04)),
    lean: between(-0.25, 0.25),
    color: GRASS[at % 3]!,
    level: between(70, 165),
  }))
  const twinkle = createTwinkles(Math.round(width / 7), width, height * 0.55)
  let time = between(0, 60)
  let together = 0
  let burst = 0

  return {
    step: (seconds, energy) => {
      time += seconds
      burst = Math.max(0, burst - seconds / 3)

      let sin = 0
      let cos = 0

      for (const fly of flies) {
        sin += Math.sin(fly.beat)
        cos += Math.cos(fly.beat)
      }

      // Each nudges its own rhythm toward the crowd's, as real ones do.
      const crowd = Math.atan2(sin, cos)
      const unity = Math.sqrt(sin * sin + cos * cos) / flies.length
      together = unity > 0.93 ? together + seconds : 0

      if (together > TOGETHER_SECONDS) {
        together = 0

        for (const fly of flies) {
          fly.beat = between(0, 6.28)
        }
      }

      const pull = (0.2 + 0.75 * energy) * (0.3 + unity)

      for (const fly of flies) {
        fly.beat += seconds * (fly.speed * (1 + 0.35 * energy) + pull * Math.sin(crowd - fly.beat))
        fly.way += between(-3, 3) * seconds
        fly.x += Math.cos(fly.way) * seconds * (5 + 9 * energy)
        fly.y += (Math.sin(fly.way) * (3.5 + 6 * energy) - burst * 26) * seconds

        if (fly.x < 0 || fly.x > width || fly.y < height * 0.12 || fly.y > height * 0.97) {
          fly.way = Math.atan2(height * 0.62 - fly.y, width / 2 - fly.x) + between(-0.7, 0.7)
        }
      }
    },
    draw: canvas => {
      twinkle(canvas, time)

      const moon = Math.min(11, height * 0.075)
      disc(canvas, width * 0.83, height * 0.15, moon, 165, MOON)

      for (const { x, tall, lean, color, level } of blades) {
        const sway = (lean + 0.13 * Math.sin(time * 0.9 + x * 0.035)) * tall
        canvas.line([x, height], [x + sway * 0.35, height - tall * 0.55], level * 0.75, color)
        canvas.line([x + sway * 0.35, height - tall * 0.55], [x + sway, height - tall], level, color)
      }

      for (const { x, y, beat, size } of flies) {
        const light = Math.max(burst * 0.9, Math.max(0, Math.sin(beat)) ** 2.2)

        if (light < 0.05) {
          canvas.plot(x, y, 50, GLOW)
        } else {
          disc(canvas, x, y, size * light, 80 + 175 * light, mix(GLOW, WARM, light * 0.6))

          if (light > 0.55) {
            const out = size * light + 2
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
              canvas.plot(x + dx * out, y + dy * out, 130 * light, GLOW)
            }
          }
        }
      }
    },
    // All light up at once and rise.
    celebrate: () => {
      burst = 1
    },
  }
}
