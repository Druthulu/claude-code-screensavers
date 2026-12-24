import type { Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

type Drop = { x: number; y: number; speed: number }

type Bolt = { lines: { from: [number, number]; to: [number, number]; level: number }[]; age: number; wait: number }

const RAIN: Color = [120, 160, 215]
const CLOUD: Color = [125, 135, 165]
const LIT: Color = [225, 225, 255]
const BOLT: Color = [235, 235, 255]
const GLOW: Color = [175, 150, 255]
const BOLT_SECONDS = 0.75

export const createStorm: CreateSaver = (width, height) => {
  const most = Math.round(Math.min(900, Math.max(30, (width * height) / 85)))
  const drops = Array.from({ length: most }, (): Drop => ({
    x: between(-0.2, 1) * width,
    y: between(0, height),
    speed: between(1.1, 1.8) * height,
  }))
  const puffs = Array.from({ length: Math.max(4, Math.round(width / 15)) }, () => ({
    x: between(0, width),
    y: between(-0.03, 0.12) * height,
    wide: between(18, 42),
    tall: between(5, 12) * Math.min(1.4, height / 130),
    speed: between(3, 9),
  }))
  const specks = Array.from({ length: 105 }, () => {
    const angle = between(0, 6.28)
    const out = Math.sqrt(Math.random())

    return { x: Math.cos(angle) * out, y: Math.sin(angle) * out, level: between(70, 165) }
  })
  let splashes: { x: number; age: number }[] = []
  let bolts: Bolt[] = []
  let untilBolt = 2
  let falling = 0.5

  const strike = (wait: number): void => {
    const lines: Bolt['lines'] = []

    const grow = (x: number, y: number, way: number, end: number, level: number, depth: number): void => {
      let atX = x
      let atY = y

      while (atY < end && lines.length < 170) {
        const toX = atX + between(-7, 7) + way * 3
        const toY = atY + between(4, 9)
        lines.push({ from: [atX, atY], to: [toX, toY], level })
        atX = toX
        atY = toY

        if (depth < 3 && Math.random() < 0.13) {
          grow(atX, atY, pick([-1, 1]) * between(0.7, 1.6), atY + (end - atY) * between(0.25, 0.65), level * 0.62, depth + 1)
        }
      }
    }

    grow(between(0.08, 0.92) * width, height * 0.08, between(-0.4, 0.4), height, 255, 0)
    bolts.push({ lines, age: 0, wait })
  }

  return {
    step: (seconds, energy) => {
      falling = 0.42 + 0.58 * energy
      const wind = width * (0.05 + 0.13 * energy)

      for (const drop of drops) {
        drop.y += drop.speed * seconds * (0.85 + 0.35 * energy)
        drop.x += wind * seconds

        if (drop.y > height) {
          if (splashes.length < 90 && Math.random() < 0.5) {
            splashes.push({ x: drop.x, age: 0 })
          }

          drop.y = between(-0.1, 0.1) * height
          drop.x = between(-0.2, 1) * width
        }
      }

      for (const splash of splashes) {
        splash.age += seconds * 4
      }

      splashes = splashes.filter(({ age }) => age < 1)

      for (const puff of puffs) {
        puff.x += puff.speed * seconds * (1 + 2.5 * energy)

        if (puff.x > width + puff.wide) {
          puff.x = -puff.wide
        }
      }

      untilBolt -= seconds * (1 + 2.6 * energy)

      if (untilBolt < 0) {
        strike(0)
        untilBolt = between(3, 9)
      }

      for (const bolt of bolts) {
        bolt.wait -= seconds
        bolt.age += bolt.wait < 0 ? seconds / BOLT_SECONDS : 0
      }

      bolts = bolts.filter(({ age }) => age < 1)
    },
    draw: canvas => {
      const live = bolts.filter(({ wait }) => wait < 0)
      // Lightning flickers: two or three pulses, each weaker.
      const flash = Math.max(0, ...live.map(({ age }) => (1 - age) * (0.82 + 0.18 * Math.cos(age * 19))))

      for (const { x, y, wide, tall } of puffs) {
        for (const speck of specks) {
          canvas.plot(
            x + speck.x * wide,
            y + speck.y * tall,
            speck.level + 165 * flash,
            flash > 0.25 ? LIT : CLOUD,
          )
        }
      }

      const count = drops.length * falling

      for (let at = 0; at < count; at += 1) {
        const { x, y, speed } = drops[at]!
        const long = speed * 0.036
        canvas.line([x, y], [x - long * 0.16, y - long], 75 + (speed / height) * 60 + 60 * flash, RAIN)
      }

      for (const { x, age } of splashes) {
        const out = 1 + age * 4
        canvas.plot(x - out, height - 1 - age * 3, 200 * (1 - age), RAIN)
        canvas.plot(x + out, height - 1 - age * 3, 200 * (1 - age), RAIN)
        canvas.plot(x, height - 1, 130, RAIN)
      }

      for (const { lines, age } of live) {
        const glow = (1 - age) * (0.82 + 0.18 * Math.cos(age * 19))

        for (const { from, to, level } of lines) {
          canvas.line(from, to, level * glow, BOLT)

          if (level > 200) {
            canvas.line([from[0] + 1, from[1]], [to[0] + 1, to[1]], level * glow, BOLT)
            canvas.line([from[0] - 2, from[1]], [to[0] - 2, to[1]], level * glow * 0.45, GLOW)
          }
        }
      }
    },
    celebrate: () => {
      for (const wait of [0, 0.25, 0.4, 0.9]) {
        strike(wait)
      }
    },
  }
}
