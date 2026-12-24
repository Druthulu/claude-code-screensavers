import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'

type Drop = { head: number; speed: number; length: number; wait: number }

const HEAD: Color = [205, 255, 220]
const TAIL: Color = [50, 255, 110]

// Half-width katakana, one cell wide each, with some digits among them.
const newCode = (): number =>
  Math.random() < 0.8
    ? 0xff66 + Math.floor(Math.random() * 56)
    : 0x30 + Math.floor(Math.random() * 10)

export const createMatrix: CreateSaver = (width, height) => {
  const columns = width / 2
  const rows = height / 4
  const codes = Uint16Array.from({ length: columns * rows }, newCode)
  const newDrop = (wait: number): Drop => ({
    head: -1,
    speed: between(5, 15),
    length: between(0.25, 0.8) * Math.max(12, rows),
    wait,
  })
  const drops = Array.from({ length: columns }, (): Drop => {
    const drop = newDrop(between(0, 9))

    return Math.random() < 0.35 ? { ...drop, head: between(0, rows), wait: 0 } : drop
  })

  return {
    step: (seconds, energy) => {
      const pace = seconds * (0.8 + 1.4 * energy)

      for (const [column, drop] of drops.entries()) {
        if (drop.wait > 0) {
          drop.wait -= seconds * (1 + 7 * energy)
        } else {
          drop.head += drop.speed * pace
        }

        if (drop.head - drop.length > rows) {
          drops[column] = newDrop(between(0.5, 9))
        }
      }

      for (let change = 0; change < codes.length * seconds * 0.4; change += 1) {
        codes[Math.floor(Math.random() * codes.length)] = newCode()
      }
    },
    draw: canvas => {
      for (const [column, drop] of drops.entries()) {
        const head = Math.floor(drop.head)
        const last = Math.max(0, Math.ceil(drop.head - drop.length))

        for (let row = Math.min(rows - 1, head); row >= last; row -= 1) {
          const cell = row * columns + column
          const age = (drop.head - row) / drop.length
          const isHead = row === head
          const level = isHead ? 255 : 55 + 190 * Math.max(0, 1 - age) ** 1.3
          canvas.glyph(cell, codes[cell] ?? 0x30, level, isHead ? HEAD : TAIL)
        }
      }
    },
  }
}
