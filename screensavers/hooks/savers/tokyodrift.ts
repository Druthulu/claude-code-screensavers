import { createCanvas } from '../canvas'
import type { Canvas, Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { mix, spread } from '../shapes'
import { createFireworks } from './fireworks'
import { createRoad, createRun, LANE, ROAD, SEEN } from './touge'

// A point in the world, and one on the screen with how far off it is.
type Point = readonly [x: number, y: number, z: number]
type Dot = readonly [x: number, y: number, far: number]

type Puff = { x: number; y: number; z: number; vx: number; vz: number; age: number; life: number; size: number }

const EYE = 2.75
const BEHIND = 8.6
const NEAREST = 0.8
const LAMP_GAP = 32
const NITRO_SECONDS = 3.5
// From a car's middle to past its bumper, however it slides.
const CAR_REACH = 2.6
const WALL = -5.2
const RAIL = 4.9

const WHITE: Color = [240, 243, 250]
const LINE_PAINT: Color = [255, 190, 80]
const LAMP: Color = [255, 195, 105]
const HEAD: Color = [255, 246, 215]
const TAIL: Color = [255, 45, 55]
const CONCRETE: Color = [130, 135, 150]
const STEEL: Color = [185, 195, 210]
const CEDAR: Color = [70, 130, 100]
const HILL: Color = [70, 100, 95]
const BLOSSOM: Color = [255, 165, 205]
const BARK: Color = [140, 100, 80]
const SMOKE: Color = [205, 215, 235]
const NEON: Color = [190, 90, 255]
// Fresh smoke catches the neon.
const NEAR_SMOKE: Color = mix(SMOKE, NEON, 0.25)
const TORII: Color = [255, 80, 60]
const FUJI: Color = [115, 125, 175]
const MOON: Color = [250, 240, 205]
const TOWER: Color = [255, 125, 50]
const SKYTREE: Color = [140, 160, 255]
const CITY: readonly [Color, ...Color[]] = [
  [255, 215, 130],
  [255, 235, 190],
  [190, 220, 255],
  [255, 170, 110],
  [255, 120, 170],
  [120, 230, 255],
]
const PAINT: Color = [245, 245, 250]
const GLASS: Color = [90, 125, 175]

// A small coupe of my own drawing: its outline from the side, front to back.
const HALF = 0.85
const TOP_HALF = 0.62
const FACES: readonly { points: readonly Point[]; color: Color; isGlass?: true }[] = [
  { points: [[-HALF, 0.68, 2.1], [HALF, 0.68, 2.1], [HALF, 0.86, 0.8], [-HALF, 0.86, 0.8]], color: PAINT },
  { points: [[-0.8, 0.86, 0.8], [0.8, 0.86, 0.8], [TOP_HALF, 1.27, 0.1], [-TOP_HALF, 1.27, 0.1]], color: GLASS, isGlass: true },
  { points: [[-TOP_HALF, 1.27, 0.1], [TOP_HALF, 1.27, 0.1], [TOP_HALF, 1.27, -0.9], [-TOP_HALF, 1.27, -0.9]], color: PAINT },
  { points: [[-TOP_HALF, 1.27, -0.9], [TOP_HALF, 1.27, -0.9], [0.8, 0.9, -1.7], [-0.8, 0.9, -1.7]], color: GLASS, isGlass: true },
  { points: [[-HALF, 0.9, -1.7], [HALF, 0.9, -1.7], [HALF, 0.86, -2.1], [-HALF, 0.86, -2.1]], color: PAINT },
  { points: [[-HALF, 0.86, -2.1], [HALF, 0.86, -2.1], [HALF, 0.28, -2.1], [-HALF, 0.28, -2.1]], color: PAINT },
  { points: [[-HALF, 0.68, 2.1], [HALF, 0.68, 2.1], [HALF, 0.25, 2.1], [-HALF, 0.25, 2.1]], color: PAINT },
  ...[-1, 1].flatMap(side => [
    {
      points: ([[0.28, -2.1], [0.86, -2.1], [0.9, -1.7], [0.86, 0.8], [0.68, 2.1], [0.25, 2.1]] as const).map(
        ([y, z]): Point => [side * HALF, y, z],
      ),
      color: PAINT,
    },
    {
      points: [[side * 0.8, 0.9, -1.7], [side * TOP_HALF, 1.27, -0.9], [side * TOP_HALF, 1.27, 0.1], [side * 0.8, 0.86, 0.8]] as Point[],
      color: GLASS,
      isGlass: true as const,
    },
  ]),
]

// The body first and the cabin over it. The order is fixed: sorted by distance,
// two sides about as far off would trade places from frame to frame.
const ORDER = [6, 0, 7, 9, 4, 5, 1, 8, 10, 2, 3]
const SIDES = ORDER.map(at => FACES[at]!).map(({ points, color, isGlass }) => {
  const [a, b, c] = [points[0]!, points[1]!, points[2]!]
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  const long = Math.hypot(...normal)
  const middle = [0, 1, 2].map(axis => points.reduce((sum, point) => sum + point[axis]!, 0) / points.length)
  // Turned to look away from the middle of the car.
  const isInward = middle[0]! * normal[0]! + (middle[1]! - 0.7) * normal[1]! + middle[2]! * normal[2]! < 0
  const way = isInward ? -1 / long : 1 / long

  return {
    points,
    color,
    isGlass: isGlass === true,
    middle: middle as unknown as Point,
    normal: normal.map(part => part * way) as unknown as Point,
  }
})
// Where the dots of a puff of smoke lie.
const SPOTS = Array.from({ length: 24 }, (_, dot) => [Math.cos(dot * 2.4), Math.sin(dot * 2.4) * 0.7, Math.sqrt(dot + 0.5)] as const)

// The same thing by the same stretch of road, each time we look.
const chanceAt = (place: number, salt: number): number => {
  const rough = Math.sin(place * 12.9898 + salt * 78.233) * 43758.5453

  return rough - Math.floor(rough)
}

export const createTokyodrift: CreateSaver = (width, height, world) => {
  const lens = Math.min(width * 0.6, height * 1.2)
  const horizon = Math.round(height * 0.37)
  const road = createRoad()
  const { run, step } = createRun(road)
  const fireworks = createFireworks(width, horizon * 1.1, world)
  let time = between(0, 60)
  let energy = 0
  let nitro = 0
  let puffs: Puff[] = []
  let trail: (readonly [Point, Point])[] = []
  let lagging = -LANE
  // The camera of this frame.
  let eye: Point = [0, 0, 0]
  let sin = 0
  let cos = 1
  let facing = 0
  // All is drawn from the nearest on, and of each thing only what stands above
  // what is there already: how high that reaches, in each column of dots.
  const limits = new Float32Array(width)
  const roof = new Float32Array(width)
  // Where our own car is on the screen, from its top to its sills.
  const carTop = new Float32Array(width)
  const carFoot = new Float32Array(width)
  const sky = createCanvas(width / 2, height / 4)

  // ---- Tokyo, far away: placed by angle, 0 where the road looks on average
  const skyline = Array.from({ length: 120 }, (_, at) => {
    const angle = -1.55 + (3.1 * at) / 120 + between(-0.01, 0.01)
    const downtown = Math.max(
      Math.exp(-(((angle + 0.38) / 0.13) ** 2)),
      0.8 * Math.exp(-(((angle - 0.12) / 0.17) ** 2)),
      0.65 * Math.exp(-(((angle - 0.7) / 0.12) ** 2)),
    )
    const wide = Math.max(3, Math.round(between(0.012, 0.035) * lens))
    const tall = Math.max(3, height * (0.02 + between(0.35, 1) * 0.17 * (0.16 + downtown)))
    const lights = Array.from({ length: Math.round((wide * tall) / 11) }, () => ({
      x: Math.floor(Math.random() * wide),
      y: Math.random() * tall,
      level: between(90, 245),
      color: CITY[Math.floor(Math.random() ** 1.7 * CITY.length)]!,
    }))

    return { angle, wide, tall, lights, isBeacon: downtown > 0.5 && Math.random() < 0.4 }
  })
  // The lights of the plain, thick near the horizon and thin close by.
  const plain = Array.from({ length: Math.round(width * 2.1) }, () => ({
    angle: between(-1.7, 1.7),
    down: Math.random() ** 2.2 * height * 0.34,
    level: between(60, 210),
    color: CITY[Math.floor(Math.random() ** 1.7 * CITY.length)]!,
    beat: between(0, 6.28),
  }))
  const stars = Array.from({ length: Math.round(width * 0.5) }, () => ({
    angle: between(-2.4, 2.4),
    y: between(0, horizon * 0.8),
    level: between(45, 130),
  }))

  const skyX = (angle: number): number => width / 2 + (angle - facing) * lens

  // A dot, a run of dots or a round light, where nothing nearer hides it.
  const plot = (canvas: Canvas, x: number, y: number, level: number, color: Color): void => {
    if (x >= 0 && x < width && y <= limits[x | 0]!) {
      canvas.plot(x, y, level, color)
    }
  }
  const column = (canvas: Canvas, x: number, top: number, bottom: number, level: number, color: Color): void => {
    if (x >= 0 && x < width) {
      canvas.column(x, top, Math.min(bottom, limits[x | 0]!), level, color)
    }
  }
  const round = (canvas: Canvas, x: number, y: number, radius: number, level: number, color: Color): void => {
    for (let side = -Math.floor(radius); side <= radius; side += 1) {
      const tall = Math.sqrt(radius * radius - side * side)
      column(canvas, x + side, y - tall, y + tall, level, color)
    }
  }

  const drawCity = (canvas: Canvas): void => {
    for (const { angle, y, level } of stars) {
      plot(canvas, skyX(angle), y, level, WHITE)
    }

    round(canvas, skyX(0.95), height * 0.1, Math.min(10, height * 0.055), 205, MOON)

    // Fuji, off to the left, with snow on it.
    const fujiX = skyX(-1.12)
    const fuji = height * 0.2

    for (let side = -Math.round(fuji * 2.1); side <= fuji * 2.1; side += 1) {
      const tall = fuji * (1 - Math.abs(side) / (fuji * 2.1)) ** 1.5 * 1.02
      const top = horizon - Math.min(tall, fuji * 0.9)
      column(canvas, fujiX + side, top, top, 120, FUJI)

      if (tall > fuji * 0.52) {
        column(canvas, fujiX + side, top, top + (tall - fuji * 0.5) * (0.5 + 0.4 * Math.abs(Math.sin(side * 0.7))), 165, WHITE)
      }
    }

    for (const { angle, wide, tall, lights, isBeacon } of skyline) {
      const x = Math.round(skyX(angle))

      if (x < -wide || x > width) {
        continue
      }

      column(canvas, x, horizon - tall, horizon, 62, FUJI)
      column(canvas, x + wide, horizon - tall, horizon, 62, FUJI)
      canvas.lineAbove([x, horizon - tall], [x + wide, horizon - tall], 75, FUJI, limits)

      for (const light of lights) {
        plot(canvas, x + light.x, horizon - light.y, light.level, light.color)
      }

      if (isBeacon) {
        plot(canvas, x + wide / 2, horizon - tall - 1, 90 + 165 * Math.max(0, Math.sin(time * 2 + angle * 9)), TAIL)
      }
    }

    // Tokyo Tower: four legs that lean together, lit orange.
    const towerX = skyX(0.02)
    const tower = height * 0.22

    for (const side of [-1, 1]) {
      const legs = [[0.2, 0], [0.1, 0.28], [0.045, 0.6], [0.012, 0.84], [0, 1]] as const

      for (let at = 0; at + 1 < legs.length; at += 1) {
        const [[out, up], [nextOut, nextUp]] = [legs[at]!, legs[at + 1]!]
        canvas.lineAbove(
          [towerX + side * out * tower, horizon - up * tower],
          [towerX + side * nextOut * tower, horizon - nextUp * tower],
          250,
          at === 3 ? WHITE : TOWER,
          limits,
        )
      }
    }

    for (const [out, up] of [[0.15, 0.13], [0.1, 0.28], [0.07, 0.44], [0.055, 0.6]] as const) {
      canvas.lineAbove(
        [towerX - out * tower, horizon - up * tower],
        [towerX + out * tower, horizon - up * tower],
        235,
        up > 0.4 ? WHITE : TOWER,
        limits,
      )
    }

    // The Skytree: slim, very tall, with two decks.
    const treeX = skyX(0.52)
    const tree = height * 0.31

    for (let side = -2; side <= 2; side += 1) {
      const tall = side === 0 ? tree : Math.abs(side) === 1 ? tree * 0.8 : tree * 0.4
      column(canvas, treeX + side, horizon - tall, horizon, 150 + 60 * Math.sin(time * 0.8 + side), SKYTREE)
    }

    for (const up of [0.62, 0.8]) {
      canvas.lineAbove([treeX - 4, horizon - tree * up], [treeX + 4, horizon - tree * up], 255, WHITE, limits)
      canvas.lineAbove([treeX - 3, horizon - tree * up + 1], [treeX + 3, horizon - tree * up + 1], 230, SKYTREE, limits)
    }

    // The bay bridge, hung with lights.
    const bridgeX = skyX(0.26)
    const span = lens * 0.085

    for (const side of [-1, 1]) {
      column(canvas, bridgeX + side * span, horizon - height * 0.062, horizon + 4, 235, WHITE)
    }

    for (let dot = -26; dot <= 26; dot += 1) {
      const part = dot / 13
      const sag = Math.abs(part) <= 1 ? part * part : (2 - Math.abs(part)) ** 2
      plot(canvas, bridgeX + part * span, horizon + 3 - height * 0.062 * sag, 215, CITY[2]!)
      plot(canvas, bridgeX + part * span, horizon + 3, 170, CITY[0])
    }

    for (const { angle, down, level, color, beat } of plain) {
      const x = skyX(angle)

      if (x >= 0 && x < width && horizon + 1 + down <= limits[x | 0]!) {
        canvas.plot(x, horizon + 1 + down, level * (0.8 + 0.2 * Math.sin(time * 1.4 + beat)), color)
      }
    }

    // Two expressways cross the plain: white lights one way, red the other.
    for (const [slant, low, flow] of [[0.05, 0.035, 0.011], [-0.075, 0.085, 0.016]] as const) {
      for (let car = 0; car < 70; car += 1) {
        for (const way of [-1, 1]) {
          const angle = ((((car / 70 + way * time * flow * 0.6) % 1) + 1) % 1) * 3 - 1.5
          plot(canvas, skyX(angle), horizon + height * (low + slant * angle * 0.6) + way, 225, way === 1 ? HEAD : TAIL)
        }
      }
    }

    if (party > 0) {
      // Fireworks know nothing of the mountain, so they get a sky of their own.
      sky.clear()
      fireworks.draw(sky)

      for (let cell = 0; cell < sky.raw.masks.length; cell += 1) {
        if (sky.raw.masks[cell] !== 0) {
          const x = (cell % sky.columns) * 2
          const y = Math.floor(cell / sky.columns) * 4

          if (y + 3 < limits[x]! && y < horizon) {
            canvas.raw.masks[cell] = canvas.raw.masks[cell]! | sky.raw.masks[cell]!

            if (sky.raw.light[cell]! > canvas.raw.light[cell]!) {
              canvas.raw.light[cell] = sky.raw.light[cell]!
              canvas.raw.inks[cell] = sky.raw.inks[cell]!
            }
          }
        }
      }
    }
  }

  // ---- the road
  const project = (point: Point): Dot => {
    const dx = point[0] - eye[0]
    const dz = point[2] - eye[2]
    const far = dx * sin + dz * cos
    const scale = lens / (far < NEAREST ? NEAREST : far)

    return [width / 2 + (dx * cos - dz * sin) * scale, horizon - (point[1] - eye[1]) * scale, far]
  }
  const spot = (at: number, across: number, up: number): Dot => {
    const [x, y, z] = road.placeAt(at, across)

    return project([x, y + up, z])
  }

  const join = (canvas: Canvas, from: Dot, to: Dot, level: number, color: Color): void => {
    if (from[2] > NEAREST && to[2] > NEAREST) {
      canvas.lineAbove(from, to, level, color, limits)
    }
  }

  // Marks an edge of something solid: what comes later stays above it.
  const raise = (from: Dot, to: Dot): void => {
    const isForward = from[0] <= to[0]
    const ax = isForward ? from[0] : to[0]
    const bx = isForward ? to[0] : from[0]

    if (from[2] <= NEAREST || to[2] <= NEAREST || bx < 0 || ax >= width) {
      return
    }

    const ay = isForward ? from[1] : to[1]
    const by = isForward ? to[1] : from[1]
    const last = Math.min(width - 1, Math.ceil(bx))
    const slant = bx - ax < 0.5 ? 0 : (by - ay) / (bx - ax)
    let at = Math.max(0, Math.floor(ax))
    let y = ay + slant * Math.max(0, at - ax)

    for (; at <= last; at += 1) {
      if (y < limits[at]!) {
        limits[at] = y
      }

      y += slant
    }
  }

  // A thin dark line, drawn by taking dots away.
  const seam = (canvas: Canvas, from: Dot, to: Dot): void => {
    if (from[2] <= NEAREST || to[2] <= NEAREST) {
      return
    }

    const steps = Math.min(400, Math.max(1, Math.ceil(Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])))))

    for (let step = 0; step <= steps; step += 1) {
      const x = from[0] + ((to[0] - from[0]) * step) / steps
      const y = from[1] + ((to[1] - from[1]) * step) / steps

      if (x >= 0 && x < width && y <= limits[x | 0]!) {
        canvas.erase(x, y)
      }
    }
  }

  // Smoke and light trails come out from under our car, not over its paint.
  const plotBeside = (canvas: Canvas, x: number, y: number, level: number, color: Color): void => {
    const at = x | 0

    if (!(y >= carTop[at]! && y <= carFoot[at]!)) {
      canvas.plot(x, y, level, color)
    }
  }

  const drawTrail = (canvas: Canvas, from: Dot, to: Dot, level: number): void => {
    if (from[2] <= NEAREST || to[2] <= NEAREST) {
      return
    }

    const steps = Math.min(300, Math.max(1, Math.ceil(Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])))))

    for (let step = 0; step <= steps; step += 1) {
      plotBeside(canvas, from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps, level, TAIL)
    }
  }

  let isMarking = false
  const tops = new Float32Array(width)
  const bottoms = new Float32Array(width)

  // Fills a shape with straight sides, over what is behind it.
  const fill = (canvas: Canvas, points: readonly Dot[], level: number, color: Color): void => {
    let left = Infinity
    let right = -Infinity

    for (let one = 0; one < points.length; one += 1) {
      const point = points[one]!

      if (point[2] <= NEAREST) {
        return
      }

      left = Math.min(left, point[0])
      right = Math.max(right, point[0])
    }

    const first = Math.max(0, Math.ceil(left))
    const last = Math.min(width - 1, Math.floor(right))

    if (first > last) {
      return
    }

    tops.fill(Infinity, first, last + 1)
    bottoms.fill(-Infinity, first, last + 1)

    // Walks each side once, and keeps its highest and lowest dots.
    for (let one = 0; one < points.length; one += 1) {
      const from = points[one]!
      const to = points[one + 1 === points.length ? 0 : one + 1]!
      const isForward = from[0] <= to[0]
      const ax = isForward ? from[0] : to[0]
      const ay = isForward ? from[1] : to[1]
      const bx = isForward ? to[0] : from[0]
      const slant = bx === ax ? 0 : ((isForward ? to[1] : from[1]) - ay) / (bx - ax)
      const end = Math.min(last, Math.floor(bx))
      let at = Math.max(first, Math.ceil(ax))
      let y = ay + slant * (at - ax)

      for (; at <= end; at += 1) {
        if (y < tops[at]!) {
          tops[at] = y
        }

        if (y > bottoms[at]!) {
          bottoms[at] = y
        }

        y += slant
      }
    }

    for (let at = first; at <= last; at += 1) {
      const top = tops[at]!
      const bottom = Math.min(bottoms[at]!, limits[at]!)

      if (bottom >= top) {
        canvas.wipe(at, top, bottom)

        if (level > 0) {
          canvas.column(at, top, bottom, level, color)
        }
      }

      if (top < roof[at]!) {
        roof[at] = top
      }

      if (isMarking) {
        carTop[at] = Math.min(carTop[at]!, top)
        carFoot[at] = Math.max(carFoot[at]!, bottom)
      }
    }
  }

  // Street lamps and our own headlights: how well lit a stretch of road is.
  const litAt = (at: number): number => {
    const lamp = at - Math.round(at / LAMP_GAP) * LAMP_GAP
    const ahead = at - run.at
    const beam = ahead > 1 && ahead < 60 ? 0.75 * (1 - ahead / 60) : 0

    return Math.min(1, 0.3 + 0.7 * Math.exp(-(lamp * lamp) / 60) + beam)
  }

  const drawCedar = (canvas: Canvas, [x, y, far]: Dot, meters: number, light: number): void => {
    const tall = (meters * lens) / far
    const half = Math.min(tall * 0.2, width)

    if (far < 3 || tall < 3 || x < -half || x > width + half) {
      return
    }

    const middle = Math.round(x)
    const last = Math.min(half, width - 1 - middle)

    for (let side = Math.max(-Math.floor(half), -middle); side <= last; side += 1) {
      const part = Math.abs(side) / half
      const jag = ((Math.abs(side) * 7) % 5) / 5
      const top = y - tall * (1 - part * 0.92) + jag * tall * 0.05
      const at = middle + side

      if (top >= limits[at]!) {
        continue
      }

      // Its foot is lost in the dark, or behind the wall.
      if ((side & 1) === 0 || part > 0.9) {
        const bottom = Math.min(limits[at]!, y + tall * 0.3)
        const knee = Math.min(bottom, y - tall * 0.3)
        canvas.column(at, top, knee, (62 + 95 * light) * (1 - part * 0.3), CEDAR)
        canvas.column(at, knee, bottom, (34 + 50 * light) * (1 - part * 0.3), CEDAR)
      }

      limits[at] = top
    }
  }

  const drawBlossom = (canvas: Canvas, [x, y, far]: Dot, meters: number, light: number): void => {
    const tall = (meters * lens) / far

    if (far < 3 || tall < 4 || x < -tall || x > width + tall) {
      return
    }

    canvas.lineAbove([x, y], [x, y - tall * 0.5], 140 * light + 30, BARK, limits)

    for (const [dx, up, size, level] of [[0, 0.68, 0.3, 120], [-0.26, 0.58, 0.2, 105], [0.26, 0.6, 0.21, 112], [-0.06, 0.86, 0.17, 165]] as const) {
      round(canvas, x + dx * tall, y - up * tall, size * tall, level * (0.45 + 0.7 * light), BLOSSOM)
    }

    // Its crown hides what is behind it.
    const crown = tall * 0.44

    for (let at = Math.max(0, Math.ceil(x - crown)); at <= Math.min(width - 1, x + crown); at += 1) {
      const out = Math.abs(at - x) / crown
      limits[at] = Math.min(limits[at]!, y - tall * (0.6 + 0.36 * Math.sqrt(1 - out * out)))
    }
  }

  const drawLamp = (canvas: Canvas, at: number): void => {
    const foot = spot(at, RAIL + 0.3, 0)
    const top = spot(at, RAIL + 0.3, 6.2)
    const tip = spot(at, 2.6, 6.5)

    if (foot[2] < 2) {
      return
    }

    const fog = Math.max(0.25, 1 - foot[2] / SEEN)
    join(canvas, foot, top, 170 * fog, STEEL)
    join(canvas, top, tip, 170 * fog, STEEL)
    round(canvas, tip[0], tip[1], Math.max(1, (0.26 * lens) / tip[2]), 255 * fog, LAMP)

    // Its pool of light on the asphalt.
    if (foot[2] < 75) {
      const dots = foot[2] < 35 ? 40 : 18

      for (let dot = 0; dot < dots; dot += 1) {
        const angle = dot * 2.4
        const out = Math.sqrt(dot / dots)
        const [x, y, far] = spot(at + Math.sin(angle) * out * 5, 0.4 + Math.cos(angle) * out * 3.4, 0)

        if (far > NEAREST) {
          plot(canvas, x, y, 120 * (1 - out * 0.6), LAMP)
        }
      }
    }
  }

  // Boards with arrows on the outside of a sharp bend.
  const drawArrows = (canvas: Canvas, at: number, bend: number): void => {
    const across = bend > 0 ? WALL + 0.15 : RAIL + 0.2
    const way = Math.sign(bend)
    const [x, y, far] = spot(at, across, 1.35)

    if (far < 3 || far > 80) {
      return
    }

    const size = (0.55 * lens) / far
    const light = 255 * Math.min(1, litAt(at) + 0.25)

    for (const shift of [-0.6, 0.25]) {
      for (const thick of [0, 1]) {
        const from = x + way * (shift * size) + thick
        canvas.lineAbove([from, y - size * 0.55], [from + way * size * 0.55, y], light, LINE_PAINT, limits)
        canvas.lineAbove([from, y + size * 0.55], [from + way * size * 0.55, y], light, LINE_PAINT, limits)
      }
    }
  }

  const drawTorii = (canvas: Canvas, at: number): void => {
    const level = 235 * Math.min(1, litAt(at) + 0.15)
    const [left, right] = [WALL - 5.4, WALL - 1.6]
    const base = 3.6

    for (const across of [left + 0.5, right - 0.5]) {
      for (const thick of [0, 0.22]) {
        join(canvas, spot(at, across + thick, base), spot(at, across + thick, base + 4), level, TORII)
      }
    }

    for (const [up, out] of [[4.3, 0.4], [4.05, 0.3], [3.3, 0]] as const) {
      join(canvas, spot(at, left - out, base + up), spot(at, right + out, base + up), level, TORII)
    }
  }

  // ---- cars
  const drawCar = (canvas: Canvas, [px, py, pz]: Point, yaw: number, steer: number, paint: Color, isOurs: boolean): void => {
    const carSin = Math.sin(yaw)
    const carCos = Math.cos(yaw)
    const place = ([x, y, z]: Point): Point => [px + x * carCos + z * carSin, py + y, pz - x * carSin + z * carCos]
    const put = (point: Point): Dot => project(place(point))
    const middle = put([0, 0.6, 0])

    if (middle[2] < 2.2) {
      return
    }

    const fog = Math.max(0.35, 1 - middle[2] / 150)

    roof.fill(Infinity)

    if (middle[2] < 48) {
      if (isOurs) {
        // Neon under the sills.
        for (let dot = 0; dot < 56; dot += 1) {
          const angle = dot * 2.4
          const out = 0.75 + 0.45 * Math.sqrt(dot / 56)
          const [x, y] = put([Math.cos(angle) * 1.15 * out, 0.02, Math.sin(angle) * 2.3 * out])
          canvas.plot(x, y, 215 * (1.35 - out), NEON)
        }
      }

      const nearness = eye[0] - px
      const depth = eye[2] - pz
      // The eye as the car sees it, to tell which sides are turned to us.
      const eyeX = nearness * carCos - depth * carSin
      const eyeZ = nearness * carSin + depth * carCos
      const eyeY = eye[1] - py
      const lampX = -(sin * carCos - cos * carSin)
      const lampZ = -(sin * carSin + cos * carCos)

      for (const side of SIDES) {
        const toX = eyeX - side.middle[0]
        const toY = eyeY - side.middle[1]
        const toZ = eyeZ - side.middle[2]

        if (toX * side.normal[0] + toY * side.normal[1] + toZ * side.normal[2] <= 0) {
          continue
        }

        const dots = side.points.map(put)

        if (side.isGlass) {
          // Up close the glass is simply dark, which keeps its edges sharp.
          fill(canvas, dots, middle[2] < 30 ? 0 : 70 * fog, GLASS)
          continue
        }

        // Shades close to each other: a block of dots has one color, so a
        // strong step between two sides would jump about as the car moves.
        const lit = 0.76 + 0.2 * Math.max(0, side.normal[1]) + 0.1 * Math.max(0, side.normal[0] * lampX + side.normal[2] * lampZ)
        fill(canvas, dots, 235 * lit * fog, paint)

        if (middle[2] < 30) {
          // Seams are left dark, and so move a dot at a time.
          for (let at = 0; at < dots.length; at += 1) {
            seam(canvas, dots[at]!, dots[(at + 1) % dots.length]!)
          }
        }
      }

      if (middle[2] < 30) {
        // A dark panel across the end, for the lights to sit in.
        const isBack = put([0, 0.6, -2.1])[2] < put([0, 0.6, 2.1])[2]
        const [low, high, z] = isBack ? [0.5, 0.83, -2.1] : [0.44, 0.66, 2.1]
        fill(canvas, [put([-0.84, low, z]), put([0.84, low, z]), put([0.84, high, z]), put([-0.84, high, z])], 0, paint)
      }

      // Wheels: the front ones turn against the slide.
      for (const [wx, wz] of middle[2] < 22 ? [[-1, 1.3], [1, 1.3], [-1, -1.32], [1, -1.32]] as const : []) {
        const [hubX, , hubZ] = place([wx * 0.87, 0.32, wz])
        const [backX, , backZ] = place([0, 0.32, wz])

        if (Math.hypot(hubX - eye[0], hubZ - eye[2]) > Math.hypot(backX - eye[0], backZ - eye[2])) {
          continue
        }

        const turn = wz > 0 ? steer : 0
        const rim = Array.from({ length: 8 }, (_, at): Dot => {
          const angle = (at / 8) * Math.PI * 2
          const along = Math.cos(angle) * 0.33

          return put([wx * 0.89 + Math.sin(turn) * along, 0.33 + Math.sin(angle) * 0.33, wz + Math.cos(turn) * along])
        })
        fill(canvas, rim, 0, STEEL)

        for (const [at, dot] of rim.entries()) {
          join(canvas, dot, rim[(at + 1) % rim.length]!, 205 * fog, STEEL)
        }

      }

      if (isOurs) {
        // A wing on the tail.
        for (const up of [1.13, 1.18]) {
          join(canvas, put([-0.82, up, -2.02]), put([0.82, up, -2.02]), 240, paint)
        }

        join(canvas, put([-0.6, 0.88, -1.95]), put([-0.6, 1.13, -2.02]), 200, paint)
        join(canvas, put([0.6, 0.88, -1.95]), put([0.6, 1.13, -2.02]), 200, paint)
      }
    }

    // Lamps on the end that is turned to us.
    const isTail = put([0, 0.6, -2.1])[2] < put([0, 0.6, 2.1])[2]
    const end = isTail ? -2.13 : 2.13
    const [size, color] = isTail ? [0.1, TAIL] as const : [0.17, HEAD] as const

    for (const side of [-1, 1]) {
      if (isTail && middle[2] < 48) {
        for (const up of [0.6, 0.64, 0.68, 0.72, 0.75]) {
          join(canvas, put([side * 0.4, up, end]), put([side * 0.78, up, end]), 255, TAIL)
        }
      } else {
        const [x, y, far] = put([side * 0.62, 0.62, end])

        if (far > NEAREST) {
          const glow = Math.max(1, (size * lens) / far)
          round(canvas, x, y, glow, 255, color)

          if (!isTail && far < 70) {
            // Headlights dazzle.
            canvas.lineAbove([x - glow * 3.5, y], [x + glow * 3.5, y], 150, HEAD, limits)
            canvas.lineAbove([x, y - glow * 2], [x, y + glow * 2], 120, HEAD, limits)
          }
        }
      }
    }

    for (let at = 0; at < width; at += 1) {
      if (roof[at]! < limits[at]!) {
        limits[at] = roof[at]!
      }
    }
  }

  let party = 0

  const lampAt = (side: number): Point => {
    const [x, y, z] = road.placeAt(run.at, run.across)
    const yaw = road.headingAt(run.at) + run.slip

    return [
      x + side * 0.6 * Math.cos(yaw) - 2.13 * Math.sin(yaw),
      y + 0.62,
      z - side * 0.6 * Math.sin(yaw) - 2.13 * Math.cos(yaw),
    ]
  }

  const wheelAt = (side: number): Point => {
    const [x, y, z] = road.placeAt(run.at, run.across)
    const yaw = road.headingAt(run.at) + run.slip

    return [x + side * 0.8 * Math.cos(yaw) - 1.4 * Math.sin(yaw), y, z - side * 0.8 * Math.sin(yaw) - 1.4 * Math.cos(yaw)]
  }

  return {
    step: (seconds, newEnergy) => {
      energy = newEnergy
      time += seconds
      nitro = Math.max(0, nitro - seconds / NITRO_SECONDS)
      step(seconds, energy, nitro > 0 ? 1 : 0)
      lagging += (run.across - lagging) * Math.min(1, 2.2 * seconds)

      if (party > 0) {
        party -= seconds
        fireworks.step(seconds, 0)
      }

      const slide = Math.min(1, Math.abs(run.slip) / 0.5)

      for (const side of [-1, 1]) {
        for (let puff = slide * (1.1 + 1.4 * energy) + Math.random() - 0.5; puff > 0.5; puff -= 1) {
          const [x, y, z] = wheelAt(side)
          const heading = road.headingAt(run.at)
          puffs.push({
            x: x + between(-0.2, 0.2),
            y: y + 0.15,
            z: z + between(-0.2, 0.2),
            vx: Math.sin(heading) * run.speed * 0.28 + spread() * 0.7,
            vz: Math.cos(heading) * run.speed * 0.28 + spread() * 0.7,
            age: 0,
            life: between(0.5, 1.3),
            size: between(0.25, 0.6),
          })
        }
      }

      for (const puff of puffs) {
        puff.age += seconds
        puff.x += puff.vx * seconds
        puff.z += puff.vz * seconds
        puff.y += (0.5 + 0.5 * puff.size) * seconds
        puff.vx *= 1 - 1.6 * seconds
        puff.vz *= 1 - 1.6 * seconds
      }

      puffs = puffs.filter(puff => puff.age < puff.life).slice(-115)

      // The tail lights draw lines in the dark, from the lamps on back.
      trail = [[lampAt(-1), lampAt(1)] as const, ...trail].slice(0, 11)
    },
    draw: canvas => {
      const from = run.at - BEHIND
      const [x, y, z] = road.placeAt(from, lagging * 0.6)
      // Looks a little into the bend, as the driver does.
      facing = road.headingAt(from) * 0.35 + road.headingAt(run.at + 5) * 0.65
      sin = Math.sin(facing)
      cos = Math.cos(facing)
      eye = [x, y + EYE, z]
      limits.fill(Infinity)
      carTop.fill(Infinity)
      carFoot.fill(-Infinity)

      // Stretches of road end at the same places from one frame to the next, so
      // that nothing shimmers.
      const stops = [from + 2.2]

      for (let at = Math.ceil((from + 3) / 3) * 3; at < from + SEEN; ) {
        stops.push(at)
        const long = at - from < 40 ? 3 : at - from < 110 ? 6 : 12
        at = Math.floor(at / long) * long + long
      }

      const wallAt = (at: number): number => 3.1 + 1.1 * Math.sin(at / 21)
      const edgesAt = (at: number) => {
        const wall = wallAt(at)
        const [wx, wy, wz] = road.placeAt(at, WALL)
        const [rx, , rz] = road.placeAt(at, RAIL)
        // All of one stop lies on a line, so the rest is between or beyond.
        const on = (across: number, up: number): Dot => {
          const part = (across - WALL) / (RAIL - WALL)

          return project([wx + (rx - wx) * part, wy + up, wz + (rz - wz) * part])
        }

        return {
          at,
          wall: on(WALL, 0),
          wallLow: on(WALL, wall * 0.34),
          wallMiddle: on(WALL, wall * 0.67),
          wallTop: on(WALL, wall),
          slope: on(WALL - 9, wall + 7),
          left: on(-ROAD, 0),
          right: on(ROAD, 0),
          rail: on(RAIL, 0),
          railLow: on(RAIL, 0.5),
          railMiddle: on(RAIL, 0.62),
          railTop: on(RAIL, 0.86),
          bank: on(RAIL + 5, -7),
        }
      }
      let near = edgesAt(stops[0]!)
      let isDrawn = false

      for (let stop = 1; stop < stops.length; stop += 1) {
        const far = edgesAt(stops[stop]!)
        const isTurnedAway = far.wall[2] <= NEAREST || far.rail[2] <= NEAREST || near.wall[2] <= NEAREST || near.rail[2] <= NEAREST

        if (isTurnedAway) {
          near = far
          continue
        }

        const fog = Math.max(0.16, 1 - near.left[2] / SEEN) ** 1.2
        const light = litAt(near.at) * fog

        // Cars first: they stand before the road behind them.
        // A car is met at its nearest end, not at its middle: the road under
        // it must not count as standing before it.
        const isMet = (at: number): boolean =>
          at - CAR_REACH < far.at && (at - CAR_REACH >= near.at || (stop === 1 && at > from + 1))

        for (const car of run.cars) {
          if (isMet(car.at)) {
            const heading = road.headingAt(car.at)
            drawCar(canvas, road.placeAt(car.at, -car.way * LANE), heading + (car.way === 1 ? 0 : Math.PI), 0, car.color, false)
          }
        }

        if (!isDrawn && isMet(run.at)) {
          isDrawn = true
          isMarking = true
          drawCar(canvas, road.placeAt(run.at, run.across), road.headingAt(run.at) + run.slip, run.steer, PAINT, true)
          isMarking = false
        }

        // The road, the concrete wall on its left and the rail on its right.
        join(canvas, near.left, far.left, 215 * light, WHITE)
        join(canvas, near.right, far.right, 215 * light, WHITE)
        join(canvas, near.wall, far.wall, 95 * light, CONCRETE)
        join(canvas, near.wallTop, far.wallTop, 160 * light, CONCRETE)
        join(canvas, near.railTop, far.railTop, 220 * light, STEEL)

        if (near.left[2] < 80) {
          join(canvas, near.wallLow, far.wallLow, 85 * light, CONCRETE)
          join(canvas, near.wallMiddle, far.wallMiddle, 85 * light, CONCRETE)
          join(canvas, far.wall, far.wallTop, 85 * light, CONCRETE)
          join(canvas, near.railLow, far.railLow, 200 * light, STEEL)
          join(canvas, near.railMiddle, far.railMiddle, 200 * light, STEEL)
          join(canvas, far.rail, far.railTop, 150 * light, STEEL)
        }

        // Reflectors on the posts glint in the beam.
        plot(canvas, far.railTop[0], far.railTop[1] - 1, 255 * light, LINE_PAINT)

        for (let dash = Math.floor(near.at / 9) * 9; dash < far.at; dash += 9) {
          const start = Math.max(dash, near.at)
          const end = Math.min(dash + 4.5, far.at)

          if (end > start) {
            for (const wide of near.left[2] < 20 ? [-0.07, 0, 0.07] : [0]) {
              join(canvas, spot(start, wide, 0), spot(end, wide, 0), 245 * light, LINE_PAINT)
            }
          }
        }

        for (let sign = Math.ceil(near.at / 9) * 9; sign < far.at; sign += 9) {
          const bend = road.bendAt(sign)

          if (Math.abs(bend) > 0.021) {
            drawArrows(canvas, sign, bend)
          }
        }

        for (let lamp = Math.ceil(near.at / LAMP_GAP) * LAMP_GAP; lamp < far.at; lamp += LAMP_GAP) {
          drawLamp(canvas, lamp)
        }

        raise(near.wallTop, far.wallTop)
        raise(far.wall, far.rail)
        raise(near.railTop, far.railTop)

        // Trees behind the rail, down in the valley, and up behind the wall.
        for (let tree = Math.ceil(near.at / 11) * 11; tree < far.at; tree += 11) {
          const chance = chanceAt(tree, 2)

          if (chance < 0.5) {
            drawCedar(canvas, spot(tree, RAIL + 3 + chance * 5, -5.5), 5 + chance * 5, light * 0.8)
          }
        }

        const gap = near.left[2] < 110 ? 6 : 12

        for (let tree = Math.ceil(near.at / gap) * gap; tree < far.at; tree += gap) {
          const chance = chanceAt(tree, 1)
          const across = WALL - 1.5 - chance * 6
          const foot = spot(tree, across, wallAt(tree) + (WALL - across) * 0.75)

          if (chance > 0.8) {
            drawBlossom(canvas, foot, 5 + chance * 2, light)
          } else {
            drawCedar(canvas, foot, 7 + chance * 7, light)
          }
        }

        if (Math.floor(far.at / 230) !== Math.floor(near.at / 230)) {
          drawTorii(canvas, near.at)
        }

        raise(far.wallTop, far.slope)

        if (far.rail[2] < 70) {
          raise(far.rail, far.bank)
        }

        near = far
      }

      drawCity(canvas)
      // What follows is around our own car, before all else.
      limits.fill(Infinity)

      for (const side of [0, 1] as const) {
        for (let at = 0; at + 1 < trail.length; at += 1) {
          drawTrail(canvas, project(trail[at]![side]), project(trail[at + 1]![side]), 200 * (1 - at / trail.length))
        }
      }

      if (nitro > 0) {
        // Blue flames from the exhaust.
        const yaw = road.headingAt(run.at) + run.slip
        const [px, py, pz] = road.placeAt(run.at, run.across)

        for (let flame = 0; flame < 60; flame += 1) {
          const out = Math.random() ** 1.5
          const side = 0.45 + spread() * 0.06 * (1 + out * 2)
          const back = -2.15 - out * 1.6
          const [fx, fy, fFar] = project([
            px + side * Math.cos(yaw) + back * Math.sin(yaw),
            py + 0.33 + spread() * 0.05,
            pz - side * Math.sin(yaw) + back * Math.cos(yaw),
          ])

          if (fFar > NEAREST) {
            canvas.plot(fx, fy, 255 * (1 - out * 0.7), out < 0.35 ? WHITE : [90, 150, 255])
          }
        }
      }

      for (const puff of puffs) {
        const smoke = project([puff.x, puff.y, puff.z])

        if (smoke[2] < 1.5) {
          continue
        }

        const old = puff.age / puff.life
        const reach = (puff.size * (0.7 + 2.4 * old) * lens) / smoke[2]
        const dots = Math.min(SPOTS.length, Math.round(5 + reach * 0.7))
        const spreadOut = reach / Math.sqrt(dots)
        const level = 175 * (1 - old) ** 0.8
        const color = old < 0.4 ? NEAR_SMOKE : SMOKE

        for (let dot = 0; dot < dots; dot += 1) {
          const place = SPOTS[dot]!
          plotBeside(canvas, smoke[0] + place[0] * place[2] * spreadOut, smoke[1] + place[1] * place[2] * spreadOut, level, color)
        }
      }
    },
    // Nitro, and fireworks over Tokyo.
    celebrate: () => {
      nitro = 1
      party = 8
      fireworks.celebrate?.()
    },
  }
}
