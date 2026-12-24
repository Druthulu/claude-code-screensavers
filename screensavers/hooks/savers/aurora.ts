import { createCanvas } from '../canvas'
import type { Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles } from '../shapes'

// From the bright lower edge of a curtain to its faint top.
const BANDS: readonly (readonly Color[])[] = [
  [[150, 255, 170], [70, 245, 140], [60, 200, 190], [130, 110, 255], [200, 80, 230]],
  [[120, 255, 210], [50, 230, 190], [70, 160, 255], [150, 95, 255], [225, 80, 190]],
  [[190, 255, 150], [100, 240, 120], [50, 205, 160], [95, 130, 255], [170, 85, 240]],
]
const HILL: Color = [95, 115, 150]
const TREE: Color = [70, 120, 95]

export const createAurora: CreateSaver = (width, height) => {
  const twinkle = createTwinkles(Math.min(130, Math.round(width / 3)), width, height * 0.8)
  const phases = BANDS.map(() => between(0, 60))
  let time = between(0, 60)
  let flare = 0
  let strength = 1

  // Hills and pines never move: drawn once, and laid over the sky.
  const land = createCanvas(width / 2, height / 4)
  const shift = between(0, 100)

  for (let x = 0; x < width; x += 1) {
    const at = x + shift
    const top =
      height *
      (0.83 - 0.075 * Math.sin(at * 0.013) - 0.05 * Math.abs(Math.sin(at * 0.031)) - 0.015 * Math.sin(at * 0.11))
    land.wipe(x, top, height)
    land.column(x, top, top + 1, 170, HILL)

    if (x % 3 === 0) {
      land.plot(x, top + between(4, height * 0.16), 70, HILL)
    }
  }

  for (let tree = 0; tree < width / 13; tree += 1) {
    const x = Math.round(between(0, width))
    const tall = between(0.08, 0.17) * height

    for (let down = 0; down < tall; down += 1) {
      const half = ((down % 6) / 6 + 0.35) * (down / tall) * tall * 0.32
      const y = height - tall + down

      for (let side = -Math.round(half); side <= half; side += 1) {
        land.wipe(x + side, y, y)
        land.plot(x + side, y, 80 + 60 * (1 - down / tall), TREE)
      }
    }
  }

  return {
    step: (seconds, energy) => {
      time += seconds * (0.8 + 1.9 * energy)
      flare = Math.max(0, flare - seconds / 5)
      strength = 0.85 + 0.25 * energy + 0.5 * flare
    },
    draw: canvas => {
      for (const [band, colors] of BANDS.entries()) {
        const at = time * (0.32 + band * 0.07) + phases[band]!
        const base = height * (0.66 - band * 0.13)

        // Every other column of dots alone, so the stars show through.
        for (let x = band % 2; x < width; x += 2) {
          const along = x / width
          const foot =
            base +
            height *
              (0.09 * Math.sin(along * 5.1 + at * 0.6) +
                0.05 * Math.sin(along * 11.3 - at * 0.9) +
                0.018 * Math.sin(along * 34 + at * 1.7))
          const fold = 0.5 + 0.5 * Math.sin(along * 16 + at * 1.1 + 2 * Math.sin(along * 6 - at * 0.4))
          const ray = 0.72 + 0.28 * Math.sin(x * 0.9 + at * 3 + band * 2)
          const glow = (0.25 + 0.75 * fold) * ray * strength
          const tall = height * (0.16 + 0.26 * fold) * (0.8 + 0.4 * flare)

          for (let part = 0; part < 5; part += 1) {
            const level = 235 * glow * (1 - part * 0.185)

            if (level > 16) {
              canvas.column(
                x,
                foot - (tall * (part + 1)) / 5,
                foot - (tall * part) / 5,
                level,
                flare > 0.1 && part > 2 ? [255, 70, 110] : colors[part]!,
              )
            }
          }
        }
      }

      twinkle(canvas, time)
      canvas.paste(land)
    },
    // The sky flares, red at the top.
    celebrate: () => {
      flare = 1
    },
  }
}
