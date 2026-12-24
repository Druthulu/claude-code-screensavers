import { hue } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'

type Mote = {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  turn: number
}

const STREAMS = 6
const MOST_MOTES = 2200
// Seconds between two motes of one stream, at rest.
const GAP = 0.0075

export const createFlurry: CreateSaver = (width, height) => {
  let motes: Mote[] = []
  let time = between(0, 100)
  let owed = 0
  const reach = Math.min(height * 0.46, width * 0.3)

  const headOf = (stream: number, at: number): [number, number] => {
    const angle = at * 0.9 + (stream / STREAMS) * Math.PI * 2
    const out = reach * (0.55 + 0.45 * Math.sin(at * 0.63 + stream * 1.9))
    const centerX = width * (0.5 + 0.16 * Math.sin(at * 0.21))
    const centerY = height * (0.5 + 0.1 * Math.sin(at * 0.33))

    return [
      centerX + Math.cos(angle) * out * 1.6,
      centerY + Math.sin(angle * 1.15) * out,
    ]
  }

  return {
    step: (seconds, energy) => {
      const pace = seconds * (0.8 + 1.7 * energy)
      const before = time
      time += pace
      owed += (seconds * (1 + 0.8 * energy)) / GAP
      const born = Math.floor(owed)
      owed -= born

      for (let one = 0; one < born; one += 1) {
        const at = before + ((one + 1) / born) * pace

        for (let stream = 0; stream < STREAMS; stream += 1) {
          const [x, y] = headOf(stream, at)
          const [nextX, nextY] = headOf(stream, at + 0.05)
          motes.push({
            x,
            y,
            // Thrown on along the stream's path, a little spread.
            vx: (nextX - x) * 11 + between(-0.16, 0.16) * reach,
            vy: (nextY - y) * 11 + between(-0.16, 0.16) * reach,
            age: 0,
            life: between(0.9, 3.4),
            turn: at * 0.045 + stream * 0.13,
          })
        }
      }

      const centerX = width * (0.5 + 0.16 * Math.sin(time * 0.21))
      const centerY = height * (0.5 + 0.1 * Math.sin(time * 0.33))

      for (const mote of motes) {
        mote.age += pace
        mote.vx += (centerX - mote.x) * 1.5 * pace
        mote.vy += (centerY - mote.y) * 1.5 * pace
        mote.x += mote.vx * pace
        mote.y += mote.vy * pace
      }

      motes = motes.filter(mote => mote.age < mote.life).slice(-MOST_MOTES)
    },
    draw: canvas => {
      for (const mote of motes) {
        const young = (1 - mote.age / mote.life) ** 0.8
        const color = hue(mote.turn + (1 - young) * 0.12)
        canvas.plot(mote.x, mote.y, 60 + 195 * young, color)

        if (young > 0.62) {
          canvas.plot(mote.x + 1, mote.y, 60 + 195 * young, color)
          canvas.plot(mote.x, mote.y + 1, 60 + 195 * young, color)
        }
      }
    },
  }
}
