import { hue } from '../canvas'
import type { Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

type Rocket = { x: number; y: number; vx: number; vy: number; top: number; wait: number }

type Spark = {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  fall: number
  color: Color
}

const GOLD: Color = [255, 205, 110]
const FINALE = 14

export const createFireworks: CreateSaver = (width, height) => {
  let rockets: Rocket[] = []
  let sparks: Spark[] = []
  let untilNext = 0.3

  const launch = (wait: number): void => {
    rockets.push({
      x: between(0.12, 0.88) * width,
      y: height,
      vx: between(-0.04, 0.04) * width,
      vy: -between(0.75, 1) * height,
      top: between(0.12, 0.5) * height,
      wait,
    })
  }

  const burst = ({ x, y }: Rocket): void => {
    const kind = pick(['ball', 'ball', 'ring', 'willow'])
    const turn = Math.random()
    const outer = kind === 'willow' ? GOLD : hue(turn)
    const inner = hue(turn + pick([0, 0.33, 0.5]))
    const power = height * between(0.5, 0.85)
    const count = kind === 'ring' ? 56 : 130

    for (let one = 0; one < count; one += 1) {
      const angle = (one / count) * Math.PI * 2 + between(-0.05, 0.05)
      const out = kind === 'ring' ? 1 : Math.sqrt(Math.random())
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * out * power,
        vy: Math.sin(angle) * out * power,
        age: 0,
        life: kind === 'willow' ? between(1.8, 2.8) : between(0.9, 1.7),
        fall: (kind === 'willow' ? 0.32 : 0.2) * height,
        color: out < 0.55 ? inner : outer,
      })
    }
  }

  return {
    step: (seconds, energy) => {
      untilNext -= seconds * (1 + 3.5 * energy)

      if (untilNext <= 0) {
        launch(0)
        untilNext = between(0.7, 2)
      }

      for (const rocket of rockets) {
        rocket.wait -= seconds

        if (rocket.wait <= 0) {
          rocket.x += rocket.vx * seconds
          rocket.y += rocket.vy * seconds
        }
      }

      for (const rocket of rockets.filter(one => one.y <= one.top)) {
        burst(rocket)
      }

      rockets = rockets.filter(one => one.y > one.top)

      for (const spark of sparks) {
        const drag = Math.exp(-2.4 * seconds)
        spark.age += seconds
        spark.vx *= drag
        spark.vy = spark.vy * drag + spark.fall * seconds
        spark.x += spark.vx * seconds
        spark.y += spark.vy * seconds
      }

      sparks = sparks.filter(one => one.age < one.life).slice(-2400)
    },
    draw: canvas => {
      for (const rocket of rockets) {
        if (rocket.wait <= 0) {
          const tail = [rocket.x - rocket.vx * 0.09, rocket.y - rocket.vy * 0.09] as const
          canvas.line([rocket.x, rocket.y], tail, 255, GOLD, 50)
        }
      }

      for (const spark of sparks) {
        const left = 1 - spark.age / spark.life
        // Sparks crackle as they die.
        const level = (left < 0.3 && Math.random() < 0.4 ? 0.4 : 1) * 255 * left ** 0.7
        const tail = [spark.x - spark.vx * 0.13, spark.y - spark.vy * 0.13] as const
        canvas.line([spark.x, spark.y], tail, level, spark.color, level * 0.35)
      }
    },
    celebrate: () => {
      for (let one = 0; one < FINALE; one += 1) {
        launch(one * 0.17)
      }
    },
  }
}
