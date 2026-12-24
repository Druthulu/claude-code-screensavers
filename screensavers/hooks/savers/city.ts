import { createCanvas } from '../canvas'
import type { Canvas, Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, disc, drawSprite, mix, sprite } from '../shapes'
import { bulkOf, chanceOf, choose, grownOf } from '../world'
import { createFireworks } from './fireworks'

type Building = {
  key: string
  x: number
  wide: number
  tall: number
  isFront: boolean
  color: Color
  roof: number
}

const TONES: readonly Color[] = [
  [130, 165, 235],
  [190, 150, 235],
  [120, 205, 215],
  [235, 165, 145],
  [165, 180, 205],
  [215, 190, 140],
]
const LAMP: Color = [255, 220, 125]
const COOL_LAMP: Color = [190, 225, 255]
const STEEL: Color = [255, 190, 70]
const HOT: Color = [255, 245, 210]
const RED: Color = [255, 70, 70]
const ROAD: Color = [120, 125, 145]
const PLANE: Color = [185, 195, 220]
const MOON: Color = [240, 240, 220]
const LEAF: Color = [80, 165, 105]
const WINDOW_WIDE = 4
const WINDOW_TALL = 6
const PARTY_SECONDS = 7

const BUILDER = [
  sprite(['.yy.', 'yyyy', '.ss.', 'oooo', 'oooo', '.bb.', 'b..b'], {
    y: [255, 215, 60], s: [255, 205, 165], o: [255, 135, 50], b: [110, 140, 215],
  }),
  sprite(['.yy.', 'yyyy', '.ss.', 'oooo', 'oooo', '.bb.', '.bb.'], {
    y: [255, 215, 60], s: [255, 205, 165], o: [255, 135, 50], b: [110, 140, 215],
  }),
] as const

export const createCity: CreateSaver = (width, height, world) => {
  const street = height - 9
  const twinkle = createTwinkles(Math.round(width / 4), width, height * 0.6)
  const layer = createCanvas(width / 2, height / 4)
  const fireworks = createFireworks(width, height * 0.75, world)
  const cars = Array.from({ length: Math.max(3, Math.round(width / 26)) }, (_, at) => ({
    x: between(0, width),
    way: at % 2 === 0 ? 1 : -1,
    speed: between(14, 32),
  }))
  let buildings: Building[] = []
  // Windows light up in this order, over the whole city.
  let windows: { building: number; column: number; row: number; rank: number }[] = []
  let planned = -1
  let drawn = ''
  let time = between(0, 60)
  let party = 0
  let fresh = 0
  let seenTools = world.tools
  let energy = 0
  let plane = -0.4

  const plan = (): void => {
    planned = world.version
    const chosen = choose(world.folders, Math.max(4, Math.floor(width / 9)))
    const step = Math.min(30, (width * 0.96) / Math.max(1, chosen.length / 2 + 0.5))
    const left = (width - (step * chosen.length) / 2) / 2
    buildings = chosen.map(({ folder, file, key }, at): Building => {
      const chance = chanceOf(key)
      const isFront = at % 2 === 0
      const bulk = bulkOf(file.size)
      const tone = TONES[Math.floor(chanceOf(folder) * TONES.length)]!
      const wide = Math.max(6, Math.round((step * (isFront ? 0.78 : 0.95) * (0.75 + 0.35 * chance)) / 2) * 2)

      return {
        key,
        x: Math.round(left + at * (step / 2) + chance * 3),
        wide,
        // Skyscrapers for the big files, cottages for the small.
        tall: Math.round(height * (0.09 + (isFront ? 0.46 : 0.66) * bulk ** 2.1 * (0.8 + 0.3 * chance))),
        isFront,
        color: mix(tone, [255, 255, 255], chance * 0.25),
        roof: Math.floor(chanceOf(key, 5) * 5),
      }
    })

    windows = buildings.flatMap(({ key, wide, tall }, building) => {
      const columns = Math.floor((wide - 3) / WINDOW_WIDE)
      const rows = Math.floor((tall - 5) / WINDOW_TALL)

      return Array.from({ length: Math.max(0, columns * rows) }, (_, one) => ({
        building,
        column: one % columns,
        row: Math.floor(one / columns),
        rank: chanceOf(key, one + 11),
      }))
    })
    windows.sort((one, two) => one.rank - two.rank)
  }

  const builtOf = ({ key, tall }: Building): number =>
    Math.round(tall * grownOf(world.growth, key))

  // One more light for each tool Claude has run, on top of a few early risers.
  const litCount = (): number => Math.floor(windows.length * 0.22) + world.tools * 2

  const drawLayer = (): void => {
    layer.clear()

    for (const isFront of [false, true]) {
      for (const building of buildings) {
        if (building.isFront !== isFront) {
          continue
        }

        const { x, wide, tall, color, roof } = building
        const built = builtOf(building)

        if (built < 2) {
          // A staked-out plot.
          layer.plot(x, street - 1, 140, STEEL)
          layer.plot(x + wide, street - 1, 140, STEEL)
          continue
        }

        const top = street - built
        const dim = isFront ? 1 : 0.62

        for (let side = 0; side <= wide; side += 1) {
          layer.wipe(x + side, top, street)
        }

        layer.column(x, top, street, 200 * dim, color)
        layer.column(x + wide, top, street, 120 * dim, color)
        layer.line([x, top], [x + wide, top], 215 * dim, color)

        if (built < tall) {
          // Bare steel where the next floors will go.
          for (let post = 0; post <= wide; post += 4) {
            layer.column(x + post, top - 5, top, 190 * dim, STEEL)
          }

          layer.line([x, top - 4], [x + wide, top - 4], 150 * dim, STEEL)
        } else if (roof === 1) {
          layer.column(x + wide / 2, top - Math.min(14, tall * 0.2), top, 190 * dim, color)
        } else if (roof === 2) {
          for (let up = 0; up < wide / 2; up += 1) {
            layer.line([x + up, top - up * 0.8], [x + wide - up, top - up * 0.8], 170 * dim, color)
          }
        } else if (roof === 3) {
          for (let side = 3; side < Math.min(9, wide - 2); side += 1) {
            layer.column(x + side, top - 5, top - 1, 165 * dim, [205, 135, 95])
          }
        }

        const columns = Math.floor((wide - 3) / WINDOW_WIDE)

        for (let row = 0; row * WINDOW_TALL + 5 < built; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            layer.plot(x + 3 + column * WINDOW_WIDE, street - 5 - row * WINDOW_TALL, 62 * dim, color)
          }
        }

      }

      const lit = Math.min(windows.length, litCount())

      for (let one = 0; one < lit; one += 1) {
        const { building, column, row, rank } = windows[one]!
        const home = buildings[building]!

        if (home.isFront === isFront && row * WINDOW_TALL + 7 < builtOf(home)) {
          const x = home.x + 3 + column * WINDOW_WIDE
          const y = street - 5 - row * WINDOW_TALL
          const level = (rank * 997) % 1 < 0.5 ? 250 : 205
          const color = (rank * 613) % 1 < 0.8 ? LAMP : COOL_LAMP
          layer.column(x, y - 1, y + 1, home.isFront ? level : level * 0.66, color)
          layer.column(x + 1, y - 1, y + 1, home.isFront ? level : level * 0.66, color)
        }
      }
    }
  }

  const drawCrane = (canvas: Canvas, building: Building, at: number): void => {
    const top = street - builtOf(building)
    const x = building.x + building.wide * 0.3
    const mast = top - Math.max(16, height * 0.1)
    const isLeft = at % 2 === 1
    const way = isLeft ? -1 : 1
    const arm = Math.max(16, building.wide * 1.1)
    // Works while Claude does; at rest the hook hangs still.
    const swing = 0.62 + 0.3 * Math.sin(time * 0.8 * energy + at * 2)
    const hoist = 4 + (top - mast - 6) * (0.5 + 0.5 * Math.cos(time * 1.5 * energy + at))
    canvas.line([x, top], [x, mast], 225, STEEL)
    canvas.line([x + 2, top], [x + 2, mast], 225, STEEL)

    for (let y = top; y > mast; y -= 4) {
      canvas.line([x, y], [x + 2, y - 3], 170, STEEL)
    }

    canvas.line([x - way * 8, mast], [x + way * arm, mast], 235, STEEL)
    canvas.line([x, mast - 5], [x + way * arm, mast], 150, STEEL)
    canvas.line([x, mast - 5], [x - way * 8, mast], 150, STEEL)
    canvas.line([x + way * arm * swing, mast], [x + way * arm * swing, mast + hoist], 130, ROAD)
    canvas.line([x + way * arm * swing - 3, mast + hoist], [x + way * arm * swing + 3, mast + hoist], 235, [225, 150, 105])
    canvas.line([x + way * arm * swing - 3, mast + hoist + 1], [x + way * arm * swing + 3, mast + hoist + 1], 235, [225, 150, 105])
    canvas.plot(x + 1, mast - 6, 120 + 135 * Math.max(0, Math.sin(time * 2.6 + at)), RED)

    const walk = energy > 0.15 ? Math.sin(time * 0.9 + at * 1.7) : 0.2
    const step = energy > 0.15 ? Math.floor(time * 5) % 2 : 0
    const builderX = building.x + building.wide * (0.5 + 0.38 * walk)
    drawSprite(canvas, BUILDER[step]!, builderX, top - 7, walk < 0)

    // Welding.
    if (energy > 0.3 && Math.sin(time * 1.9 + at * 3) > 0) {
      const sparkX = building.x + building.wide * (at % 2 === 0 ? 0.92 : 0.1)

      for (let spark = 0; spark < 11; spark += 1) {
        const out = Math.random() * 9
        canvas.plot(sparkX + between(-1, 1) * out, top - 5 + between(-0.5, 1.1) * out, 255 - out * 14, HOT)
      }
    }
  }

  return {
    step: (seconds, newEnergy) => {
      energy = newEnergy
      time += seconds
      fresh = Math.max(0, fresh - seconds)
      plane += seconds * 0.035 * (1 + energy)

      if (plane > 1.3) {
        plane = -0.5
      }

      if (world.tools !== seenTools) {
        seenTools = world.tools
        fresh = 1.6
      }

      for (const car of cars) {
        car.x += car.speed * car.way * seconds * (1 + 1.4 * energy)
        car.x = car.x > width + 8 ? -8 : car.x < -8 ? width + 8 : car.x
      }

      if (party > 0) {
        party -= seconds
        fireworks.step(seconds, 0)
      }

      if (planned !== world.version) {
        plan()
        drawn = ''
      }

      const look = `${Math.floor(world.growth * 500)} ${world.tools}`

      if (look !== drawn) {
        drawn = look
        drawLayer()
      }
    },
    draw: canvas => {
      twinkle(canvas, time)
      disc(canvas, width * 0.12, height * 0.16, Math.min(12, height * 0.075), 190, MOON)

      const planeX = plane * width
      const planeY = height * (0.15 - plane * 0.05)
      canvas.line([planeX, planeY], [planeX + 7, planeY], 170, PLANE)
      canvas.plot(planeX + 2, planeY - 1, 150, PLANE)
      canvas.plot(planeX - 1, planeY - 1, Math.sin(time * 6) > 0.4 ? 255 : 60, RED)

      if (party > 0) {
        fireworks.draw(canvas)
      }

      canvas.paste(layer)

      // The windows just lit flash brighter for a moment.
      if (fresh > 0) {
        for (const { building, column, row } of windows.slice(Math.max(0, litCount() - 2), litCount())) {
          const home = buildings[building]!
          disc(canvas, home.x + 3.5 + column * WINDOW_WIDE, street - 5 - row * WINDOW_TALL, 1 + fresh * 3, 255, HOT)
        }
      }

      const sites = buildings
        .filter(building => {
          const grown = grownOf(world.growth, building.key)

          return grown > 0.02 && grown < 1
        })
        .sort((one, two) => Number(two.isFront) - Number(one.isFront) || two.tall - one.tall)

      for (const [at, building] of sites.slice(0, Math.max(1, Math.round(width / 90))).entries()) {
        drawCrane(canvas, building, at)
      }

      // The street, with trees where there is no building yet.
      canvas.line([0, street + 1], [width, street + 1], 130, ROAD)
      canvas.line([0, height - 1], [width, height - 1], 90, ROAD)
      const first = buildings[0]?.x ?? width
      const last = (buildings.at(-1)?.x ?? 0) + (buildings.at(-1)?.wide ?? 0)

      for (let x = 7; x < width; x += 17) {
        if (x < first - 6 || x > last + 8) {
          canvas.column(x, street - 5, street, 130, [165, 125, 90])
          disc(canvas, x, street - 8 - (x % 3), 3.6, 125 + (x % 5) * 12, LEAF)
        }
      }

      for (const { x, way } of cars) {
        const y = way === 1 ? height - 3 : street + 3
        canvas.line([x, y], [x + 5, y], 140, ROAD)
        canvas.plot(way === 1 ? x + 6 : x - 1, y, 255, HOT)
        canvas.plot(way === 1 ? x - 1 : x + 6, y, 230, RED)
      }
    },
    // The city celebrates.
    celebrate: () => {
      party = PARTY_SECONDS
      fireworks.celebrate?.()
    },
  }
}
