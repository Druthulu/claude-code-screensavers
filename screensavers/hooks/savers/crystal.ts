import type { Canvas, Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { mix, spread } from '../shapes'

type Point = readonly [x: number, y: number, z: number]

type Gem = readonly { points: readonly Point[]; normal: Point; middle: Point }[]

// Wind, water, fire and earth: the light passes slowly from one to the next.
const ELEMENTS: readonly Color[] = [
  [120, 255, 205],
  [95, 170, 255],
  [255, 115, 95],
  [255, 215, 100],
]
const ELEMENT_SECONDS = 24
const WHITE: Color = [255, 255, 255]
const LIGHT: Point = [-0.5, -0.45, 0.74]
// How far the eye is from the crystal's middle; the crystal is 2 tall.
const EYE = 3.6
// The circle it floats over.
const FLOOR = 1.22

// A long gem: a point at each end and two belts of corners between.
const gem = (sides: number, belt: number, wide: number): Gem => {
  const at = (side: number, y: number): Point => {
    const angle = (side / sides) * Math.PI * 2

    return [Math.cos(angle) * wide, y, Math.sin(angle) * wide]
  }
  const low = belt * 0.7
  const inner = wide * Math.cos(Math.PI / sides)

  return Array.from({ length: sides }, (_, side) => {
    const angle = ((side + 0.5) / sides) * Math.PI * 2
    const lookOf = (rise: number): Point => {
      const long = Math.hypot(1, rise)

      return [Math.cos(angle) / long, rise / long, Math.sin(angle) / long]
    }
    const faceOf = (points: readonly Point[], rise: number): Gem[number] => ({
      points,
      normal: lookOf(rise),
      middle: [0, 1, 2].map(
        axis => points.reduce((sum, point) => sum + point[axis]!, 0) / points.length,
      ) as unknown as Point,
    })

    return [
      faceOf([[0, -1, 0], at(side, -belt), at(side + 1, -belt)], -inner / (1 - belt)),
      faceOf([at(side, -belt), at(side + 1, -belt), at(side + 1, low), at(side, low)], 0),
      faceOf([[0, 1, 0], at(side, low), at(side + 1, low)], inner / (1 - low)),
    ]
  }).flat()
}

const GEM = gem(6, 0.42, 0.36)
const SHARD = gem(4, 0.2, 0.36)

export const createCrystal: CreateSaver = (width, height) => {
  const lens = Math.min(height * 0.33, width * 0.33) * EYE
  const sparks = Array.from({ length: 150 }, () => ({
    angle: between(0, 6.28),
    out: between(0.45, 2.1),
    y: between(-1.4, FLOOR),
    speed: between(0.05, 0.2),
    beat: between(0, 6.28),
  }))
  const shards = Array.from({ length: 6 }, (_, at) => ({
    angle: (at / 6) * Math.PI * 2,
    y: spread() * 0.2,
    size: between(0.13, 0.2),
    turn: between(0, 6),
  }))
  let turn = 0
  let time = between(0, ELEMENT_SECONDS * 4)
  let burst = -1
  // The camera: around the crystal, up and down, near and far.
  let around = between(0, 6.28)
  let upSin = 0
  let upCos = 1
  let aroundSin = 0
  let aroundCos = 1
  let away = EYE

  const turned = ([x, y, z]: Point): Point => {
    const sideX = x * aroundCos - z * aroundSin
    const depth = x * aroundSin + z * aroundCos

    return [sideX, y * upCos + depth * upSin, depth * upCos - y * upSin]
  }

  const placed = ([x, y, z]: Point): readonly [number, number] => {
    const scale = lens / Math.max(0.3, away - z)

    return [width / 2 + x * scale, height * 0.5 + y * scale]
  }

  const drawGem = (
    canvas: Canvas,
    faces: Gem,
    middle: Point,
    size: number,
    spin: number,
    color: Color,
    dim: number,
  ): void => {
    const sin = Math.sin(spin)
    const cos = Math.cos(spin)
    const spun = ([x, y, z]: Point): Point => [x * cos - z * sin, y, x * sin + z * cos]
    const bright = mix(color, WHITE, 0.55)
    const move = (point: Point): Point => {
      const [x, y, z] = spun(point)

      return turned([middle[0] + x * size, middle[1] + y * size, middle[2] + z * size])
    }

    for (const face of faces) {
      const normal = turned(spun(face.normal))
      const center = move(face.middle)

      // A side turned away from the eye is hidden by those in front.
      if (-center[0] * normal[0] - center[1] * normal[1] + (away - center[2]) * normal[2] <= 0) {
        continue
      }

      const corners = face.points.map(point => placed(move(point)))
      const lit = Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2])
      const shine = lit ** 14
      const shade = mix(color, WHITE, Math.min(1, shine * 1.2))
      const level = dim * (45 + 150 * lit + 60 * shine)
      const left = Math.min(...corners.map(point => point[0]))
      const right = Math.max(...corners.map(point => point[0]))
      const first = Math.ceil(left)
      const count = Math.max(0, Math.floor(right) - first + 1)
      const tops = new Array<number>(count).fill(Infinity)
      const bottoms = new Array<number>(count).fill(-Infinity)

      // Walks each edge once, and keeps the highest and lowest dot by column.
      for (const [at, one] of corners.entries()) {
        const other = corners[(at + 1) % corners.length]!
        const [from, to] = one[0] <= other[0] ? [one, other] : [other, one]
        const slope = to[0] === from[0] ? 0 : (to[1] - from[1]) / (to[0] - from[0])

        for (let column = Math.ceil(from[0]); column <= to[0]; column += 1) {
          const edge = from[1] + (column - from[0]) * slope
          const place = column - first

          if (edge < tops[place]!) {
            tops[place] = edge
          }

          if (edge > bottoms[place]!) {
            bottoms[place] = edge
          }
        }
      }

      for (let place = 0; place < count; place += 1) {
        canvas.wipe(first + place, tops[place]!, bottoms[place]!)
        canvas.column(first + place, tops[place]!, bottoms[place]!, level, shade)
      }

      for (const [at, from] of corners.entries()) {
        canvas.line(from, corners[(at + 1) % corners.length]!, dim * 250, bright)
      }
    }
  }

  return {
    step: (seconds, energy) => {
      turn += seconds * (0.3 + 1.3 * energy)
      time += seconds * (1 + energy)
      around += seconds * (0.13 + 0.3 * energy)
      burst = burst < 0 || burst > 1 ? -1 : burst + seconds / 2.4

      for (const spark of sparks) {
        spark.y -= spark.speed * seconds * (1 + 2.6 * energy)
        spark.angle += seconds * 0.12 * (1 + 2 * energy)

        if (spark.y < -1.4) {
          spark.y = FLOOR
        }
      }
    },
    draw: canvas => {
      // Mostly seen from a little above; now and then from below.
      const up = 0.24 + 0.52 * Math.sin(time * 0.11)
      upSin = Math.sin(up)
      upCos = Math.cos(up)
      aroundSin = Math.sin(around)
      aroundCos = Math.cos(around)
      away = EYE * (1.02 - 0.24 * Math.sin(time * 0.083))

      const float = Math.sin(time * 0.6) * 0.05
      const element = time / ELEMENT_SECONDS
      const color = mix(
        ELEMENTS[Math.floor(element) % 4]!,
        ELEMENTS[(Math.floor(element) + 1) % 4]!,
        Math.max(0, (element % 1) * 3 - 2),
      )

      const drawFloor = (): void => {
        const at = (angle: number, out: number): readonly [number, number] =>
          placed(turned([Math.cos(angle) * out, FLOOR, Math.sin(angle) * out]))

        for (const [out, level] of [[0.62, 215], [1.28, 165], [1.4, 215]] as const) {
          for (let piece = 0; piece < 40; piece += 1) {
            canvas.line(at((piece / 40) * 6.2832, out), at(((piece + 1) / 40) * 6.2832, out), level, color)
          }
        }

        // A six-pointed star, turning the other way.
        for (let point = 0; point < 6; point += 1) {
          const angle = (point / 6) * 6.2832 - time * 0.12
          canvas.line(at(angle, 1.28), at(angle + 2.0944, 1.28), 125, color)
        }
      }

      type Thing = { far: number; draw: () => void }
      const things: Thing[] = [
        {
          far: turned([0, 0, 0])[2],
          draw: () => drawGem(canvas, GEM, [0, float, 0], 1, turn, color, 1),
        },
        ...shards.map((shard, at): Thing => {
          const angle = shard.angle + turn * 0.35
          const middle: Point = [
            Math.cos(angle) * 1.28,
            shard.y + Math.sin(time * 0.9 + at) * 0.06,
            Math.sin(angle) * 1.28,
          ]
          const far = turned(middle)[2]

          return {
            far,
            draw: () => drawGem(canvas, SHARD, middle, shard.size, turn * 1.6 + shard.turn, ELEMENTS[at % 4]!, 0.72 + 0.2 * far),
          }
        }),
      ]

      const drawSparks = (isFront: boolean): void => {
        for (const { angle, out, y, beat } of sparks) {
          const [x, toY, z] = turned([Math.cos(angle) * out, y, Math.sin(angle) * out])

          if (z > 0 !== isFront) {
            continue
          }

          const glint = 0.5 + 0.5 * Math.sin(time * 3 + beat)
          const [dotX, dotY] = placed([x, toY, z])
          canvas.plot(dotX, dotY, (80 + 175 * glint) * (0.75 + 0.15 * z), glint > 0.8 ? WHITE : color)

          if (glint > 0.94 && Math.abs(x) > 0.45) {
            canvas.line([dotX - 2, dotY], [dotX + 2, dotY], 220, WHITE)
            canvas.line([dotX, dotY - 2], [dotX, dotY + 2], 220, WHITE)
          }
        }
      }

      // Seen from below, the circle is nearer than all that floats over it.
      if (up >= 0) {
        drawFloor()
      }

      drawSparks(false)

      for (const thing of things.sort((one, two) => one.far - two.far)) {
        thing.draw()
      }

      drawSparks(true)

      if (up < 0) {
        drawFloor()
      }

      if (burst >= 0) {
        for (let dot = 0; dot < 260; dot += 1) {
          const angle = (dot / 260) * Math.PI * 2
          const out = (0.3 + burst * 2.8) * (dot % 2 === 0 ? 1 : 0.94)
          const point = turned([Math.cos(angle) * out, 0, Math.sin(angle) * out])

          if (point[2] < away - 0.4) {
            const [x, y] = placed(point)
            canvas.plot(x, y, 255 * (1 - burst), dot % 4 < 2 ? WHITE : color)
          }
        }
      }
    },
    // A ring of light goes out from the crystal.
    celebrate: () => {
      burst = 0
    },
  }
}
