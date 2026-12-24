import { hue } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'

const RINGS = 26
const SIDES = 18
// The tunnel's length, in rings' distance.
const GAP = 0.34

export const createWormhole: CreateSaver = (width, height) => {
  const lens = Math.max(width * 0.3, height * 0.55)
  const motes = Array.from({ length: 150 }, () => ({
    far: between(0.2, RINGS * GAP),
    angle: between(0, 6.28),
    out: between(0.55, 0.97),
  }))
  let time = between(0, 60)
  let gone = 0
  let speed = 1
  let pulse = -1

  // Where the tunnel's middle is, so far ahead: it snakes about.
  const bendOf = (far: number): readonly [number, number] => {
    const at = gone + far

    return [
      (Math.sin(at * 0.33) - Math.sin(gone * 0.33)) * 0.95 + far * 0.12 * Math.sin(time * 0.21),
      (Math.cos(at * 0.27) - Math.cos(gone * 0.27)) * 0.7 + far * 0.08 * Math.cos(time * 0.17),
    ]
  }

  return {
    step: (seconds, energy) => {
      speed = 0.95 + 2.6 * energy
      time += seconds
      gone += speed * seconds

      if (pulse >= 0) {
        pulse -= seconds * 7
      }

      for (const mote of motes) {
        mote.far -= speed * seconds * 1.5

        if (mote.far < 0.15) {
          mote.far += RINGS * GAP
        }
      }
    },
    draw: canvas => {
      const middleX = width / 2
      const middleY = height / 2
      const shift = (gone / GAP) % 1
      let last: (readonly [number, number])[] | undefined

      for (let ringAt = RINGS; ringAt >= 1; ringAt -= 1) {
        const far = (ringAt - shift) * GAP + 0.06
        const [bendX, bendY] = bendOf(far)
        const id = Math.floor(gone / GAP) + ringAt
        const wobble = 1 + 0.07 * Math.sin(id * 0.9 + time * 2)
        const near = 1 - far / (RINGS * GAP)
        const isPulse = pulse >= 0 && Math.abs(far - pulse) < 0.7
        const level = isPulse ? 255 : 30 + 225 * near ** 1.7
        const points = Array.from({ length: SIDES }, (_, side): readonly [number, number] => {
          const angle = (side / SIDES) * Math.PI * 2 + id * 0.12 + time * 0.25

          return [
            middleX + ((Math.cos(angle) * wobble + bendX) / far) * lens,
            middleY + ((Math.sin(angle) * wobble + bendY) / far) * lens,
          ]
        })

        for (const [side, point] of points.entries()) {
          const color = isPulse ? ([255, 255, 255] as const) : hue(id * 0.018 + side * 0.012 + time * 0.03)
          canvas.line(point, points[(side + 1) % SIDES]!, level, color)

          // Every third seam runs on down the tunnel, so it twists.
          if (last !== undefined && side % 3 === 0) {
            canvas.line(point, last[side]!, level * 0.75, color)
          }
        }

        last = points
      }

      for (const { far, angle, out } of motes) {
        // Farther off they would only blur the tunnel's end.
        if (far > 3.6) {
          continue
        }

        const place = (at: number): readonly [number, number] => {
          const [bendX, bendY] = bendOf(at)

          return [
            middleX + ((Math.cos(angle + at * 0.4) * out + bendX) / at) * lens,
            middleY + ((Math.sin(angle + at * 0.4) * out + bendY) / at) * lens,
          ]
        }
        canvas.line(place(far), place(far + 0.05 + speed * 0.05), 255 - 55 * far, [240, 245, 255])
      }
    },
    // A wave of light runs up the tunnel.
    celebrate: () => {
      pulse = RINGS * GAP
    },
  }
}
