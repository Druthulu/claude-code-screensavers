import { createCanvas } from '../canvas'
import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, drawSprite, sprite } from '../shapes'

const SNOW: Color = [240, 246, 255]
const PINE: Color = [75, 150, 105]
const WOOD: Color = [175, 115, 70]
const WINDOW: Color = [255, 205, 95]
const SMOKE: Color = [140, 145, 160]
const RED: Color = [255, 75, 70]
const GOLD: Color = [255, 210, 100]

const SLEIGH = sprite(
  [
    '..............................................................r..w..',
    '...h.h........h.h........h.h.............................r...rrrww.',
    '....h..........h..........h.............................rrr.rrrrw..',
    'n..bb.........bb.........bb...............................rrrrrr...',
    '..bbbb.......bbbb.......bbbb....g..................gg....rrrrrrrr..',
    '.....bbbbbb.....bbbbbb.....bbbbbbggggggggggggggggg..rr.rrrrrrrrrrr.',
    '.....bbbbbbb....bbbbbbb....bbbbbb...................rrrrrrrrrrrrrr.',
    '.....b.....b....b.....b....b....b....................rrrrrrrrrrrr..',
    '....b.....b.....b....b....b....b....................g..g......g....',
    '...b.....b......b...b....b....b......................ggggggggggggg.',
  ],
  { r: RED, w: SNOW, b: [195, 140, 90], h: [165, 120, 80], n: RED, g: GOLD },
)

export const createSnow: CreateSaver = (width, height) => {
  const most = Math.round(Math.min(420, Math.max(20, (width * height) / 190)))
  const flakes = Array.from({ length: most }, () => ({
    x: between(0, width),
    y: between(0, height),
    // Near flakes are bigger and fall faster.
    near: Math.random() ** 2,
    beat: between(0, 6.28),
  }))
  const twinkle = createTwinkles(Math.round(width / 10), width, height * 0.5)
  const depth = new Float32Array(width).fill(height * 0.03)
  const deepest = height * 0.17
  const land = createCanvas(width / 2, height / 4)
  const cabin = Math.round(width * between(0.2, 0.75))
  let falling = 0.5
  let wind = 0
  let time = between(0, 60)
  let sleigh: { x: number } | undefined

  const plant = (x: number, tall: number): void => {
    for (let down = 0; down < tall; down += 1) {
      const tier = (down % Math.ceil(tall / 4)) / Math.ceil(tall / 4)
      const half = (0.18 + 0.82 * tier) * (0.3 + 0.7 * (down / tall)) * tall * 0.3
      const y = height - tall - 3 + down

      for (let side = -Math.round(half); side <= half; side += 1) {
        land.wipe(x + side, y, y)
        // Snow lies on the rim of each tier.
        const isSnowy = tier > 0.72 && Math.abs(side) > half * 0.55
        land.plot(x + side, y, isSnowy ? 215 : 75 + 70 * (1 - tier), isSnowy ? SNOW : PINE)
      }
    }
  }

  for (let tree = 0; tree < width / 19; tree += 1) {
    const x = Math.round(between(0, width))

    if (Math.abs(x - cabin) > 26) {
      plant(x, between(0.13, 0.34) * height)
    }
  }

  const half = 15
  const wall = Math.round(height * 0.03) + 17

  for (let side = -half - 4; side <= half + 4; side += 1) {
    const roof = height - wall - Math.max(0, 11 - Math.abs(side) * 0.62)
    land.wipe(cabin + side, roof, height)
    land.column(cabin + side, roof - 1, roof + 1, 235, SNOW)

    if (Math.abs(side) <= half) {
      for (let y = height - wall + 3; y < height; y += 3) {
        land.column(cabin + side, y, y, 150, WOOD)
      }
    }
  }

  for (const at of [-9, 6]) {
    for (let side = 0; side < 5; side += 1) {
      land.column(cabin + at + side, height - wall + 5, height - wall + 9, 255, WINDOW)
    }
  }

  return {
    step: (seconds, energy) => {
      time += seconds
      falling = 0.4 + 0.6 * energy
      wind = Math.sin(time * 0.23) * width * 0.025 + energy * width * 0.16

      for (const flake of flakes) {
        const pace = (0.05 + 0.13 * flake.near) * height * (1 + 1.1 * energy)
        flake.y += pace * seconds
        flake.x += (wind * (0.5 + flake.near) + Math.sin(time * 1.3 + flake.beat) * 5) * seconds

        if (flake.x > width) {
          flake.x -= width
        } else if (flake.x < 0) {
          flake.x += width
        }

        const at = flake.x | 0

        if (flake.y > height - (depth[at] ?? 0)) {
          // It settles, and slides a little to where the snow is lower.
          for (let side = -3; side <= 3; side += 1) {
            const to = at + side

            if (to >= 0 && to < width && depth[to]! < deepest) {
              depth[to] = depth[to]! + 0.1 / (1 + Math.abs(side))
            }
          }

          flake.y = between(-0.08, 0) * height
          flake.x = between(0, width)
        }
      }

      for (let settle = 0; settle < 60; settle += 1) {
        const at = 1 + Math.floor(Math.random() * Math.max(1, width - 2))
        const even = ((depth[at - 1] ?? 0) + (depth[at] ?? 0) + (depth[at + 1] ?? 0)) / 3
        // A deep cover packs down, so that there is always room for more.
        depth[at] = even > deepest * 0.93 ? even * 0.97 : even
      }

      if (sleigh !== undefined) {
        sleigh.x -= seconds * Math.max(45, width * 0.16)

        if (sleigh.x < -80) {
          sleigh = undefined
        }
      }
    },
    draw: canvas => {
      twinkle(canvas, time)

      if (sleigh !== undefined) {
        drawSprite(canvas, SLEIGH, sleigh.x, height * 0.2 + Math.sin(time * 2) * 4)

        for (let dust = 0; dust < 26; dust += 1) {
          canvas.plot(
            sleigh.x + 66 + Math.random() * 46,
            height * 0.2 + 8 + Math.random() * 6 + Math.sin(time * 2) * 4,
            between(80, 255),
            GOLD,
          )
        }
      }

      canvas.paste(land)

      for (let puff = 0; puff < 16; puff += 1) {
        const age = (puff / 16 + time * 0.12) % 1
        canvas.plot(
          cabin + 8 + Math.sin(age * 7 + time) * (1 + age * 4) + wind * age * 0.4,
          height - wall - 9 - age * 32,
          190 * (1 - age),
          SMOKE,
        )
        canvas.plot(cabin + 9 + Math.sin(age * 7 + time) * 3 * age + wind * age * 0.4, height - wall - 10 - age * 32, 150 * (1 - age), SMOKE)
      }

      for (let x = 0; x < width; x += 1) {
        const top = height - depth[x]!
        canvas.wipe(x, top, height)
        canvas.column(x, top, top + 1, 235, SNOW)

        for (let y = top + 3 + (x % 3); y < height; y += 4) {
          canvas.plot(x, y, 175, SNOW)
        }
      }

      for (let at = 0; at < flakes.length * falling; at += 1) {
        const { x, y, near } = flakes[at]!
        canvas.plot(x, y, 105 + 150 * near, SNOW)

        if (near > 0.35) {
          canvas.plot(x + 1, y, 105 + 150 * near, SNOW)
          canvas.plot(x, y + 1, 105 + 150 * near, SNOW)
          canvas.plot(x + 1, y + 1, 105 + 150 * near, SNOW)
        }
      }
    },
    // Somebody flies by.
    celebrate: () => {
      sleigh ??= { x: width + 10 }
    },
  }
}
