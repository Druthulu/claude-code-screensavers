import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { spread, wipeDisc } from '../shapes'

type Mote = { out: number; angle: number; lift: number; level: number }

const MOTES = 1900
const STARS = 130
const HOLE = 0.2
const EDGE = 1.05
const JET_SECONDS = 4
// From the white-hot inside of the disk to its dull red rim.
const HEAT: readonly Color[] = [
  [255, 250, 235],
  [255, 236, 190],
  [255, 214, 130],
  [255, 184, 84],
  [255, 148, 58],
  [255, 112, 48],
  [235, 82, 48],
  [190, 60, 60],
]
const JET: Color = [150, 190, 255]
const STAR: Color = [215, 228, 255]

export const createBlackhole: CreateSaver = (width, height) => {
  const reach = Math.min(width * 0.44, height * 0.95)
  const newMote = (out: number): Mote => ({
    out,
    angle: between(0, Math.PI * 2),
    lift: spread() * 0.012,
    level: between(130, 255),
  })
  const motes = Array.from({ length: MOTES }, () => newMote(HOLE * 1.35 + (EDGE - HOLE * 1.35) * Math.random() ** 1.35))
  const stars = Array.from({ length: STARS }, () => ({
    x: between(-1.3, 1.3) * (width / 2 / reach),
    y: between(-1.2, 1.2) * (height / 2 / reach),
    level: between(70, 200),
  }))
  // A star caught by the hole: it falls in pulled out into a thread.
  let caught = { out: 1.5, angle: between(0, 6), wait: 3 }
  let time = between(0, 50)
  let jet = 0

  return {
    step: (seconds, energy) => {
      const pace = seconds * (1 + 2.2 * energy)
      time += seconds * (1 + energy)
      jet = Math.max(0, jet - seconds / JET_SECONDS)

      for (const mote of motes) {
        // Kepler's law: the closer in, the faster around.
        mote.angle += (pace * 0.16) / (mote.out * Math.sqrt(mote.out))
        mote.out -= (pace * 0.012) / mote.out

        if (mote.out < HOLE * 1.25) {
          Object.assign(mote, newMote(between(0.8, EDGE)))
        }
      }

      for (const star of stars) {
        star.x -= pace * 0.008

        if (star.x * reach < -width / 2 - 20) {
          star.x += (width + 40) / reach
        }
      }

      caught.wait -= seconds * (1 + 2 * energy)

      if (caught.wait < 0) {
        caught.angle += (pace * 0.2) / (caught.out * Math.sqrt(caught.out))
        caught.out -= (pace * 0.06) / caught.out

        if (caught.out < HOLE) {
          caught = { out: 1.6, angle: between(0, 6), wait: between(4, 12) }
        }
      }
    },
    draw: canvas => {
      const middleX = width / 2
      const middleY = height / 2
      const tip = 0.2 + 0.09 * Math.sin(time * 0.13)
      const lean = 0.16 * Math.sin(time * 0.09)
      const leanSin = Math.sin(lean)
      const leanCos = Math.cos(lean)

      const plot = (x: number, y: number, level: number, color: Color, isWide: boolean): void => {
        const dotX = middleX + (x * leanCos - y * leanSin) * reach
        const dotY = middleY + (x * leanSin + y * leanCos) * reach
        canvas.plot(dotX, dotY, level, color)

        if (isWide) {
          canvas.plot(dotX + 1, dotY, level, color)
        }
      }

      // Light from behind is bent around the hole: each thing there is seen
      // pushed outward, and once more, fainter, on the other side.
      const bend = (
        x: number,
        y: number,
        pull: number,
        level: number,
        color: Color,
        isWide: boolean,
      ): void => {
        const far = Math.sqrt(x * x + y * y) + 0.0001
        const root = Math.sqrt(far * far + 4 * pull)
        const first = (far + root) / 2 / far
        const second = (far - root) / 2 / far
        plot(x * first, y * first, level, color, isWide)

        if (-second * far > HOLE * 0.98) {
          plot(x * second, y * second, level * 0.55, color, false)
        }
      }

      for (const star of stars) {
        bend(star.x, star.y, 0.055, star.level, STAR, false)
      }

      const drawMote = (mote: Mote, isBehind: boolean): void => {
        const depth = Math.sin(mote.angle) * mote.out

        if (depth > 0 !== isBehind) {
          return
        }

        const x = Math.cos(mote.angle) * mote.out
        const y = -depth * tip + mote.lift
        const heat = Math.min(7, Math.max(0, ((mote.out - HOLE * 1.2) / (EDGE - HOLE)) * 8)) | 0
        // The side turning toward us shines brighter.
        const level = mote.level * (0.8 - 0.36 * (x / mote.out)) * (1.35 - 0.55 * mote.out)

        if (isBehind) {
          bend(x, y, 0.105 * (depth / (depth + 0.12)), level, HEAT[heat]!, mote.out < 0.6)
        } else {
          plot(x, y, level, HEAT[heat]!, mote.out < 0.6)
        }
      }

      for (const mote of motes) {
        drawMote(mote, true)
      }

      wipeDisc(canvas, middleX, middleY, HOLE * reach * 0.97)

      // The last orbit light can keep: a thin bright ring.
      const dots = Math.min(420, Math.ceil(HOLE * reach * 7))

      for (let dot = 0; dot < dots; dot += 1) {
        const angle = (dot / dots) * Math.PI * 2
        const x = Math.cos(angle) * HOLE * 1.02
        plot(x, Math.sin(angle) * HOLE * 1.02, 200 - 260 * x, HEAT[1]!, false)
      }

      for (const mote of motes) {
        drawMote(mote, false)
      }

      if (caught.wait < 0) {
        for (let part = 0; part < 46; part += 1) {
          const back = part * (0.004 + 0.02 / caught.out)
          const out = caught.out + back * 0.32
          const x = Math.cos(caught.angle - back) * out
          const depth = Math.sin(caught.angle - back) * out
          plot(x, -depth * tip - 0.02, 255 - part * 4.5, part < 5 ? STAR : HEAT[2]!, part < 9)
        }
      }

      if (jet > 0) {
        const long = Math.min(1, (1 - jet) * 4) * 1.2

        for (let dot = 0; dot < 420; dot += 1) {
          const out = Math.random()
          const side = spread() * 0.02 * (1 + out * 3)
          const y = (HOLE + out * long) * (dot % 2 === 0 ? 1 : -1)
          plot(side, y, 255 * Math.min(1, jet * 2.5) * (1 - out * 0.8), JET, out < 0.4)
        }
      }
    },
    // The hole has fed: jets shoot from its poles.
    celebrate: () => {
      jet = 1
    },
  }
}
