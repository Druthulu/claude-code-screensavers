import type { Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

const STARS = 760
const CLOUDS = 46
const CLOUD_MOTES = 34
const BULGE = 300
const SKY_STARS = 70
// How tightly the arms wind.
const TWIST = 2.5
const FLASH_SECONDS = 3.2

// Two strong arms with a weaker one between each.
const ARMS: readonly [number, ...number[]] = [0, 0, Math.PI, Math.PI, Math.PI / 2, -Math.PI / 2]
const NEBULAE: readonly [Color, ...Color[]] = [
  [255, 85, 150], // glowing hydrogen
  [255, 85, 150],
  [225, 80, 255],
  [140, 95, 255],
  [70, 140, 255],
  [60, 225, 235],
  [80, 245, 165],
  [255, 150, 70],
]
// Star colors from the old, warm middle out to the young, blue edge.
const STAR_COLORS: readonly Color[] = [
  [255, 215, 150],
  [255, 228, 180],
  [255, 240, 215],
  [255, 250, 245],
  [225, 235, 255],
  [195, 217, 255],
  [165, 200, 255],
  [145, 185, 255],
]
const BULGE_COLORS: readonly [Color, ...Color[]] = [
  [255, 236, 195],
  [255, 214, 140],
  [255, 190, 110],
]
const WHITE: Color = [255, 255, 255]

// Mostly near 0, and seldom past 2 either way.
const spread = (): number => Math.random() + Math.random() + Math.random() + Math.random() - 2

type Mote = {
  // How far out along its arm, 0 to 1; everything drifts slowly inward.
  out: number
  angle: number
  lift: number
  level: number
  color: Color | undefined
}

export const createGalaxy: CreateSaver = (width, height) => {
  const reach = Math.min(width * 0.47, height * 0.64)
  const motes: Mote[] = []

  for (let one = 0; one < CLOUDS; one += 1) {
    const arm = pick(ARMS)
    const out = between(0.1, 1)
    const angle = arm + spread() * 0.12
    const color = pick(NEBULAE)
    const size = between(0.7, 1.9)

    for (let mote = 0; mote < CLOUD_MOTES; mote += 1) {
      motes.push({
        out: (out + spread() * 0.045 * size + 1) % 1,
        angle: angle + spread() * 0.17 * size,
        lift: spread() * 0.03,
        level: between(115, 245),
        color,
      })
    }
  }

  for (let one = 0; one < STARS; one += 1) {
    const isLoose = Math.random() < 0.22
    motes.push({
      out: Math.random(),
      angle: isLoose ? between(0, Math.PI * 2) : pick(ARMS) + spread() * 0.24,
      lift: spread() * 0.025,
      level: isLoose ? between(60, 140) : Math.random() < 0.12 ? 255 : between(80, 185),
      color: undefined,
    })
  }

  const bulge = Array.from({ length: BULGE }, () => {
    const out = 0.17 * Math.random() ** 1.3
    const angle = between(0, Math.PI * 2)
    const up = between(-1, 1)

    return {
      x: Math.cos(angle) * out * Math.sqrt(1 - up * up),
      y: Math.sin(angle) * out * Math.sqrt(1 - up * up),
      z: up * out * 0.75,
      level: 255 - 700 * out,
      color: pick(BULGE_COLORS),
    }
  })
  const sky = Array.from({ length: SKY_STARS }, () => ({
    x: between(0, width),
    y: between(0, height),
    beat: between(0, 6),
  }))
  let time = between(0, 60)
  let spin = 0
  let flow = 0
  let flashes: { out: number; angle: number; age: number }[] = []

  return {
    step: (seconds, energy) => {
      const pace = seconds * (1 + 2.6 * energy)
      time += seconds * (1 + energy)
      spin += pace * 0.17
      flow += pace * 0.011

      for (const flash of flashes) {
        flash.age += seconds
      }

      flashes = flashes.filter(flash => flash.age < FLASH_SECONDS)
    },
    draw: canvas => {
      // The whole disk tips and leans as it turns.
      const tip = 0.62 + 0.36 * Math.sin(time * 0.16)
      const lean = 0.45 * Math.sin(time * 0.1)
      const tipSin = Math.sin(tip)
      const tipCos = Math.cos(tip)
      const leanSin = Math.sin(lean)
      const leanCos = Math.cos(lean)
      const middleX = width / 2
      const middleY = height / 2

      const place = (x: number, y: number, z: number): readonly [number, number, number] => {
        const near = y * tipCos + z * tipSin
        const scale = reach / (1 - 0.3 * near)
        const down = y * tipSin - z * tipCos

        return [
          middleX + (x * leanCos - down * leanSin) * scale,
          middleY + (x * leanSin + down * leanCos) * scale,
          near,
        ]
      }

      for (const star of sky) {
        canvas.plot(star.x, star.y, 70 + 40 * Math.sin(time * 1.7 + star.beat), WHITE)
      }

      for (const mote of motes) {
        const out = (((mote.out - flow) % 1) + 1) % 1
        const far = 0.07 + 0.93 * out
        // Drifting in along a winding arm turns the middle faster than the edge.
        const angle = mote.angle + spin - TWIST * Math.log(far + 0.12)
        const y = Math.sin(angle) * far
        // `place`, written out: this runs for every star.
        const near = y * tipCos + mote.lift * tipSin
        const scale = reach / (1 - 0.3 * near)
        const x = Math.cos(angle) * far
        const down = y * tipSin - mote.lift * tipCos
        const dotX = middleX + (x * leanCos - down * leanSin) * scale
        const dotY = middleY + (x * leanSin + down * leanCos) * scale
        const edge = out > 0.8 ? (1 - out) * 5 : out < 0.06 ? out * 16 : 1
        const level = mote.level * edge * (0.85 + 0.2 * near)

        if (mote.color === undefined) {
          canvas.plot(dotX, dotY, level, STAR_COLORS[(out * 8) | 0]!)

          if (mote.level === 255) {
            canvas.plot(dotX + 1, dotY, level, STAR_COLORS[(out * 8) | 0]!)
          }
        } else {
          canvas.plot(dotX, dotY, level, mote.color)
          canvas.plot(dotX + 1, dotY + 1, level * 0.8, mote.color)
        }
      }

      const turnSin = Math.sin(spin * 2.2)
      const turnCos = Math.cos(spin * 2.2)

      for (const star of bulge) {
        const [x, y] = place(
          star.x * turnCos - star.y * turnSin,
          star.x * turnSin + star.y * turnCos,
          star.z,
        )
        canvas.plot(x, y, star.level, star.color)
        canvas.plot(x + 1, y, star.level, star.color)
      }

      // A supernova: a flash, then a ring spreading through the disk.
      for (const { out, angle, age } of flashes) {
        const turned = angle + spin
        const x = Math.cos(turned) * out
        const y = Math.sin(turned) * out
        const left = 1 - age / FLASH_SECONDS
        const [dotX, dotY] = place(x, y, 0)
        const size = Math.round(7 * left * Math.min(1, age * 6))

        for (let side = -size; side <= size; side += 1) {
          const tall = size - Math.abs(side)
          canvas.column(dotX + side, dotY - tall, dotY + tall, 255 * left, WHITE)
        }

        for (let dot = 0; dot < 70; dot += 1) {
          const way = (dot / 70) * Math.PI * 2
          const ring = 0.3 * (1 - left ** 2)
          const [ringX, ringY] = place(x + Math.cos(way) * ring, y + Math.sin(way) * ring, 0)
          canvas.plot(ringX, ringY, 255 * left, dot % 2 === 0 ? NEBULAE[5]! : WHITE)
        }
      }
    },
    celebrate: () => {
      flashes.push({ out: between(0.35, 0.75), angle: between(0, Math.PI * 2), age: 0 })
    },
  }
}
