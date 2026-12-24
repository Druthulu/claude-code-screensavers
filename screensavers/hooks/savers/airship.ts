import { inkOf } from '../canvas'
import type { Canvas, Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, disc, drawSprite, mix, sprite } from '../shapes'

const MIST: Color = [175, 190, 235]
const DEEP_MIST: Color = [120, 125, 195]
const MOONS: readonly (readonly [number, number, number, Color])[] = [
  [0.8, 0.17, 0.075, [255, 150, 130]],
  [0.865, 0.1, 0.045, [140, 185, 255]],
]
const HILL: Color = [90, 95, 150]
// Dot patterns from a thin veil to thick fog.
const VEILS = [0x00, 0x00, 0x01, 0x20, 0x21, 0x4a, 0x99, 0xad, 0xb7]

// A wooden ship of my own drawing: sails, a lit cabin and a fat hull.
const SHIP = sprite(
  [
    '......................m...............................',
    '......................mrrr............................',
    '............m.........mrrrrr..........................',
    '............mr.......smss.............................',
    '...........smss.....ssmssss...........m...............',
    '..........ssmssss..sssmssssss.........mrr.............',
    '.........sssmsssss.sssmsssssss.......smss.............',
    '........ssssmssssssssssmsssssss......ssmsss...........',
    '........ssssmssssssssssmssssssss....sssmssss..........',
    '.........sssmsssss.sssmsssssss.....ssssmssss..........',
    '..........ssmssss...ssmsssss........sssmsss...........',
    '............m.........m................m..............',
    '............m.........m.......cccccc...m...........gg.',
    'w..........tm.........m......cyycyycc..m.........ggg..',
    'ww.gggggggggggggggggggggggggggcyycyycgggggggggggggg...',
    '.wwhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh.....',
    'wwwhhyhhhyhhhyhhhyhhhyhhhyhhhyhhhyhhhyhhhhhhhhhh......',
    '.wwhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh.......',
    'ww..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.........',
    'w....kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk............',
    '.......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...............',
    '...........kkkkkkkkkkkkkkkkkkkkkkkk...................',
  ],
  {
    m: [165, 125, 90],
    r: [255, 85, 85],
    s: [245, 235, 215],
    c: [205, 150, 95],
    y: [255, 225, 110],
    g: [255, 200, 95],
    h: [200, 125, 75],
    k: [140, 85, 65],
    w: [170, 220, 255],
    t: [165, 125, 90],
  },
)
const SMALL_SHIP = sprite(
  [
    '......m........',
    '.....smss......',
    '....ssmsss.....',
    '....ssmssss....',
    '.....smss......',
    'w.....m......g.',
    'wggggggggggggg.',
    'whhyhhyhhyhhh..',
    'w.hhhhhhhhhh...',
    '...kkkkkkk.....',
  ],
  { m: [165, 125, 90], s: [235, 225, 210], g: [255, 200, 95], h: [195, 125, 75], y: [255, 225, 110], k: [140, 85, 65], w: [170, 220, 255] },
)

export const createAirship: CreateSaver = (width, height) => {
  const twinkle = createTwinkles(Math.round(width / 3.4), width, height * 0.62)
  const columns = width / 2
  const rows = height / 4
  let time = between(0, 60)
  let blown = 0
  let speed = 1
  const ship = { x: width * 0.12, y: height * 0.36 }
  let fleet: { x: number; y: number; speed: number }[] = []
  const veilInks = Array.from({ length: VEILS.length }, (_, step) =>
    inkOf(80 + step * 19, mix(DEEP_MIST, MIST, step / VEILS.length)),
  )

  const drawPropeller = (canvas: Canvas, x: number, y: number, long: number): void => {
    const swing = Math.cos(time * 17) * long
    canvas.line([x, y - swing], [x, y + swing], 235, [220, 235, 255])
  }

  return {
    step: (seconds, energy) => {
      speed = 1 + 2.6 * energy
      time += seconds
      blown += seconds * speed
      ship.x += seconds * speed * width * 0.026

      if (ship.x > width + 10) {
        ship.x = -SHIP.width - 10
        ship.y = between(0.2, 0.45) * height
      }

      for (const one of fleet) {
        one.x += one.speed * seconds
      }

      fleet = fleet.filter(({ x }) => x < width + 30)
    },
    draw: canvas => {
      twinkle(canvas, time)

      // Two moons, one red and one blue.
      for (const [x, y, size, color] of MOONS) {
        const radius = size * height
        disc(canvas, x * width, y * height, radius, 185, color)

        for (const [dx, dy, crater] of [[-0.3, -0.2, 0.22], [0.3, 0.25, 0.16], [0.1, -0.5, 0.12]] as const) {
          disc(canvas, x * width + dx * radius, y * height + dy * radius, crater * radius, 200, mix(color, [255, 255, 255], 0.35))
        }
      }

      for (let x = 0; x < width; x += 1) {
        const at = x + blown * 1.6
        const top = height * (0.71 - 0.1 * Math.abs(Math.sin(at * 0.017)) - 0.07 * Math.abs(Math.sin(at * 0.041 + 1)))
        canvas.wipe(x, top, height)
        canvas.column(x, top, top + 1, 150, HILL)

        if (x % 4 === 0) {
          canvas.plot(x, top + 5 + (x % 7), 75, HILL)
        }
      }

      for (const [at, one] of fleet.entries()) {
        const y = one.y + Math.sin(time * 1.3 + at) * 3
        drawSprite(canvas, SMALL_SHIP, one.x, y, false, 210)
        drawPropeller(canvas, one.x - 1, y + 7, 3)
      }

      const shipY = ship.y + Math.sin(time * 0.8) * height * 0.018

      for (let side = 2; side < SHIP.width - 4; side += 1) {
        canvas.wipe(Math.round(ship.x) + side, shipY + 13, shipY + 20)
      }

      drawSprite(canvas, SHIP, ship.x, shipY)
      drawPropeller(canvas, ship.x - 2, shipY + 17, 6)

      // Four sheets of mist slide past each other, each at its own pace.
      const { masks, inks, light } = canvas.raw
      const first = Math.floor(rows * 0.58)

      for (let column = 0; column < columns; column += 1) {
        const one = Math.sin(column * 0.045 + blown * 0.24) * 0.055
        const two = Math.sin(column * 0.093 - blown * 0.17 + 2) * 0.035
        const three = Math.sin(column * 0.021 + blown * 0.11 + 4) * 0.07
        const top = 0.72 + one + two + three

        for (let row = first; row < rows; row += 1) {
          const deep = (row / rows - top) * 33 + 1.5 * Math.sin(column * 0.13 - row * 0.3 + blown * 0.5) * Math.cos(column * 0.057 + row * 0.9 - blown * 0.3)

          if (deep >= 2) {
            const step = Math.min(VEILS.length - 1, deep | 0)
            const cell = row * columns + column
            const isThick = step > 4
            masks[cell] = isThick ? VEILS[step]! : masks[cell]! | VEILS[step]!

            if (isThick || light[cell]! < 60) {
              inks[cell] = veilInks[step]!
              light[cell] = 60
            }
          }
        }
      }
    },
    // A fleet of small ships overtakes.
    celebrate: () => {
      fleet.push(
        ...Array.from({ length: 5 }, (_, at) => ({
          x: -30 - at * between(20, 34),
          y: between(0.12, 0.55) * height,
          speed: between(0.13, 0.18) * width,
        })),
      )
    },
  }
}
