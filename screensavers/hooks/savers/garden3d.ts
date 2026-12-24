import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createFaded, disc, drawScaled, mix } from '../shapes'
import { bulkOf, chanceOf, choose, grownOf } from '../world'
import type { Chosen } from '../world'
import {
  CAN, CLOUD, drawPlant, GARDENER, PETALS, PLANK, RAINBOW, SOIL, speciesOf, SUN, WATER,
} from './garden'
import type { Plant } from './garden'

// One plant in a plot. Lengths here are in meters.
type Crop = Plant & { side: number; far: number; meters: number }

type Plot = { side: 1 | -1; at: number; long: number; crops: Crop[] }

const EYE = 1.5
const PATH = 1.25
const ROWS = [2, 3.5, 5.2, 7.4]
const STEP = 1.55
const SEEN = 25
const NEAREST = 0.9
const RAINBOW_SECONDS = 7
const HILL: Color = [85, 150, 105]
const FAR_HILL: Color = [85, 120, 150]
const BARN: Color = [225, 85, 75]
const WHITE: Color = [245, 240, 230]
const HAIR: Color = [140, 95, 60]
// The gardener walks ahead of us, so it is the back of the head we see.
const FROM_BEHIND = GARDENER.map(picture => ({
  ...picture,
  dots: picture.dots.map(dot => (dot.y === 3 || dot.y === 4 ? { ...dot, color: HAIR } : dot)),
}))

export const createGarden3d: CreateSaver = (width, height, world) => {
  const lens = Math.min(width * 0.6, height * 1.15)
  let beds = new Map<string, Chosen[]>()
  let planned = -1
  let plots: Plot[] = []
  let gone = 0
  let time = between(0, 60)
  let energy = 0
  let stride = 0
  let rainbow = 0
  const perks = new Map<Crop, number>()
  // The gardener keeps some way ahead of us on the path.
  const gardener = { far: 13, x: 0, way: 1 }
  const wings = Array.from({ length: 12 }, () => ({
    x: between(-4, 4),
    y: between(0.7, 2.2),
    far: between(2, 14),
    beat: between(0, 6.28),
    color: PETALS[Math.floor(Math.random() * PETALS.length)]!,
  }))
  const clouds = Array.from({ length: 4 }, (_, at) => ({
    x: (at / 4) * width * 1.4 + between(0, 40),
    y: between(0.05, 0.24) * height,
    size: between(8, 15),
  }))

  // A plot is one folder; which one comes next is left to chance.
  const newPlot = (side: 1 | -1, at: number): Plot => {
    const names = [...beds.keys()]
    const files = beds.get(names[Math.floor(Math.random() * names.length)]!)!
    const steps = 6
    const crops = ROWS.flatMap((row, rowAt) =>
      Array.from({ length: steps }, (_, step): Crop => {
        const { file, key } = files[(rowAt * steps + step + Math.floor(rowAt * 1.7)) % files.length]!
        const species = speciesOf(file.name)
        const id = `${key}${rowAt}${step}`
        const bulk = bulkOf(file.size)
        const most = species === 'tree' ? 4.6 : species === 'mushroom' || species === 'pumpkin' ? 0.75 : 1.5

        return {
          key: id,
          species,
          color: PETALS[Math.floor(chanceOf(key, 9) * PETALS.length)]!,
          x: 0,
          base: 0,
          tall: 0,
          beat: chanceOf(id, 2) * 6.28,
          side: side * (row + (chanceOf(id, 4) - 0.5) * 0.4),
          far: at + 0.8 + step * STEP + (chanceOf(id, 5) - 0.5) * 0.4,
          meters: most * (0.3 + 0.7 * bulk ** 1.3) * (0.88 + 0.24 * chanceOf(id)),
        }
      }),
    )

    return { side, at, long: steps * STEP + 0.4, crops }
  }

  const fill = (): void => {
    for (const side of [1, -1] as const) {
      let end = Math.max(gone - 6, ...plots.filter(one => one.side === side).map(one => one.at + one.long))

      while (end < gone + SEEN) {
        const plot = newPlot(side, end + 1.9)
        plots.push(plot)
        end = plot.at + plot.long
      }
    }
  }

  return {
    step: (seconds, newEnergy) => {
      energy = newEnergy
      time += seconds
      rainbow = Math.max(0, rainbow - seconds)
      const speed = 0.85 + 1.75 * energy
      gone += speed * seconds
      stride += speed * seconds

      if (planned !== world.version) {
        planned = world.version
        beds = new Map()
        plots = []
        perks.clear()

        for (const one of choose(world.folders, 160)) {
          beds.set(one.folder, [...(beds.get(one.folder) ?? []), one])
        }
      }

      plots = plots.filter(plot => plot.at + plot.long > gone + NEAREST)
      fill()

      // At work the gardener is close by; at rest far ahead.
      gardener.far += ((energy > 0.12 ? 7.2 : 13) - gardener.far) * seconds * 0.7
      gardener.way = Math.sin(time * 0.75) > 0 ? 1 : -1
      gardener.x += (gardener.way * 0.45 - gardener.x) * seconds * 1.6

      for (const [crop, perk] of perks) {
        if (perk < 0.03 || crop.far < gone) {
          perks.delete(crop)
        } else {
          perks.set(crop, perk - seconds * 0.12)
        }
      }

      if (energy > 0.12) {
        for (const plot of plots) {
          for (const crop of plot.crops) {
            const isNear = Math.abs(crop.far - gone - gardener.far) < 1 && crop.side * gardener.way > 0

            if (isNear && Math.abs(crop.side) < 3) {
              perks.set(crop, Math.min(1, (perks.get(crop) ?? 0) + seconds * 1.2))
            }
          }
        }
      }

      for (const wing of wings) {
        wing.beat += seconds * 1.1
        wing.x += (Math.sin(wing.beat * 1.3) * 0.5 + Math.cos(wing.beat * 0.31) * 0.4) * seconds
        wing.y = Math.max(0.5, Math.min(2.6, wing.y + Math.cos(wing.beat * 1.7) * 0.5 * seconds))
        wing.far -= speed * seconds * 0.7

        if (wing.far < 2.4) {
          wing.far = between(9, 15)
          wing.x = between(-4, 4)
        }
      }

      for (const cloud of clouds) {
        cloud.x = (cloud.x + seconds * 2 + 50) % (width * 1.4 + 100) - 50
      }
    },
    draw: canvas => {
      const look = 0.13 * Math.sin(time * 0.19) + 0.05 * Math.sin(time * 0.47)
      const eyeX = 0.18 * Math.sin(time * 0.33)
      const middleX = width / 2 + look * lens
      // The view nods with each step.
      const horizon = height * 0.46 + Math.abs(Math.sin(stride * 2.2)) * height * 0.008
      const at = (x: number, y: number, z: number): readonly [number, number] => [
        middleX + ((x - eyeX) * lens) / z,
        horizon - ((y - EYE) * lens) / z,
      ]

      const sunX = width * 0.76 + look * lens * 0.9
      const sunY = height * 0.13
      const sun = Math.min(12, height * 0.065)
      disc(canvas, sunX, sunY, sun, 225, SUN)

      for (let ray = 0; ray < 12; ray += 1) {
        const angle = (ray / 12) * Math.PI * 2 + time * 0.08
        canvas.line(
          [sunX + Math.cos(angle) * (sun + 3), sunY + Math.sin(angle) * (sun + 3)],
          [sunX + Math.cos(angle) * (sun + 8), sunY + Math.sin(angle) * (sun + 8)],
          170,
          SUN,
        )
      }

      for (const { x, y, size } of clouds) {
        for (let puff = -2; puff <= 2; puff += 1) {
          for (let dot = 0; dot < 16; dot += 1) {
            const angle = (dot / 16) * Math.PI
            canvas.plot(
              x + look * lens * 0.8 + puff * size * 0.7 + Math.cos(angle) * size * 0.6,
              y - Math.sin(angle) * size * (0.85 - Math.abs(puff) * 0.22),
              105,
              CLOUD,
            )
          }
        }
      }

      if (rainbow > 0) {
        const glow = Math.min(1, rainbow, RAINBOW_SECONDS - rainbow)

        for (const [band, color] of RAINBOW.entries()) {
          const out = Math.min(width * 0.36, height * 0.8) - band * 3

          for (let dot = 0; dot < 220; dot += 1) {
            const angle = (dot / 220) * Math.PI
            canvas.plot(middleX + Math.cos(angle) * out * 1.2, horizon - Math.sin(angle) * out * 0.52, 190 * glow, color)
          }
        }
      }

      // Hills, with a farm among them: too far off to come any closer.
      for (let x = 0; x < width; x += 1) {
        const from = x - look * lens
        const back = horizon - height * (0.035 + 0.045 * Math.abs(Math.sin(from * 0.013 + 1)))
        const front = horizon - height * (0.008 + 0.028 * Math.abs(Math.sin(from * 0.021)))
        canvas.wipe(x, back, horizon + 1)
        canvas.plot(x, back, 105, FAR_HILL)
        canvas.plot(x, front, 145, HILL)
        canvas.plot(x, horizon + 1, 110, HILL)
      }

      const barnX = width * 0.3 + look * lens
      const barnY = horizon - height * 0.012
      const barn = Math.max(4, height * 0.045)

      for (let side = -Math.round(barn); side <= barn; side += 1) {
        const roof = barn * (1.5 - Math.abs(side / barn) * 0.6)
        canvas.wipe(barnX + side, barnY - roof, barnY)
        canvas.column(barnX + side, barnY - roof + 1, barnY, Math.abs(side) < barn * 0.3 ? 90 : 175, BARN)
        canvas.plot(barnX + side, barnY - roof, 220, WHITE)
      }

      const millX = barnX + barn * 3
      const millTop = barnY - barn * 2.6
      canvas.line([millX - 2, barnY], [millX, millTop], 190, WHITE)
      canvas.line([millX + 2, barnY], [millX, millTop], 190, WHITE)

      for (let blade = 0; blade < 4; blade += 1) {
        const angle = (blade / 4) * Math.PI * 2 + time * (0.5 + 1.1 * energy)
        canvas.line([millX, millTop], [millX + Math.cos(angle) * barn * 1.25, millTop + Math.sin(angle) * barn * 1.25], 215, WHITE)
      }

      // Pebbles on the path, and the boards around each plot.
      for (let stone = Math.ceil(gone * 2.2); stone < (gone + 14) * 2.2; stone += 1) {
        const z = stone / 2.2 - gone

        if (z > 0.8) {
          for (const salt of [1, 2, 3]) {
            const x = (((stone * 7919 * salt) % 97) / 97 - 0.5) * PATH * 1.9
            canvas.plot(...at(x, 0, z), 150 * (1 - z / 16), SOIL)
          }
        }
      }

      for (const plot of plots) {
        const near = Math.max(NEAREST, plot.at - gone)
        const far = plot.at + plot.long - gone
        const inner = plot.side * (PATH + 0.15)
        const outer = plot.side * 8.6
        const level = Math.max(40, 235 * (1 - near / SEEN))

        if (far <= near) {
          continue
        }

        for (const up of [0, 0.22]) {
          canvas.line(at(inner, up, near), at(inner, up, far), level, PLANK, level * 0.6)
        }

        if (plot.at - gone > NEAREST) {
          canvas.line(at(inner, 0.22, near), at(outer, 0.22, near), level * 0.85, PLANK)
          canvas.line(at(inner, 0, near), at(inner, 0.5, near), level, PLANK)
          canvas.line(at(inner, 0, near), at(outer, 0, near), level * 0.6, PLANK)
        }

        for (let furrow = 0; furrow < 40; furrow += 1) {
          const z = plot.at + ((furrow * 0.618) % 1) * plot.long - gone

          if (z > NEAREST) {
            canvas.plot(...at(plot.side * (1.7 + ((furrow * 37) % 40) * 0.23), 0.1, z), level * 0.6, SOIL)
          }
        }
      }

      type Thing = { far: number; draw: () => void }
      const faded = createFaded(canvas)
      const things: Thing[] = []

      for (const plot of plots) {
        for (const crop of plot.crops) {
          const far = crop.far - gone

          if (far < NEAREST || far > SEEN) {
            continue
          }

          const [x, base] = at(crop.side, 0.1, far)
          const tall = (crop.meters * lens) / far

          if (x < -tall * 0.7 || x > width + tall * 0.7) {
            continue
          }

          things.push({
            far,
            draw: () => {
              faded.fade = Math.max(0.16, 1 - far / (SEEN * 1.08)) ** 0.8
              crop.x = Math.round(x)
              crop.base = Math.round(base)
              crop.tall = tall

              if (tall < 11) {
                // Far away, a stalk and a spot of color.
                const grown = grownOf(world.growth, crop.key)
                faded.column(crop.x, base - tall * grown, base, 150, [85, 200, 95])

                if (grown > 0.5) {
                  faded.plot(crop.x, base - tall * grown, 230, crop.color)
                }
              } else {
                drawPlant(faded, crop, grownOf(world.growth, crop.key), time, perks.get(crop) ?? 0, 60)
              }

              if ((perks.get(crop) ?? 0) > 0.3) {
                canvas.plot(x + between(-0.3, 0.3) * tall, base - between(0, tall), 255, mix(WATER, WHITE, 0.5))
              }
            },
          })
        }
      }

      const [manX, manBase] = at(gardener.x, 0, gardener.far)
      const scale = (1.65 * lens) / gardener.far / 15
      things.push({
        far: gardener.far,
        draw: () => {
          const isPouring = energy > 0.12
          const isFlipped = gardener.way === -1
          const left = manX - 7 * scale
          const top = manBase - 15 * scale
          const level = 255 * Math.max(0.4, 1 - gardener.far / SEEN)

          for (let side = 1; side < 13 * scale; side += 1) {
            canvas.wipe(left + side, top, manBase)
          }

          drawScaled(canvas, FROM_BEHIND[Math.floor(stride * 2.2) % 2]!, left, top, scale, isFlipped, level)
          const canX = isFlipped ? manX - 15 * scale : manX + 5 * scale
          const canY = top + (isPouring ? 4 : 9) * scale
          drawScaled(canvas, CAN, canX, canY, scale, isFlipped, level)

          if (isPouring) {
            const spout = manX + gardener.way * 15 * scale

            for (let drop = 0; drop < 60; drop += 1) {
              const age = Math.random()
              canvas.plot(
                spout + (gardener.way * age * 6 + between(-3, 3) * age) * scale,
                canY + scale + age * age * (manBase - canY),
                between(150, 255),
                WATER,
              )
            }
          }
        },
      })

      // Far ones first, so that near ones stand before them.
      for (const thing of things.sort((one, two) => two.far - one.far)) {
        thing.draw()
      }

      const butterflies = Math.min(wings.length, 3 + Math.floor(world.growth * 5) + Math.floor(world.tools / 8))

      for (const { x, y, far, beat, color } of wings.slice(0, butterflies)) {
        const [dotX, dotY] = at(x, y, far)
        const size = Math.max(1.5, (0.13 * lens) / far)
        const flap = (Math.abs(Math.sin(beat * 7)) * 0.8 + 0.2) * size

        for (const side of [-1, 1]) {
          canvas.line([dotX, dotY], [dotX + side * flap, dotY - size * 0.8], 245, color)
          canvas.line([dotX, dotY], [dotX + side * flap, dotY - size * 0.3], 235, color)
          canvas.line([dotX, dotY + 1], [dotX + side * flap * 0.7, dotY + size * 0.6], 220, color)
        }
      }
    },
    celebrate: () => {
      rainbow = RAINBOW_SECONDS

      for (const plot of plots) {
        for (const crop of plot.crops) {
          perks.set(crop, 0.4 + Math.random() * 0.6)
        }
      }
    },
  }
}
