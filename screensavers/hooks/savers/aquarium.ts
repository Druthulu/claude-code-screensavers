import { dotBit } from '../canvas'
import type { Canvas, Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

type Fish = {
  x: number
  y: number
  // Half the body's length, in dots; the rest of the fish follows from it.
  size: number
  tall: number
  way: 1 | -1
  speed: number
  beat: number
  body: Color
  stripe: Color
  stripes: number
}

type Bubble = { x: number; y: number; radius: number; beat: number }

type Weed = { x: number; tall: number; beat: number; color: Color }

const KINDS: readonly [Pick<Fish, 'body' | 'stripe' | 'stripes' | 'tall'>, ...Pick<Fish, 'body' | 'stripe' | 'stripes' | 'tall'>[]] = [
  { body: [255, 135, 45], stripe: [255, 250, 240], stripes: 3, tall: 0.55 }, // clownfish
  { body: [70, 130, 255], stripe: [255, 225, 80], stripes: 1, tall: 0.6 }, // blue tang
  { body: [255, 225, 80], stripe: [255, 255, 235], stripes: 2, tall: 0.8 }, // butterfly fish
  { body: [195, 110, 255], stripe: [255, 205, 90], stripes: 1, tall: 0.5 }, // royal gramma
  { body: [255, 90, 100], stripe: [255, 190, 190], stripes: 2, tall: 0.45 },
  { body: [80, 230, 190], stripe: [190, 255, 235], stripes: 2, tall: 0.42 },
]
const GREENS: readonly [Color, ...Color[]] = [
  [70, 215, 105],
  [135, 220, 80],
  [50, 190, 145],
]
const WATER: Color = [170, 225, 255]
const SAND: Color = [235, 205, 140]

const drawFish = (canvas: Canvas, fish: Fish): void => {
  const { size, way, body, stripe, stripes } = fish
  const half = size * fish.tall
  const wag = Math.sin(fish.beat) * half * 0.35
  // Small fish are far away, and dimmer.
  const glow = 0.6 + 0.4 * Math.min(1, size / 13)

  // `along` runs from the nose at 1 to the tail's end at -1.75.
  for (let dotX = -Math.ceil(size * 1.75); dotX <= size; dotX += 1) {
    const along = dotX / size
    const isBody = along > -0.95
    const reach = isBody
      ? half * Math.sqrt(Math.max(0, 1 - along * along)) * (1 - 0.18 * along)
      : half * (0.12 + ((-along - 0.95) / 0.8) * 0.8)
    const shift = isBody ? 0 : wag * ((-along - 0.95) / 0.8)
    const isStriped =
      isBody && along < 0.62 && Math.abs(((along + 1) * (stripes + 0.5)) % 1.6) < 0.36

    // Three shades from the back down to the belly.
    const x = Math.round(fish.x + dotX * way)
    const y = Math.round(fish.y + shift)

    for (let third = 0; third < 3; third += 1) {
      canvas.column(
        x,
        y - reach + (third * 2 * reach) / 3,
        y - reach + ((third + 1) * 2 * reach) / 3,
        glow * (255 - 50 * third),
        isStriped ? stripe : body,
      )
    }

    // A fin along the back.
    if (along > -0.55 && along < 0.25) {
      const fin = half * 0.38 * (1 - Math.abs(along + 0.15) / 0.4)
      canvas.line(
        [Math.round(fish.x + dotX * way), Math.round(fish.y - reach)],
        [Math.round(fish.x + (dotX - 2) * way), Math.round(fish.y - reach - fin)],
        150 * glow,
        stripe,
      )
    }
  }

  const eye = size > 10 ? 2 : 1

  for (let dot = 0; dot < eye * eye; dot += 1) {
    canvas.erase(
      Math.round(fish.x + size * 0.6 * way) + (dot % eye),
      Math.round(fish.y - half * 0.28) + Math.floor(dot / eye),
    )
  }
}

export const createAquarium: CreateSaver = (width, height) => {
  const floor = height - 5
  const newFish = (isInside: boolean, size = between(6, 15)): Fish => {
    const way = Math.random() < 0.5 ? 1 : -1

    return {
      ...pick(KINDS),
      size,
      way,
      x: isInside ? between(0, width) : way === 1 ? -size * 2 : width + size * 2,
      y: between(0.08, 0.8) * height,
      // Near fish are bigger and pass faster.
      speed: size * between(0.9, 1.7),
      beat: between(0, 6),
    }
  }
  const count = Math.round(Math.min(14, Math.max(4, (width * height) / 5200)))
  let fishes = Array.from({ length: count }, () => newFish(true))
  let school: Fish[] = []
  let bubbles: Bubble[] = []
  let time = 0
  const weeds = Array.from(
    { length: Math.max(3, Math.round(width / 22)) },
    (): Weed => ({
      x: between(0, width),
      tall: between(0.14, 0.42) * height,
      beat: between(0, 6),
      color: pick(GREENS),
    }),
  )

  // The sand never moves: its dots, by cell.
  const sand = new Map<number, number>()

  for (let x = 0; x < width; x += 1) {
    const top = Math.round(floor + 1.6 * Math.sin(x * 0.045) + Math.sin(x * 0.13))

    for (let y = Math.max(0, top); y < height; y += 1) {
      if (y === top || (x * 7 + y * 13) % 5 < 2) {
        const cell = (y >> 2) * (width / 2) + (x >> 1)
        sand.set(cell, (sand.get(cell) ?? 0) | dotBit(x, y))
      }
    }
  }

  const swim = (fish: Fish, seconds: number, energy: number): void => {
    const pace = 1 + 1.8 * energy
    fish.x += fish.speed * fish.way * seconds * pace
    fish.beat += seconds * (5 + 40 / fish.size) * (0.6 + 0.4 * pace)
    fish.y += Math.sin(time * 0.5 + fish.size) * seconds * 2.2
  }

  const isGone = (fish: Fish): boolean =>
    fish.way === 1 ? fish.x > width + fish.size * 2 : fish.x < -fish.size * 2

  return {
    step: (seconds, energy) => {
      time += seconds

      for (const fish of [...fishes, ...school]) {
        swim(fish, seconds, energy)

        if (Math.random() < seconds * (0.05 + 0.25 * energy)) {
          bubbles.push({
            x: fish.x + fish.size * fish.way,
            y: fish.y,
            radius: between(0.6, 1.6),
            beat: between(0, 6),
          })
        }
      }

      fishes = fishes.map(fish => (isGone(fish) ? newFish(false) : fish))
      school = school.filter(fish => !isGone(fish))

      if (Math.random() < seconds * (0.7 + 3 * energy)) {
        bubbles.push({
          x: between(0, width),
          y: floor,
          radius: between(0.6, 3),
          beat: between(0, 6),
        })
      }

      for (const bubble of bubbles) {
        bubble.beat += seconds * 3
        bubble.y -= seconds * (9 + bubble.radius * 4) * (1 + energy * 0.6)
        bubble.x += Math.sin(bubble.beat) * seconds * 5
      }

      bubbles = bubbles.filter(bubble => bubble.y > -4).slice(-120)
    },
    draw: canvas => {
      for (const [cell, mask] of sand) {
        canvas.put(cell, mask, 140, SAND)
      }

      for (const weed of weeds) {
        for (let up = 0; up < weed.tall; up += 1) {
          const sway = Math.sin(time * 1.1 + weed.beat + up * 0.07) * up * 0.12
          const x = Math.round(weed.x + sway)
          const level = 90 + 120 * (up / weed.tall)
          canvas.plot(x, floor - up, level, weed.color)
          canvas.plot(x + 1, floor - up, level, weed.color)

          if (up % 6 === 3 && up < weed.tall - 3) {
            const side = up % 12 === 3 ? 1 : -1
            canvas.line([x, floor - up], [x + side * 4, floor - up - 4], level, weed.color)
          }
        }
      }

      // Far fish first, so that near ones pass in front.
      for (const fish of [...school, ...fishes].sort((one, two) => one.size - two.size)) {
        drawFish(canvas, fish)
      }

      for (const { x, y, radius } of bubbles) {
        const dots = Math.max(1, Math.round(radius * 7))

        for (let dot = 0; dot < dots; dot += 1) {
          const angle = (dot / dots) * Math.PI * 2
          canvas.plot(
            Math.round(x + Math.cos(angle) * radius),
            Math.round(y + Math.sin(angle) * radius),
            225,
            WATER,
          )
        }
      }
    },
    // A school of small fish hurries by.
    celebrate: () => {
      const lead = newFish(false, 4)
      const y = between(0.2, 0.6) * height
      school = Array.from({ length: 12 }, () => ({
        ...lead,
        x: lead.x - lead.way * between(0, 150),
        y: y + between(-0.16, 0.16) * height,
        speed: between(34, 40),
        beat: between(0, 6),
      }))
    },
  }
}
