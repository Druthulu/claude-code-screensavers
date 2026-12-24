import type { Canvas, Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { disc, mix, wipeDisc } from '../shapes'
import { bulkOf, chanceOf, choose, grownOf } from '../world'
import type { Chosen } from '../world'
import { createDrive, CURB, LANE, pointOn, SEEN } from './citymap'
import type { Box, Building, Car, Street } from './citymap'
import { createFireworks } from './fireworks'

// A point as the driver sees it: to the right, up from the road, and ahead.
type Seen = readonly [x: number, y: number, z: number]

const EYE = 1.9
const NEAREST = 0.9
const FLOOR = 3.4
const BAY = 3.1
const LAMP_GAP = 26
const PARTY_SECONDS = 7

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
const GREEN: Color = [90, 255, 140]
const PAINT: Color = [230, 225, 205]
const KERB: Color = [130, 135, 155]
const POLE: Color = [140, 150, 170]
const LEAF: Color = [75, 165, 105]
const TRUNK: Color = [165, 120, 85]
const MOON: Color = [240, 240, 220]
const STAR: Color = [235, 240, 255]

// A steady chance for one window: it must not flicker as we pass.
const chanceAt = (seed: number, one: number, two: number): number =>
  (Math.imul(seed ^ Math.imul(one, 73856093) ^ Math.imul(two, 19349663), 2654435761) >>> 0) / 4294967296

export const createCity3d: CreateSaver = (width, height, world) => {
  const lens = Math.min(width * 0.62, height * 1.25)
  const fireworks = createFireworks(width, height * 0.6, world)
  // The sky goes all the way around, for it turns as we do.
  const stars = Array.from({ length: Math.round(width * 0.9) }, () => ({
    angle: between(0, Math.PI * 2),
    y: between(0, height * 0.5),
    level: between(60, 170),
    beat: between(0, 6.28),
  }))
  // The highest wall drawn so far in each column of dots, and the nearest one.
  const skyline = new Float32Array(width)
  const nearZ = new Float32Array(width)
  const nearTop = new Float32Array(width)
  let chosen: Chosen[] = []
  let planned = -1
  let energy = 0
  let time = between(0, 60)
  let party = 0
  // Grows with the way we go, so that nothing sways while we stand.
  let sway = between(0, 60)

  // Any file may come up again once its building is behind us.
  const newBuilding = (): Building => {
    if (planned !== world.version) {
      planned = world.version
      chosen = choose(world.folders, 90)
    }

    const { folder, file, key } = chosen[Math.floor(Math.random() * chosen.length)]!
    const chance = chanceOf(key)

    return {
      long: 11 + 9 * chanceOf(key, 8),
      deep: 12 + 8 * chance,
      tall: 5 + 78 * bulkOf(file.size) ** 2.2 * (0.8 + 0.4 * chance),
      key,
      color: mix(TONES[Math.floor(chanceOf(folder) * TONES.length)]!, [255, 255, 255], chance * 0.25),
      seed: Math.floor(chanceOf(key, 6) * 2 ** 31),
    }
  }

  let trip = createDrive(newBuilding)
  // The view of this frame.
  let sin = 0
  let cos = 1
  let eyeX = 0
  let eyeZ = 0
  let middleX = width / 2
  let horizon = height * 0.57

  const see = (x: number, y: number, z: number): Seen => [
    (x - eyeX) * cos - (z - eyeZ) * sin,
    y,
    (x - eyeX) * sin + (z - eyeZ) * cos,
  ]
  const on = (street: Street, along: number, across: number, up: number): Seen => {
    const [x, z] = pointOn(street, along, across)

    return see(x, up, z)
  }
  const screenX = (x: number, z: number): number => middleX + (x * lens) / z
  const screenY = (y: number, z: number): number => horizon - ((y - EYE) * lens) / z

  // Whether a nearer wall stands before something at this dot.
  const isHidden = (x: number, y: number, z: number): boolean => {
    const column = x | 0

    return column >= 0 && column < width && z > nearZ[column]! + 0.3 && y > nearTop[column]! + 1
  }

  const line = (canvas: Canvas, from: Seen, to: Seen, level: number, color: Color): void => {
    let [a, b] = from[2] <= to[2] ? [from, to] : [to, from]

    if (b[2] <= NEAREST) {
      return
    }

    if (a[2] < NEAREST) {
      const part = (NEAREST - a[2]) / (b[2] - a[2])
      a = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, NEAREST]
    }

    const x0 = screenX(a[0], a[2])
    const y0 = screenY(a[1], a[2])
    const x1 = screenX(b[0], b[2])
    const y1 = screenY(b[1], b[2])

    if ((x0 < 0 && x1 < 0) || (x0 >= width && x1 >= width) || (y0 < 0 && y1 < 0) || (y0 >= height && y1 >= height)) {
      return
    }

    const steps = Math.min(700, Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))))
    const stepX = (x1 - x0) / steps
    const stepY = (y1 - y0) / steps
    const over = 1 / a[2]
    const stepOver = (1 / b[2] - over) / steps

    for (let step = 0; step <= steps; step += 1) {
      const x = x0 + stepX * step
      const y = y0 + stepY * step

      if (x >= 0 && x < width && y >= 0 && y < height) {
        const column = x | 0

        if (y <= nearTop[column]! + 1 || 1 / (over + stepOver * step) <= nearZ[column]! + 0.3) {
          canvas.plot(x, y, level, color)
        }
      }
    }
  }

  const drawWall = (
    canvas: Canvas,
    box: Box,
    from: Seen,
    to: Seen,
    long: number,
    built: number,
    dim: number,
    share: number,
    salt: number,
  ): void => {
    let [xa, , za] = from
    let [xb, , zb] = to
    let ua = 0
    let ub = long

    if (za <= NEAREST && zb <= NEAREST) {
      return
    }

    if (za < NEAREST) {
      const part = (NEAREST - za) / (zb - za)
      xa += (xb - xa) * part
      ua = long * part
      za = NEAREST
    } else if (zb < NEAREST) {
      const part = (NEAREST - zb) / (za - zb)
      xb += (xa - xb) * part
      ub = long * (1 - part)
      zb = NEAREST
    }

    const sa = screenX(xa, za)
    const sb = screenX(xb, zb)
    const first = Math.max(0, Math.ceil(Math.min(sa, sb)))
    const last = Math.min(width - 1, Math.floor(Math.max(sa, sb)))

    if (first > last) {
      return
    }

    // Along a wall in perspective, 1 / z and u / z change evenly.
    const stepOver = (1 / zb - 1 / za) / (sb - sa)
    const stepU = (ub / zb - ua / za) / (sb - sa)

    for (let column = first; column <= last; column += 1) {
      const over = 1 / za + stepOver * (column - sa)
      const z = 1 / over
      const scale = lens * over
      const top = horizon - (built - EYE) * scale
      const isNearest = z < nearZ[column]!
      // Walls come nearest first, so only what stands above the others shows.
      // One that comes late is drawn whole, over what it hides.
      const limit = isNearest ? Infinity : skyline[column]!

      if (top >= limit) {
        continue
      }

      const floor = horizon + EYE * scale
      const bottom = Math.min(floor, limit)
      skyline[column] = Math.min(skyline[column]!, top)

      if (isNearest) {
        nearZ[column] = z
        nearTop[column] = top
      }

      canvas.wipe(column, top, bottom)

      if (column === first || column === last) {
        canvas.column(column, top, bottom, 215 * dim, box.color)
        continue
      }

      canvas.column(column, top, top + (z < 40 ? 1 : 0), 215 * dim, box.color)

      if (floor <= limit) {
        canvas.plot(column, floor, 120 * dim, box.color)
      }

      const along = (ua / za + stepU * (column - sa)) * z / BAY
      const bay = Math.floor(along)
      const part = along - bay
      const tall = FLOOR * scale

      // Between two windows, or too far to tell one floor from the next.
      if (part < 0.24 || part > 0.78 || tall < 3) {
        continue
      }

      const lowest = Math.max(0, Math.floor((EYE - (Math.min(height, limit) - horizon) / scale) / FLOOR))

      for (let story = lowest; (story + 1) * FLOOR < built; story += 1) {
        const low = horizon - (story * FLOOR + 1.1 - EYE) * scale

        if (low < 0) {
          break
        }

        const chance = chanceAt(box.seed + salt, bay, story)
        const high = low - 1.5 * scale

        if (chance < share) {
          canvas.column(column, high, Math.min(low, limit), 240 * dim, chance < share * 0.8 ? LAMP : COOL_LAMP)
        } else if (tall > 9 && high < limit) {
          canvas.plot(column, high, 62 * dim, box.color)
        }
      }
    }
  }

  const drawBox = (canvas: Canvas, box: Box, far: number): void => {
    const { x0, x1, z0, z1 } = box
    const grown = grownOf(world.growth, box.key)
    const built = grown <= 0 ? 0 : Math.max(3, box.tall * grown)
    const fog = Math.max(0.12, 1 - far / SEEN) ** 1.3
    // Lights come on as Claude works through its tools.
    const share = Math.min(0.8, 0.3 + world.tools * 0.003)
    // The sides that look our way, two at the most.
    const sides: (readonly [number, number, number, number])[] = []

    if (eyeX < x0) {
      sides.push([x0, z0, x0, z1])
    } else if (eyeX > x1) {
      sides.push([x1, z0, x1, z1])
    }

    if (eyeZ < z0) {
      sides.push([x0, z0, x1, z0])
    } else if (eyeZ > z1) {
      sides.push([x0, z1, x1, z1])
    }

    for (const [at, [ax, az, bx, bz]] of sides.entries()) {
      if (built === 0) {
        // A fenced-off plot.
        const long = Math.hypot(bx - ax, bz - az)
        line(canvas, see(ax, 1.6, az), see(bx, 1.6, bz), 170 * fog, STEEL)

        for (let post = 0; post <= long; post += 3) {
          const x = ax + ((bx - ax) * post) / long
          const z = az + ((bz - az) * post) / long
          line(canvas, see(x, 0, z), see(x, 1.6, z), 185 * fog, STEEL)
        }

        continue
      }

      // The walls we face are a little lighter than those we pass.
      const isFacing = Math.abs(ax === bx ? sin : cos) > 0.7
      drawWall(canvas, box, see(ax, 0, az), see(bx, 0, bz), Math.hypot(bx - ax, bz - az), built, fog * (isFacing ? 1 : 0.86), share, at * 977)
    }

    if (built > 0 && grown < 1 && far < 115) {
      drawSite(canvas, box, built, sides, fog)
    }
  }

  // Bare steel, a crane above it, and welders while Claude works.
  const drawSite = (
    canvas: Canvas,
    box: Box,
    built: number,
    sides: readonly (readonly [number, number, number, number])[],
    fog: number,
  ): void => {
    for (const [ax, az, bx, bz] of sides) {
      const long = Math.hypot(bx - ax, bz - az)
      line(canvas, see(ax, built + 3, az), see(bx, built + 3, bz), 200 * fog, STEEL)

      for (let post = 0; post <= long; post += BAY * 1.5) {
        const x = ax + ((bx - ax) * post) / long
        const z = az + ((bz - az) * post) / long
        line(canvas, see(x, built, z), see(x, built + 3, z), 215 * fog, STEEL)
      }
    }

    const x = (box.x0 + box.x1) / 2
    const z = (box.z0 + box.z1) / 2
    const top = built + 15
    const turn = (box.seed % 6) + time * (0.05 + 0.4 * energy)
    const tipX = x + Math.cos(turn) * 13
    const tipZ = z + Math.sin(turn) * 13
    const hook = top - 5 - 4 * Math.sin(time * 1.2 * energy + box.seed)
    line(canvas, see(x, built, z), see(x, top + 3, z), 230 * fog, STEEL)
    line(canvas, see(x + 0.8, built, z), see(x + 0.8, top, z), 200 * fog, STEEL)
    line(canvas, see(x, top, z), see(tipX, top, tipZ), 240 * fog, STEEL)
    line(canvas, see(x, top + 3, z), see(tipX, top, tipZ), 150 * fog, STEEL)
    line(canvas, see(tipX, top, tipZ), see(tipX, hook, tipZ), 140 * fog, POLE)
    line(canvas, see(tipX - 1, hook, tipZ), see(tipX + 1, hook, tipZ), 235 * fog, [225, 150, 105])
    const side = sides[0]

    if (side !== undefined && energy > 0.3 && Math.sin(time * 2 + box.seed) > -0.2) {
      const [sx, , sz] = see(side[0], 0, side[1])
      const dotX = screenX(sx, sz)
      const dotY = screenY(built + 1.5, sz)

      if (sz > 3 && !isHidden(dotX, dotY, sz)) {
        for (let spark = 0; spark < 14; spark += 1) {
          const out = (Math.random() * 1.6 * lens) / Math.max(sz, 6)
          canvas.plot(dotX + between(-1, 1) * out, dotY + between(-0.5, 1.2) * out, 255, HOT)
        }
      }
    }
  }

  // A round light, unless something stands before it.
  const drawLight = (canvas: Canvas, [x, y, z]: Seen, size: number, level: number, color: Color): void => {
    if (z > NEAREST) {
      const dotX = screenX(x, z)
      const dotY = screenY(y, z)

      if (!isHidden(dotX, dotY, z)) {
        disc(canvas, dotX, dotY, Math.max(1, (size * lens) / z), level, color)
      }
    }
  }

  const drawTree = (canvas: Canvas, street: Street, along: number, across: number, fog: number): void => {
    const [x, , z] = on(street, along, across, 0)
    const scale = lens / z
    const dotX = screenX(x, z)

    if (z < 4 || dotX < -60 || dotX > width + 60 || isHidden(dotX, screenY(3.6, z), z)) {
      return
    }

    line(canvas, [x, 0, z], [x, 2.4, z], 150 * fog, TRUNK)
    wipeDisc(canvas, dotX, screenY(3.6, z), 1.25 * scale)

    for (const [dx, up, size, level] of [[0, 3.6, 1.35, 115], [-0.6, 3.1, 0.9, 95], [0.6, 3.2, 0.9, 105], [-0.2, 4.2, 0.8, 145]] as const) {
      disc(canvas, dotX + dx * scale, screenY(up, z), size * scale, level * fog, LEAF)
    }
  }

  const drawCar = (canvas: Canvas, { street, along, way, color }: Car): void => {
    const across = way * LANE
    const [middle, , z] = on(street, along, across, 0.6)

    if (z < 2.5 || z > 150 || isHidden(screenX(middle, z), screenY(0.6, z), z)) {
      return
    }

    const fog = Math.max(0.2, 1 - z / 160)
    const at = (end: number, side: number, up: number): Seen => on(street, along + end * way, across + side, up)

    if (z < 50) {
      // Hides the road and whatever else is behind the car.
      const corners = [at(2.1, 0.95, 0), at(2.1, -0.95, 0), at(-2.1, 0.95, 0), at(-2.1, -0.95, 0)]
        .filter(corner => corner[2] > NEAREST)
        .map(corner => screenX(corner[0], corner[2]))
      const left = Math.max(0, Math.ceil(Math.min(...corners)))
      const right = Math.min(width - 1, Math.floor(Math.max(...corners)))

      for (let column = left; column <= right; column += 1) {
        const edge = Math.min(column - left, right - column) / Math.max(1, right - left)
        canvas.wipe(column, screenY(edge < 0.14 ? 0.85 : 1.35, z), screenY(0.1, z))
      }

      for (const [up, long, wide, level] of [[0.3, 2.1, 0.95, 160], [0.85, 2.1, 0.95, 220], [1.42, 1, 0.75, 200]] as const) {
        line(canvas, at(long, wide, up), at(long, -wide, up), level * fog, color)
        line(canvas, at(-long, wide, up), at(-long, -wide, up), level * fog, color)
        line(canvas, at(long, wide, up), at(-long, wide, up), level * fog, color)
        line(canvas, at(long, -wide, up), at(-long, -wide, up), level * fog, color)
      }

      for (const end of [-1, 1]) {
        for (const side of [-0.95, 0.95]) {
          line(canvas, at(end * 2.1, side, 0.3), at(end * 2.1, side, 0.85), 200 * fog, color)
          line(canvas, at(end * 1.6, side, 0.85), at(end, side * 0.79, 1.42), 190 * fog, color)
        }
      }
    }

    // The lights at the end that is turned to us: white before, red behind.
    const isFront = at(2.1, 0, 0)[2] < at(-2.1, 0, 0)[2]

    for (const side of [-0.66, 0.66]) {
      drawLight(canvas, at(isFront ? 2.15 : -2.15, side, 0.62), 0.17, 255 * fog, isFront ? HOT : RED)
    }
  }

  // The road itself: kerbs, the broken line and, at a crossing, the stripes.
  const drawRoad = (canvas: Canvas, street: Street, from: number, to: number): void => {
    let start = from

    for (const stop of [...street.crossings.map(one => one.at).filter(at => at > from && at < to), Infinity]) {
      const end = Math.min(to, stop - CURB + 1)

      if (end > start) {
        for (const across of [-5.4, 5.4]) {
          line(canvas, on(street, start, across, 0), on(street, end, across, 0), 130, KERB)
          line(canvas, on(street, start, across, 0.16), on(street, end, across, 0.16), 75, KERB)
        }

        for (let dash = Math.ceil(start / 7) * 7; dash + 3 < end - 3; dash += 7) {
          const [, , z] = on(street, dash, 0, 0)

          if (z > -4 && z < 100) {
            const level = 235 * (1 - Math.max(0, z) / 115)
            line(canvas, on(street, dash, -0.08, 0), on(street, dash + 3, -0.08, 0), level, PAINT)
            line(canvas, on(street, dash, 0.08, 0), on(street, dash + 3, 0.08, 0), level, PAINT)
          }
        }
      }

      start = stop + CURB - 1
    }
  }

  const drawStripes = (canvas: Canvas, street: Street, along: number): void => {
    const [, , z] = on(street, along, 0, 0)

    if (z < -6 || z > 75) {
      return
    }

    const level = 215 * (1 - Math.max(0, z) / 90)

    for (let across = -4.6; across <= 4.7; across += 1.15) {
      // Up close a stripe is wide; far off one line does.
      for (const wide of z < 16 ? [0, 0.25, 0.5] : [0.25]) {
        line(canvas, on(street, along, across + wide, 0), on(street, along + 2.2, across + wide, 0), level, PAINT)
      }
    }
  }

  // The lights hang over the far side of a crossing.
  const drawSignal = (canvas: Canvas, street: Street, along: number, isGreen: boolean): void => {
    const [, , z] = on(street, along, 0, 0)

    if (z < 3 || z > 110) {
      return
    }

    const fog = Math.max(0.2, 1 - z / 125)
    line(canvas, on(street, along, 6.2, 0), on(street, along, 6.2, 5.9), 175 * fog, POLE)
    line(canvas, on(street, along, 6.2, 5.9), on(street, along, 1.6, 5.9), 175 * fog, POLE)

    for (const [up, color, isOn] of [[5.6, RED, !isGreen], [5.05, STEEL, false], [4.5, GREEN, isGreen]] as const) {
      drawLight(canvas, on(street, along, 1.9, up), 0.22, (isOn ? 255 : 55) * fog, color)
    }
  }

  return {
    step: (seconds, newEnergy) => {
      energy = newEnergy
      time += seconds

      if (planned !== world.version) {
        trip = createDrive(newBuilding)
      }

      trip.step(seconds, energy)
      sway += seconds * Math.min(1, trip.drive.speed / 6)

      if (party > 0) {
        party -= seconds
        fireworks.step(seconds, 0)
      }
    },
    draw: canvas => {
      const { drive } = trip
      // A little drift in the lane, and the driver looks into a turn.
      const look = 0.09 * Math.sin(time * 0.17) + 0.04 * Math.sin(time * 0.41)
      const facing = drive.facing
      sin = Math.sin(facing)
      cos = Math.cos(facing)
      const drift = 0.3 * Math.sin(sway * 0.31)
      eyeX = drive.x + cos * drift
      eyeZ = drive.z - sin * drift
      middleX = width / 2 + look * lens
      horizon = height * 0.57 + 0.6 * Math.sin(sway * 2.3)

      const skyX = (angle: number): number => {
        const off = (((angle - facing + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI

        return middleX + off * lens
      }

      for (const { angle, y, level, beat } of stars) {
        canvas.plot(skyX(angle), y, level * (0.75 + 0.25 * Math.sin(time * 1.6 + beat)), STAR)
      }

      disc(canvas, skyX(-0.42), height * 0.14, Math.min(12, height * 0.07), 195, MOON)

      if (party > 0) {
        fireworks.draw(canvas)
      }

      skyline.fill(Infinity)
      nearZ.fill(Infinity)
      nearTop.fill(Infinity)

      // How far off each building starts, and only those in view.
      const boxes = drive.boxes.flatMap(box => {
        const { x0, x1, z0, z1 } = box
        const isAhead = [[x0, z0], [x0, z1], [x1, z0], [x1, z1]].some(
          ([x, z]) => (x! - eyeX) * sin + (z! - eyeZ) * cos > NEAREST,
        )
        const far = Math.hypot(Math.max(x0 - eyeX, eyeX - x1, 0), Math.max(z0 - eyeZ, eyeZ - z1, 0))

        return isAhead && far < SEEN ? [{ box, far }] : []
      })

      for (const { box, far } of boxes.sort((one, two) => one.far - two.far)) {
        drawBox(canvas, box, far)
      }

      for (const street of drive.streets) {
        if (street === drive.street) {
          drawRoad(canvas, street, drive.along - 4, drive.along + SEEN)
        } else if (Math.hypot(street.x - eyeX, street.z - eyeZ) < 80) {
          drawRoad(canvas, street, CURB - 1, 60)
        }
      }

      type Thing = { far: number; draw: () => void }
      const things: Thing[] = []
      const { street, along } = drive

      for (const crossing of street.crossings) {
        if (crossing.at < along - 12 || crossing.at > along + 110) {
          continue
        }

        drawStripes(canvas, street, crossing.at - CURB - 1.6)
        drawStripes(canvas, street, crossing.at + CURB - 0.6)
        drawStripes(canvas, crossing.left, CURB - 0.6)
        drawStripes(canvas, crossing.right, CURB - 0.6)
        things.push({ far: crossing.at - along + 8, draw: () => drawSignal(canvas, street, crossing.at + CURB + 1.5, !crossing.isRed) })
      }

      const addTrees = (one: Street, from: number, to: number): void => {
        for (let post = Math.ceil(from / (LAMP_GAP / 2)) * (LAMP_GAP / 2); post < to; post += LAMP_GAP / 2) {
          if (one.crossings.some(({ at }) => Math.abs(at - post) < CURB + 1.5)) {
            continue
          }

          const [, , z] = on(one, post, 0, 0)

          if (z < 1.5 || z > 120) {
            continue
          }

          const fog = Math.max(0.15, 1 - z / 135)
          const isLamp = Math.round((post / LAMP_GAP) * 2) % 2 === 0
          things.push({
            far: z,
            draw: () => {
              for (const side of [-1, 1]) {
                if (isLamp) {
                  line(canvas, on(one, post, side * 6.1, 0), on(one, post, side * 6.1, 6.6), 170 * fog, POLE)
                  line(canvas, on(one, post, side * 6.1, 6.6), on(one, post, side * 4.5, 6.9), 170 * fog, POLE)
                  drawLight(canvas, on(one, post, side * 4.4, 6.7), 0.28, 255 * fog, LAMP)
                } else {
                  drawTree(canvas, one, post, side * 6.5, fog)
                }
              }
            },
          })
        }
      }

      for (const one of drive.streets) {
        if (one !== street && Math.hypot(one.x - eyeX, one.z - eyeZ) > 80) {
          continue
        }

        addTrees(one, one === street ? along : CURB + 3, one === street ? along + 120 : 58)
      }

      for (const car of drive.cars) {
        things.push({ far: on(car.street, car.along, car.way * LANE, 0)[2], draw: () => drawCar(canvas, car) })
      }

      // Far ones first, so that near ones stand before them.
      for (const thing of things.sort((one, two) => two.far - one.far)) {
        thing.draw()
      }

      // Our own turn signal.
      if (drive.signal !== 0 && Math.sin(time * 9) > -0.2) {
        const tip = width / 2 + drive.signal * width * 0.075
        const size = Math.max(3, height * 0.03)

        for (let back = 0; back < size * 2; back += 1) {
          const half = back < size ? back : size * 0.4
          canvas.column(tip - drive.signal * back, height * 0.82 - half, height * 0.82 + half, 240, STEEL)
        }
      }
    },
    // The city celebrates.
    celebrate: () => {
      party = PARTY_SECONDS
      fireworks.celebrate?.()
    },
  }
}
