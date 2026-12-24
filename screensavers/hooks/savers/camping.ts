import { createCanvas } from '../canvas'
import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, disc, drawScaled, sprite } from '../shapes'

type Ember = { x: number; y: number; vx: number; vy: number; age: number; life: number }

const NIGHT_PINE: Color = [60, 105, 95]
const LIT_PINE: Color = [255, 170, 85]
const HILL: Color = [75, 90, 135]
const GRASS: Color = [70, 120, 80]
const TENT: Color = [255, 160, 70]
const TENT_SHADE: Color = [205, 100, 55]
const STONE: Color = [150, 145, 150]
const LOG: Color = [165, 105, 65]
const SMOKE: Color = [120, 120, 140]
const MOON: Color = [240, 238, 215]
const METEOR: Color = [225, 235, 255]
const DUST: Color = [175, 170, 225]
// From the heart of the fire to its tips.
const HEAT: readonly Color[] = [
  [255, 250, 215],
  [255, 225, 120],
  [255, 170, 60],
  [255, 105, 45],
  [225, 60, 45],
]
const CLOTHES = {
  h: [120, 80, 55], s: [255, 200, 155], r: [225, 85, 80], b: [85, 125, 215],
  g: [95, 175, 115], y: [240, 200, 90], k: [105, 85, 80], w: [255, 250, 240], t: [180, 130, 85],
} as const satisfies Record<string, Color>

// Two campers sitting on logs: one toasts a marshmallow, one has a mug.
const TOASTER = sprite([
  '...hhhh.............',
  '..hhhhhh............',
  '..hssssh............',
  '..sssss.............',
  '...sss..............',
  '..rrrrr............w',
  '.rrrrrrr.........ttw',
  '.rrrrrrrrrr...ttt...',
  '.rrrrr.rrrrsstt.....',
  '.rrrrr....s.........',
  '.bbbbbbbbb..........',
  '.bbbbbbbbbb.........',
  '........bbb.........',
  '........bbb.........',
  '........kkkk........',
], CLOTHES)
const SIPPER = sprite([
  '...yyyy.....',
  '..yyyyyy....',
  '.yyyyyyyy...',
  '..sssss.....',
  '...sss......',
  '..ggggg.....',
  '.ggggggg....',
  '.gggggggg...',
  '.ggggg.ggsww',
  '.ggggg...sww',
  '.kkkkkkkkk..',
  '.kkkkkkkkkk.',
  '........kkk.',
  '........kkk.',
  '........bbbb',
], CLOTHES)

export const createCamping: CreateSaver = (width, height) => {
  const ground = Math.round(height * 0.86)
  const fireX = Math.round(width * 0.5)
  const fireSize = Math.min(height * 0.095, width * 0.052)
  const land = createCanvas(width / 2, height / 4)
  // The dots of trees and ground that the fire lights up, and how strongly.
  const lit: { x: number; y: number; level: number }[] = []
  const twinkle = createTwinkles(Math.round(width * 0.85), width, height * 0.75)
  // The Milky Way: faint dust thick along one slanted line.
  const dust = Array.from({ length: Math.round(width * 1.7) }, () => {
    const along = Math.random()
    const off = (Math.random() + Math.random() + Math.random() - 1.5) * 0.2

    return {
      x: along * width,
      y: (0.5 - along * 0.42 + off) * height,
      level: between(35, 95) * (1 - Math.abs(off) * 2.4),
    }
  })
  let embers: Ember[] = []
  let meteors: { x: number; y: number; long: number; age: number }[] = []
  let time = between(0, 60)
  let roar = 0
  let owed = 0
  let crackle = 1
  let blaze = 0
  let untilMeteor = 4

  const plantPine = (x: number, base: number, tall: number, near: number): void => {
    const tiers = Math.max(4, Math.round(tall / 9))
    const widest = tall * 0.23

    // Its outline, so that no star shines through.
    for (let side = -Math.floor(widest); side <= widest; side += 1) {
      land.wipe(x + side, base - tall * (1 - Math.abs(side) / widest) * 0.94, base)
    }

    for (let down = 0; down < tall; down += 1) {
      const tier = ((down / tall) * tiers) % 1
      const half = (0.14 + 0.86 * (down / tall)) * (0.5 + 0.5 * tier) * tall * 0.23
      const y = Math.round(base - tall + down)
      const ragged = ((down * 7919) % 5) / 5

      for (let side = -Math.round(half + ragged); side <= half + ragged; side += 1) {
        land.wipe(x + side, y, y)

        if ((side * 3 + down * 5) % 4 !== 0) {
          land.plot(x + side, y, 62 + 72 * near * (0.5 + 0.5 * tier), NIGHT_PINE)
        }

        // Firelight catches the side that faces the fire.
        const isFacing = x < fireX ? side > half * 0.35 : side < -half * 0.35
        const far = Math.hypot(x + side - fireX, (y - ground) * 1.1) / (width * 0.6)

        if (isFacing && far < 1 && (side + down) % 2 === 0) {
          lit.push({ x: x + side, y, level: near < 1 ? 150 * (1 - far) : 95 + 190 * (1 - far) })
        }
      }
    }

    for (let side = -Math.round(tall * 0.02); side <= tall * 0.02; side += 1) {
      land.column(x + side, base, base + 3, 80, LOG)
    }
  }

  for (let x = 0; x < width; x += 1) {
    const top = height * (0.7 - 0.13 * Math.abs(Math.sin(x * 0.011 + 0.8)) - 0.06 * Math.abs(Math.sin(x * 0.034)))
    land.wipe(x, top, height)
    land.column(x, top, top + 1, 115, HILL)
  }

  // A far line of pines, then the tall ones that frame the clearing.
  for (let x = 0; x < width; x += Math.max(5, Math.round(width / 62))) {
    plantPine(Math.round(x + between(-3, 3)), ground - 5, height * between(0.13, 0.24), 0.45)
  }

  for (const [part, tall] of [[0.03, 0.78], [0.12, 0.6], [0.2, 0.42], [0.81, 0.46], [0.9, 0.64], [0.985, 0.82]] as const) {
    plantPine(Math.round(part * width), ground + 3, height * tall * between(0.92, 1.06), 1)
  }

  for (let x = 0; x < width; x += 1) {
    const edge = ground + Math.round(Math.sin(x * 0.07))
    land.wipe(x, edge, height)
    land.plot(x, edge, 95, GRASS)

    for (let y = edge + 2; y < height; y += 1) {
      const far = Math.hypot(x - fireX, (y - ground) * 3) / (width * 0.42)

      if ((x * 7 + y * 11) % 13 === 0) {
        land.plot(x, y, 60, GRASS)
      }

      if (far < 1 && (x * 5 + y * 3) % 7 === 0) {
        lit.push({ x, y, level: 188 * (1 - far) })
      }
    }
  }

  // The tent, lit from inside, with its door open.
  const tentX = Math.round(width * 0.17)
  const tentTall = Math.round(Math.min(height * 0.2, width * 0.11))
  const tentHalf = Math.round(tentTall * 1.05)

  for (let down = 0; down < tentTall; down += 1) {
    const half = (down / tentTall) * tentHalf
    const y = ground - tentTall + down + 2

    for (let side = -Math.round(half); side <= half + tentTall * 0.5; side += 1) {
      const isDoor = Math.abs(side) < half * 0.32 && down > tentTall * 0.3
      const isSide = side > half
      land.wipe(tentX + side, y, y)

      if (isDoor) {
        land.plot(tentX + side, y, 250, HEAT[1]!)
      } else if ((side + down) % 2 === 0) {
        land.plot(tentX + side, y, isSide ? 120 : 185, isSide ? TENT_SHADE : TENT)
      }
    }

    land.plot(tentX - half, y, 235, TENT)
    land.plot(tentX + half, y, 235, TENT)
    land.plot(tentX + half + tentTall * 0.5, y, 150, TENT_SHADE)
  }

  return {
    step: (seconds, energy) => {
      time += seconds
      blaze = Math.max(0, blaze - seconds / 4)
      roar = 0.75 + 0.55 * energy + 0.5 * blaze
      // Firelight never holds still.
      crackle +=
        (0.8 + 0.2 * Math.sin(time * 9.1) * Math.sin(time * 5.3) + between(-0.18, 0.18) - crackle) * 0.35

      owed += seconds * (7 + 26 * energy + 60 * blaze)

      for (; owed >= 1; owed -= 1) {
        embers.push({
          x: fireX + between(-0.5, 0.5) * fireSize,
          y: ground - fireSize * between(0.4, 1.4),
          vx: between(-5, 5),
          vy: -between(14, 38) * (0.8 + 0.4 * roar),
          age: 0,
          life: between(1.2, 3.6),
        })
      }

      for (const ember of embers) {
        ember.age += seconds
        ember.vx += (Math.sin(time * 1.7 + ember.y * 0.08) * 16 - ember.vx * 0.5) * seconds
        ember.x += ember.vx * seconds
        ember.y += ember.vy * seconds
      }

      embers = embers.filter(ember => ember.age < ember.life).slice(-260)
      untilMeteor -= seconds * (1 + energy)

      if (untilMeteor < 0) {
        untilMeteor = between(5, 14)
        meteors.push({ x: between(0.1, 0.8) * width, y: between(0.02, 0.3) * height, long: between(30, 60), age: 0 })
      }

      for (const meteor of meteors) {
        meteor.age += seconds / 0.9
      }

      meteors = meteors.filter(({ age }) => age < 1)
    },
    draw: canvas => {
      const moonX = width * 0.72
      const moonY = height * 0.16
      const moon = Math.min(12, height * 0.07)
      disc(canvas, moonX, moonY, moon, 215, MOON)

      // A bite out of it makes a crescent.
      for (let side = -Math.ceil(moon); side <= moon; side += 1) {
        const tall = Math.sqrt(Math.max(0, moon * moon - side * side))
        canvas.wipe(moonX + side + moon * 0.5, moonY - tall - moon * 0.15, moonY + tall - moon * 0.15)
      }

      for (const { x, y, level } of dust) {
        canvas.plot(x, y, level, DUST)
      }

      twinkle(canvas, time)

      for (const { x, y, long, age } of meteors) {
        if (age > 0) {
          const at = age * long * 2.2
          canvas.line([x + at, y + at * 0.42], [x + at - long * 0.6, y + (at - long * 0.6) * 0.42], 255 * (1 - age), METEOR, 0)
        }
      }

      // Smoke drifts up in front of the stars.
      for (let puff = 0; puff < 46; puff += 1) {
        const age = (puff / 46 + time * 0.07) % 1
        const wide = 3 + age * 22
        canvas.plot(
          fireX + Math.sin(age * 6 + time * 0.5) * wide * 0.6 + Math.sin(puff * 12.9) * wide * 0.5,
          ground - fireSize * 1.6 - age * height * 0.55,
          105 * (1 - age),
          SMOKE,
        )
      }

      canvas.paste(land)

      const light = crackle * (0.8 + 0.3 * (roar - 0.75))

      for (const { x, y, level } of lit) {
        canvas.plot(x, y, level * light, LIT_PINE)
      }

      // Log seats, and who sits on them.
      const seat = ground + 4
      const scale = Math.max(1, height / 120)
      const seatOut = fireSize * 1.6 + 15 * scale

      for (const side of [-1, 1]) {
        const seatX = fireX + side * seatOut
        canvas.line([seatX - 9 * scale, seat], [seatX + 9 * scale, seat], 190 * light, LOG)
        canvas.line([seatX - 9 * scale, seat + 1], [seatX + 9 * scale, seat + 1], 160 * light, LOG)
        canvas.line([seatX - 9 * scale, seat + 2], [seatX + 9 * scale, seat + 2], 130 * light, LOG)
      }

      const breathe = Math.sin(time * 1.1) > 0 ? 0 : 1
      drawScaled(canvas, TOASTER, fireX - seatOut - 6 * scale, seat - 12 * scale - breathe, scale, false, 160 + 90 * light)
      drawScaled(canvas, SIPPER, fireX + seatOut - 6 * scale, seat - 12 * scale - (1 - breathe), scale, true, 160 + 90 * light)

      // Stones, crossed logs and the fire itself.
      for (let stone = -4; stone <= 4; stone += 1) {
        disc(canvas, fireX + stone * fireSize * 0.29, ground + 4 + (4 - Math.abs(stone)) * 0.4, 1.8, 120 + 70 * light, STONE)
      }

      for (const lean of [-1, 1]) {
        for (let thick = 0; thick < 3; thick += 1) {
          canvas.line([fireX - lean * fireSize * 0.85, ground + thick], [fireX + lean * fireSize * 0.6, ground - fireSize * 0.32 + thick], 185, LOG)
        }
      }

      for (let side = -Math.round(fireSize); side <= fireSize; side += 1) {
        const near = 1 - (side / fireSize) ** 2
        const lick =
          0.62 +
          0.22 * Math.sin(side * 0.55 + time * 7.3) +
          0.18 * Math.sin(side * 1.1 - time * 11.7) +
          0.1 * Math.sin(time * 17 + side * 2.1)
        const tall = fireSize * 2.1 * near ** 1.3 * lick * roar

        for (let part = 0; part < 5; part += 1) {
          const from = (part / 5) ** 1.15
          const to = ((part + 1) / 5) ** 1.15
          const edge = Math.min(4, part + (Math.abs(side) > fireSize * 0.62 ? 2 : Math.abs(side) > fireSize * 0.34 ? 1 : 0))
          canvas.column(fireX + side, ground - tall * to, ground - tall * from, 255 - part * 14, HEAT[edge]!)
        }
      }

      for (const { x, y, age, life } of embers) {
        const left = 1 - age / life
        canvas.plot(x, y, 255 * left, left > 0.6 ? HEAT[1]! : left > 0.3 ? HEAT[2]! : HEAT[4]!)
      }

      // Somebody in the trees is watching.
      if (Math.sin(time * 0.37) > 0.55 && Math.sin(time * 2.3) > -0.93) {
        for (const eye of [0, 6]) {
          canvas.plot(width * 0.885 + eye, height * 0.52, 255, HEAT[1]!)
          canvas.plot(width * 0.885 + eye + 1, height * 0.52, 255, HEAT[1]!)
        }
      }
    },
    // A log falls in: sparks fly up, and stars fall.
    celebrate: () => {
      blaze = 1

      for (let one = 0; one < 9; one += 1) {
        meteors.push({ x: between(0.02, 0.85) * width, y: between(0, 0.32) * height, long: between(30, 70), age: -one * 0.28 })
      }
    },
  }
}
