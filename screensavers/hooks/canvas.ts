// A grid of braille dots: each terminal cell is 2 dots wide and 4 tall, which
// makes a dot about square. A cell has one color, that of its brightest dot.
// No cell gets a background, so nothing shows between the words of a line.
//
// A mod's code runs many times slower than the same code in Node, and a frame
// has 40 ms, so the loops here do as little as they can for each dot.
import type { Palette } from '../types'

export type Color = readonly [red: number, green: number, blue: number]

export type Canvas = {
  readonly columns: number
  readonly rows: number
  readonly width: number
  readonly height: number
  clear: () => void
  plot: (x: number, y: number, level: number, color: Color) => void
  erase: (x: number, y: number) => void
  line: (
    from: readonly [number, number],
    to: readonly [number, number],
    level: number,
    color: Color,
    endLevel?: number,
  ) => void
  // A line of which only the dots above a limit are drawn, one limit to each
  // column of dots: what is nearer hides what is below its top.
  lineAbove: (
    from: readonly [number, number, ...number[]],
    to: readonly [number, number, ...number[]],
    level: number,
    color: Color,
    limits: Float32Array,
  ) => void
  // A run of dots straight down, from `top` to `bottom`.
  column: (x: number, top: number, bottom: number, level: number, color: Color) => void
  // Sets a whole cell: a braille mask, or a character of its own.
  put: (cell: number, mask: number, level: number, color: Color) => void
  glyph: (cell: number, code: number, level: number, color: Color) => void
  // Clears a run of dots straight down, so that what is behind is hidden.
  wipe: (x: number, top: number, bottom: number) => void
  // Lays another canvas of the same size on top of this one.
  paste: (layer: Canvas) => void
  // The cells themselves, for a drawing that fills most of them.
  readonly raw: {
    readonly masks: Uint8Array
    readonly light: Uint8Array
    readonly inks: Uint32Array
    readonly covers: Uint8Array
  }
  // A Raster's cells: base64 of [code point, foreground, background] triplets.
  cells: (palette: Palette) => string
}

// The terminal's own color: a blank cell in it is left unpainted.
const DEFAULT_COLOR = 0x01000000
const BLANK = 0x20
const BRAILLE = 0x2800
// The bit of each dot in a braille cell, by row and then column.
const DOTS = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80]

export const dotBit = (x: number, y: number): number =>
  DOTS[(y & 3) * 2 + (x & 1)] ?? 0

export const inkOf = (level: number, color: Color): number => {
  const part = level <= 0 ? 0 : level >= 255 ? 1 : level / 255

  return (
    ((color[0] * part) << 16) | (((color[1] * part) & 255) << 8) | (color[2] * part)
  )
}

// What a black and white photo makes of a color.
const greyOf = (ink: number): number => {
  const grey =
    ((ink >> 16) * 77 + ((ink >> 8) & 255) * 150 + (ink & 255) * 29) >> 8

  return (grey << 16) | (grey << 8) | grey
}

const HUES = 128
const WHEEL: readonly Color[] = Array.from({ length: HUES }, (_, step): Color => {
  const part = (shift: number): number => {
    const at = (step / HUES + shift) % 1
    const wave = Math.min(1, Math.max(0, Math.abs(at * 6 - 3) - 1))

    return Math.round(80 + 175 * wave)
  }

  return [part(0), part(2 / 3), part(1 / 3)]
})

// A bright color by its place on the wheel, where 1 is once around.
export const hue = (turn: number): Color =>
  WHEEL[Math.floor(turn * HUES) & (HUES - 1)]!

// The dots of a cell's column from one row down, and up to one row.
const LEFT = [0x01, 0x02, 0x04, 0x40]
const RIGHT = [0x08, 0x10, 0x20, 0x80]
const runOf = (side: number[], from: number, to: number): number =>
  side.slice(from, to + 1).reduce((mask, bit) => mask | bit, 0)
const RUNS = [LEFT, RIGHT].map(side =>
  [0, 1, 2, 3].map(from => [0, 1, 2, 3].map(to => runOf(side, from, to))),
)

export const createCanvas = (columns: number, rows: number): Canvas => {
  const size = columns * rows
  const width = columns * 2
  const height = rows * 4
  const masks = new Uint8Array(size)
  const codes = new Uint16Array(size)
  const light = new Uint8Array(size)
  const inks = new Uint32Array(size)
  // Cells of a layer that hide what they are pasted over.
  const covers = new Uint8Array(size)

  const plot: Canvas['plot'] = (x, y, level, color) => {
    if (!(x >= 0 && y >= 0 && x < width && y < height)) {
      return
    }

    const cell = (y >> 2) * columns + (x >> 1)
    masks[cell] = masks[cell]! | DOTS[((y & 3) << 1) | (x & 1)]!

    if (level > light[cell]!) {
      light[cell] = level > 255 ? 255 : level
      inks[cell] = inkOf(level, color)
    }
  }

  // One level all along, so the color is worked out once.
  const stroke = (
    x: number,
    y: number,
    stepX: number,
    stepY: number,
    steps: number,
    level: number,
    color: Color,
  ): void => {
    const ink = inkOf(level, color)
    const lit = level > 255 ? 255 : level < 0 ? 0 : level | 0

    for (let left = steps; left >= 0; left -= 1) {
      if (x >= 0 && y >= 0 && x < width && y < height) {
        const cell = (y >> 2) * columns + (x >> 1)
        masks[cell] = masks[cell]! | DOTS[((y & 3) << 1) | (x & 1)]!

        if (lit > light[cell]!) {
          light[cell] = lit
          inks[cell] = ink
        }
      }

      x += stepX
      y += stepY
    }
  }

  return {
    columns,
    rows,
    width,
    height,
    clear: () => {
      masks.fill(0)
      codes.fill(0)
      light.fill(0)
      inks.fill(0)
      covers.fill(0)
    },
    plot,
    erase: (x, y) => {
      if (x >= 0 && y >= 0 && x < width && y < height) {
        const cell = ((y | 0) >> 2) * columns + ((x | 0) >> 1)
        masks[cell] = (masks[cell] ?? 0) & ~dotBit(x | 0, y | 0)
      }
    },
    line: ([x0, y0], [x1, y1], level, color, endLevel = level) => {
      const steps = Math.min(
        2000,
        Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))),
      )
      const stepX = (x1 - x0) / steps
      const stepY = (y1 - y0) / steps

      if (endLevel === level) {
        stroke(x0, y0, stepX, stepY, steps, level, color)

        return
      }

      // A fading line is a few pieces, each of one level.
      const pieces = Math.min(5, steps)

      for (let piece = 0; piece < pieces; piece += 1) {
        const from = Math.floor((steps * piece) / pieces)
        const to = Math.floor((steps * (piece + 1)) / pieces)
        stroke(
          x0 + stepX * from,
          y0 + stepY * from,
          stepX,
          stepY,
          to - from,
          level + (endLevel - level) * (piece / pieces),
          color,
        )
      }
    },
    lineAbove: ([x0, y0], [x1, y1], level, color, limits) => {
      if ((x0 < 0 && x1 < 0) || (x0 >= width && x1 >= width) || (y0 < 0 && y1 < 0)) {
        return
      }

      const steps = Math.min(900, Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))))
      const stepX = (x1 - x0) / steps
      const stepY = (y1 - y0) / steps
      const ink = inkOf(level, color)
      const lit = level > 255 ? 255 : level < 0 ? 0 : level | 0
      let x = x0
      let y = y0

      for (let left = steps; left >= 0; left -= 1) {
        if (x >= 0 && x < width && y >= 0 && y < height && y <= limits[x | 0]!) {
          const cell = (y >> 2) * columns + (x >> 1)
          masks[cell] = masks[cell]! | DOTS[((y & 3) << 1) | (x & 1)]!

          if (lit > light[cell]!) {
            light[cell] = lit
            inks[cell] = ink
          }
        }

        x += stepX
        y += stepY
      }
    },
    column: (x, top, bottom, level, color) => {
      const from = Math.max(0, Math.floor(top))
      const to = Math.min(height - 1, Math.floor(bottom))

      if (!(x >= 0 && x < width) || from > to) {
        return
      }

      const runs = RUNS[x & 1]!
      const ink = inkOf(level, color)
      const lit = level > 255 ? 255 : level < 0 ? 0 : level | 0
      const last = to >> 2

      for (let row = from >> 2; row <= last; row += 1) {
        const cell = row * columns + (x >> 1)
        masks[cell] =
          masks[cell]! | runs[row === from >> 2 ? from & 3 : 0]![row === last ? to & 3 : 3]!

        if (lit > light[cell]!) {
          light[cell] = lit
          inks[cell] = ink
        }
      }
    },
    wipe: (x, top, bottom) => {
      const from = Math.max(0, Math.floor(top))
      const to = Math.min(height - 1, Math.floor(bottom))

      if (!(x >= 0 && x < width) || from > to) {
        return
      }

      const runs = RUNS[x & 1]!
      const last = to >> 2

      for (let row = from >> 2; row <= last; row += 1) {
        const cell = row * columns + (x >> 1)
        const run = runs[row === from >> 2 ? from & 3 : 0]![row === last ? to & 3 : 3]!
        masks[cell] = masks[cell]! & ~run

        if (run === runs[0]![3]) {
          covers[cell] = 1
        }

        if (masks[cell] === 0) {
          light[cell] = 0
        }
      }
    },
    paste: ({ raw }) => {
      for (let cell = 0; cell < size; cell += 1) {
        if (raw.covers[cell] !== 0) {
          masks[cell] = raw.masks[cell]!
          light[cell] = raw.light[cell]!
          inks[cell] = raw.inks[cell]!
        } else if (raw.masks[cell] !== 0) {
          masks[cell] = masks[cell]! | raw.masks[cell]!

          if (raw.light[cell]! > light[cell]!) {
            light[cell] = raw.light[cell]!
            inks[cell] = raw.inks[cell]!
          }
        }
      }
    },
    raw: { masks, light, inks, covers },
    put: (cell, mask, level, color) => {
      masks[cell] = mask
      light[cell] = level
      inks[cell] = inkOf(level, color)
    },
    glyph: (cell, code, level, color) => {
      codes[cell] = code
      light[cell] = level
      inks[cell] = inkOf(level, color)
    },
    cells: palette => {
      const words = new Uint32Array(size * 3)

      const isGrey = palette === 'grey'

      for (let cell = 0, word = 0; cell < size; cell += 1, word += 3) {
        const code = codes[cell]! || (masks[cell]! && BRAILLE + masks[cell]!)
        words[word + 2] = DEFAULT_COLOR

        if (code === 0) {
          words[word] = BLANK
          words[word + 1] = DEFAULT_COLOR
        } else {
          words[word] = code
          words[word + 1] = isGrey ? greyOf(inks[cell]!) : inks[cell]!
        }
      }

      const bytes = new Uint8Array(words.buffer) as Uint8Array & {
        toBase64: () => string
      }

      return bytes.toBase64()
    },
  }
}
