import { dotBit } from '../canvas'
import type { Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

type Node = readonly [x: number, y: number, z: number]

type Pipe = { id: number; node: Node; way: Node; at: number; color: Color }

const WAYS: readonly [Node, ...Node[]] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]
const COLORS: readonly [Color, ...Color[]] = [
  [255, 90, 80],
  [90, 160, 255],
  [90, 235, 130],
  [255, 210, 90],
  [200, 125, 255],
  [255, 150, 70],
  [110, 235, 235],
  [225, 225, 235],
]
// Dots between two crossings, and how far the eye is from the front ones.
const GAP = 17
const EYE = 130
const LAYERS = 5
const RADIUS = 3.1
const JOINT = 5.4
const GROWING = 3
const FADE_SECONDS = 1.6
// Where the light comes from: up, left and in front.
const LIGHT = [-0.42, -0.58, 0.7] as const

export const createPipes: CreateSaver = (width, height) => {
  const columns = width / 2
  const size = columns * (height / 4)
  const across = Math.ceil(width / GAP) + 2
  const down = Math.ceil(height / GAP) + 2
  const nodes = across * down * LAYERS

  // The picture so far: pipes only ever get added to it.
  const masks = new Uint8Array(size)
  const light = new Uint8Array(size)
  const depths = new Float32Array(size)
  const owners = new Uint32Array(size)
  const colors: Color[] = Array.from({ length: size }, () => COLORS[0])
  const order = Float32Array.from({ length: size }, Math.random)
  let taken = new Set<string>()
  let pipes: Pipe[] = []
  let fading = 0
  let lastId = 0

  const isFree = ([x, y, z]: Node): boolean =>
    x >= 0 && y >= 0 && z >= 0 && x < across && y < down && z < LAYERS &&
    !taken.has(`${x},${y},${z}`)

  const add = (one: Node, two: Node): Node => [
    one[0] + two[0],
    one[1] + two[1],
    one[2] + two[2],
  ]

  const stampBall = ([x, y, z]: Node, thickness: number, { id, color }: Pipe): void => {
    const depth = z * GAP
    const scale = EYE / (EYE + depth)
    const centerX = width / 2 + (x - (across - 1) / 2) * GAP * scale
    const centerY = height / 2 + (y - (down - 1) / 2) * GAP * scale
    const radius = thickness * scale

    for (let dotY = Math.floor(centerY - radius); dotY <= centerY + radius; dotY += 1) {
      for (let dotX = Math.floor(centerX - radius); dotX <= centerX + radius; dotX += 1) {
        const isIn =
          dotX >= 0 && dotY >= 0 && dotX < width && dotY < height &&
          (dotX - centerX) ** 2 + (dotY - centerY) ** 2 <= radius * radius

        if (!isIn) {
          continue
        }

        const cell = (dotY >> 2) * columns + (dotX >> 1)
        const isEmpty = masks[cell] === 0
        // One pipe never hides itself; of two, the nearer hides the other.
        const isOther = !isEmpty && owners[cell] !== id

        if (isOther && (depths[cell] ?? 0) < depth - 6) {
          continue
        }

        if (isEmpty || (isOther && (depths[cell] ?? 0) > depth + 6)) {
          masks[cell] = 0
          light[cell] = 0
        }

        // Lit as the middle of the cell is, so a pipe looks round.
        const sideX = ((dotX >> 1) * 2 + 0.5 - centerX) / radius
        const sideY = ((dotY >> 2) * 4 + 1.5 - centerY) / radius
        const front = Math.sqrt(Math.max(0, 1 - sideX * sideX - sideY * sideY))
        const lit = Math.max(
          0,
          sideX * LIGHT[0] + sideY * LIGHT[1] + front * LIGHT[2],
        )
        const level = (60 + 195 * Math.min(1, lit) ** 1.6) * (0.45 + 0.55 * scale)
        masks[cell] = (masks[cell] ?? 0) | dotBit(dotX, dotY)
        depths[cell] = isEmpty || isOther ? depth : Math.min(depth, depths[cell] ?? depth)
        owners[cell] = id
        colors[cell] = color
        light[cell] = Math.max(light[cell] ?? 0, level)
      }
    }
  }

  const take = (node: Node): void => {
    taken.add(node.join(','))
  }

  const startPipe = (): Pipe | undefined => {
    for (let tries = 0; tries < 60; tries += 1) {
      const node: Node = [
        Math.floor(between(1, across - 1)),
        Math.floor(between(1, down - 1)),
        Math.floor(between(0, LAYERS)),
      ]
      const way = pick(WAYS)

      if (isFree(node) && isFree(add(node, way))) {
        lastId += 1
        const pipe = { id: lastId, node, way, at: 0, color: pick(COLORS) }
        take(node)
        take(add(node, way))
        stampBall(node, JOINT, pipe)

        return pipe
      }
    }

    return undefined
  }

  const grow = (pipe: Pipe, length: number): boolean => {
    const step = 1 / GAP

    for (let grown = 0; grown < length; grown += step) {
      pipe.at += step
      const [x, y, z] = pipe.node
      stampBall(
        [x + pipe.way[0] * pipe.at, y + pipe.way[1] * pipe.at, z + pipe.way[2] * pipe.at],
        RADIUS,
        pipe,
      )

      if (pipe.at < 1) {
        continue
      }

      pipe.node = add(pipe.node, pipe.way)
      pipe.at = 0
      const open = WAYS.filter(way => isFree(add(pipe.node, way)))
      const [first, ...rest] = open

      if (first === undefined) {
        stampBall(pipe.node, JOINT, pipe)

        return false
      }

      const isStraight = open.includes(pipe.way) && Math.random() < 0.68

      if (!isStraight) {
        const way = pick([first, ...rest])

        if (way !== pipe.way) {
          stampBall(pipe.node, JOINT, pipe)
          pipe.way = way
        }
      }

      take(add(pipe.node, pipe.way))
    }

    return true
  }

  return {
    step: (seconds, energy) => {
      if (fading > 0) {
        fading += seconds / FADE_SECONDS

        if (fading > 1) {
          masks.fill(0)
          light.fill(0)
          taken = new Set()
          pipes = []
          fading = 0
        }

        return
      }

      pipes = pipes.filter(pipe => grow(pipe, seconds * (3 + 9 * energy)))

      while (pipes.length < GROWING) {
        const pipe = startPipe()

        if (pipe === undefined) {
          break
        }

        pipes.push(pipe)
      }

      if (taken.size > nodes * 0.3 || pipes.length === 0) {
        fading = 0.001
      }
    },
    draw: canvas => {
      for (let cell = 0; cell < size; cell += 1) {
        const mask = masks[cell] ?? 0

        // A full screen dissolves cell by cell, as the original did.
        if (mask !== 0 && (order[cell] ?? 0) >= fading) {
          canvas.put(cell, mask, light[cell] ?? 0, colors[cell] ?? COLORS[0])
        }
      }
    },
  }
}
