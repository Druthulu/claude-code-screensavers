import type { Color } from '../canvas'
import { pick } from '../saver'
import type { CreateSaver } from '../saver'

type Way = readonly [x: number, y: number]

// East, south, west and north: the next one is always a turn to the right.
const WAYS: readonly Way[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
const SIZE = 17
const BRICK_ROWS = 6
const BRICKS = 2.5
// Floor dots to a square's side, and how many squares ahead they are drawn.
const TILES = 5
const REACH = 5
const FADE_SECONDS = 0.9
const BRICK: Color = [255, 125, 85]
const FLOOR: Color = [255, 220, 130]
const CEILING: Color = [140, 175, 255]

// True where there is wall. Rooms sit on odd squares, each way between two
// carved open by a walk that backs up when it is stuck.
const carve = (): boolean[] => {
  const walls = Array.from({ length: SIZE * SIZE }, () => true)
  const path: Way[] = [[1, 1]]
  walls[SIZE + 1] = false

  for (let at = path.at(-1); at !== undefined; at = path.at(-1)) {
    const [x, y] = at
    const open = WAYS.filter(([dx, dy]) => {
      const toX = x + dx * 2
      const toY = y + dy * 2

      return toX > 0 && toY > 0 && toX < SIZE && toY < SIZE && walls[toY * SIZE + toX]
    })
    const [first, ...rest] = open

    if (first === undefined) {
      path.pop()
      continue
    }

    const [dx, dy] = pick([first, ...rest])
    walls[(y + dy) * SIZE + x + dx] = false
    walls[(y + dy * 2) * SIZE + x + dx * 2] = false
    path.push([x + dx * 2, y + dy * 2])
  }

  return walls
}

export const createMaze: CreateSaver = (width, height) => {
  let walls = carve()
  let x = 1
  let y = 1
  let way = 0
  // The way it faces, in quarter turns; it runs past 4 rather than wrapping.
  let facing = 0
  let walked = 0
  let glow = 0
  let isLeaving = false
  const near = new Float32Array(width)

  const isWall = (atX: number, atY: number): boolean =>
    walls[atY * SIZE + atX] ?? true

  const isOpen = (turn: number): boolean => {
    const [dx, dy] = WAYS[(((way + turn) % 4) + 4) % 4] ?? [0, 0]

    return !isWall(x + dx, y + dy)
  }

  // Keeps a hand on the right wall, as the original did.
  const choose = (): void => {
    const turn = [1, 0, -1, 2].find(isOpen) ?? 0
    way = (((way + turn) % 4) + 4) % 4
    facing += turn
  }

  let seen = 0
  choose()
  seen = facing

  return {
    step: (seconds, energy) => {
      const pace = seconds * (1 + 1.7 * energy)
      glow = isLeaving
        ? Math.max(0, glow - seconds / FADE_SECONDS)
        : Math.min(1, glow + seconds / FADE_SECONDS)

      if (isLeaving && glow <= 0) {
        walls = carve()
        x = 1
        y = 1
        walked = 0
        isLeaving = false
        choose()
        seen = facing
      }

      const turning = facing - seen

      if (Math.abs(turning) > 0.001) {
        seen += Math.sign(turning) * Math.min(Math.abs(turning), pace * 1.5)

        return
      }

      seen = facing
      walked += pace * 1.5

      if (walked < 1) {
        return
      }

      const [dx, dy] = WAYS[way] ?? [0, 0]
      walked = 0
      x += dx
      y += dy
      choose()

      // The far corner is the way out: on to a new maze.
      if (x === SIZE - 2 && y === SIZE - 2) {
        isLeaving = true
      }
    },
    draw: canvas => {
      const angle = (seen * Math.PI) / 2
      const lookX = Math.cos(angle)
      const lookY = Math.sin(angle)
      const [dx, dy] = WAYS[way] ?? [0, 0]
      // The eye is a little behind the middle of its square, to see more.
      const eyeX = x + 0.5 + dx * walked - lookX * 0.3
      const eyeY = y + 0.5 + dy * walked - lookY * 0.3
      const wide = Math.min(1.05, width / height / 2)
      const lens = width / (2 * wide)
      let last = { plane: -1, side: -1, along: 0, top: 0, bottom: 0, far: 0 }

      for (let column = 0; column < width; column += 1) {
        const lean = (2 * (column + 0.5)) / width - 1
        const rayX = lookX - lookY * wide * lean
        const rayY = lookY + lookX * wide * lean
        const perX = Math.abs(1 / rayX)
        const perY = Math.abs(1 / rayY)
        let atX = Math.floor(eyeX)
        let atY = Math.floor(eyeY)
        let nextX = rayX < 0 ? (eyeX - atX) * perX : (atX + 1 - eyeX) * perX
        let nextY = rayY < 0 ? (eyeY - atY) * perY : (atY + 1 - eyeY) * perY
        let side = 0

        for (let hops = 0; hops < SIZE * 2; hops += 1) {
          if (nextX < nextY) {
            nextX += perX
            atX += Math.sign(rayX)
            side = 0
          } else {
            nextY += perY
            atY += Math.sign(rayY)
            side = 1
          }

          if (isWall(atX, atY)) {
            break
          }
        }

        const far = Math.max(0.05, side === 0 ? nextX - perX : nextY - perY)
        const along = side === 0 ? eyeY + far * rayY : eyeX + far * rayX
        const plane = (side === 0 ? atX : atY) * 2 + ((side === 0 ? rayX : rayY) > 0 ? 1 : 0)
        const tall = lens / far
        const top = height / 2 - tall / 2
        const bottom = height / 2 + tall / 2
        const isSame = column > 0 && last.side === side && last.plane === plane
        const level = glow * (side === 0 ? 1 : 0.78) * Math.min(245, 40 + 300 / (1 + far * 0.75))
        near[column] = far

        if (isSame) {
          canvas.column(column, Math.min(last.top, top), Math.max(last.top, top), level, BRICK)
          canvas.column(column, Math.min(last.bottom, bottom), Math.max(last.bottom, bottom), level, BRICK)
        } else if (column > 0) {
          // A corner: drawn at the height of whichever wall is nearer.
          const edge = last.far < far ? last : { top, bottom }
          canvas.column(column, edge.top, edge.bottom, level, BRICK)
        }

        const course = tall / BRICK_ROWS

        // The mortar alone, so the text in front stays easy to read; far
        // walls leave it out before the lines run together.
        if (isSame && course > 4.5) {
          for (let row = 0; row < BRICK_ROWS; row += 1) {
            // A hair down, so that the row at eye level stays on one line.
            const from = top + row * course + 0.01
            const shift = (row % 2) * 0.5

            if (row > 0) {
              canvas.plot(column, from, level * 0.6, BRICK)
            }

            if (Math.floor(along * BRICKS + shift) !== Math.floor(last.along * BRICKS + shift)) {
              canvas.column(column, from, from + course, level * 0.6, BRICK)
            }
          }
        }

        last = { plane, side, along, top, bottom, far }
      }

      // The floor and ceiling are dots on a grid, five to a square, looked for
      // in the box of squares in front of the eye alone.
      const spanX = [eyeX, eyeX + (lookX - lookY * wide) * REACH, eyeX + (lookX + lookY * wide) * REACH]
      const spanY = [eyeY, eyeY + (lookY + lookX * wide) * REACH, eyeY + (lookY - lookX * wide) * REACH]
      const [lowX, highX] = [Math.max(0, Math.min(...spanX)), Math.min(SIZE, Math.max(...spanX))]
      const [lowY, highY] = [Math.max(0, Math.min(...spanY)), Math.min(SIZE, Math.max(...spanY))]

      for (let gridY = Math.ceil(lowY * TILES); gridY <= highY * TILES; gridY += 1) {
        const atY = gridY / TILES - eyeY

        for (let gridX = Math.ceil(lowX * TILES); gridX <= highX * TILES; gridX += 1) {
          const atX = gridX / TILES - eyeX
          const far = atX * lookX + atY * lookY

          if (far < 0.3) {
            continue
          }

          const column = (width / 2 + ((atY * lookX - atX * lookY) / far) * lens) | 0

          if (column < 0 || column >= width || far > near[column]!) {
            continue
          }

          const drop = lens / far / 2
          const level = (glow * 235) / (1 + far * 0.3)
          canvas.plot(column, height / 2 + drop, level, FLOOR)
          canvas.plot(column, height / 2 - drop, level * 0.75, CEILING)
        }
      }
    },
  }
}
