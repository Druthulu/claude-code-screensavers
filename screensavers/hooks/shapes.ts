import type { Canvas, Color } from './canvas'

// Mostly near 0, and seldom past 2 either way.
export const spread = (): number =>
  Math.random() + Math.random() + Math.random() + Math.random() - 2

export const mix = (one: Color, two: Color, part: number): Color => [
  one[0] + (two[0] - one[0]) * part,
  one[1] + (two[1] - one[1]) * part,
  one[2] + (two[2] - one[2]) * part,
]

export const disc = (
  canvas: Canvas,
  x: number,
  y: number,
  radius: number,
  level: number,
  color: Color,
): void => {
  for (let side = -Math.floor(radius); side <= radius; side += 1) {
    const tall = Math.sqrt(radius * radius - side * side)
    canvas.column(x + side, y - tall, y + tall, level, color)
  }
}

export const wipeDisc = (canvas: Canvas, x: number, y: number, radius: number): void => {
  for (let side = -Math.floor(radius); side <= radius; side += 1) {
    const tall = Math.sqrt(radius * radius - side * side)
    canvas.wipe(x + side, y - tall, y + tall)
  }
}

export const ring = (
  canvas: Canvas,
  x: number,
  y: number,
  radius: number,
  level: number,
  color: Color,
  flat = 1,
): void => {
  const dots = Math.min(400, Math.max(6, Math.ceil(radius * 5)))

  for (let dot = 0; dot < dots; dot += 1) {
    const angle = (dot / dots) * Math.PI * 2
    canvas.plot(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * flat, level, color)
  }
}

// A small picture: a letter for each dot, its color by the letter.
export type Sprite = {
  readonly width: number
  readonly height: number
  readonly dots: readonly { x: number; y: number; color: Color }[]
}

export const sprite = (rows: readonly string[], colors: Readonly<Record<string, Color>>): Sprite => ({
  width: Math.max(...rows.map(row => row.length)),
  height: rows.length,
  dots: rows.flatMap((row, y) =>
    [...row].flatMap((letter, x) => {
      const color = colors[letter]

      return color === undefined ? [] : [{ x, y, color }]
    }),
  ),
})

export const drawSprite = (
  canvas: Canvas,
  picture: Sprite,
  left: number,
  top: number,
  isFlipped = false,
  level = 255,
): void => {
  const x0 = Math.round(left)
  const y0 = Math.round(top)

  for (const { x, y, color } of picture.dots) {
    canvas.plot(x0 + (isFlipped ? picture.width - 1 - x : x), y0 + y, level, color)
  }
}

// The same picture drawn bigger, a square for each dot.
export const drawScaled = (
  canvas: Canvas,
  picture: Sprite,
  left: number,
  top: number,
  scale: number,
  isFlipped = false,
  level = 255,
): void => {
  for (const { x, y, color } of picture.dots) {
    const from = Math.round(left + (isFlipped ? picture.width - 1 - x : x) * scale)
    const to = Math.max(from + 1, Math.round(left + ((isFlipped ? picture.width - 1 - x : x) + 1) * scale))

    for (let column = from; column < to; column += 1) {
      canvas.column(column, top + y * scale, top + (y + 1) * scale - 0.5, level, color)
    }
  }
}

// The same canvas, dimmed: what is drawn through it fades into the distance.
export type Faded = Canvas & { fade: number }

export const createFaded = (canvas: Canvas): Faded => {
  const faded: Faded = {
    ...canvas,
    fade: 1,
    plot: (x, y, level, color) => canvas.plot(x, y, level * faded.fade, color),
    line: (from, to, level, color, endLevel = level) =>
      canvas.line(from, to, level * faded.fade, color, endLevel * faded.fade),
    column: (x, top, bottom, level, color) => canvas.column(x, top, bottom, level * faded.fade, color),
  }

  return faded
}

// Stars that stay where they are and twinkle, in cells still empty alone.
export const createTwinkles = (
  count: number,
  width: number,
  height: number,
): ((canvas: Canvas, time: number) => void) => {
  const stars = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    beat: Math.random() * 6,
    level: 60 + Math.random() * 110,
  }))

  return (canvas, time) => {
    for (const { x, y, beat, level } of stars) {
      if (canvas.raw.masks[(y >> 2) * canvas.columns + (x >> 1)] !== 0) {
        continue
      }

      canvas.plot(x, y, level * (0.75 + 0.25 * Math.sin(time * 1.6 + beat)), [235, 240, 255])
    }
  }
}
