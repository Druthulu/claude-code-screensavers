import type { Canvas, Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'
import { createTwinkles, mix, ring, wipeDisc } from '../shapes'

type Planet = {
  // From the middle to the edge of the picture, 0 to 1.
  out: number
  size: number
  speed: number
  colors: readonly [Color, Color]
  bands: number
  hasRings?: true
  moons: number
  angle: number
}

type Comet = { x: number; y: number; vx: number; vy: number; wait: number }

const SUN: readonly [Color, Color, Color] = [
  [255, 252, 225],
  [255, 216, 110],
  [255, 160, 60],
]
const ICE: Color = [185, 230, 255]
const ROCK: Color = [170, 155, 135]
const PLANETS: readonly Omit<Planet, 'angle'>[] = [
  { out: 0.2, size: 0.016, speed: 1.55, colors: [[200, 180, 160], [150, 130, 115]], bands: 0, moons: 0 },
  { out: 0.29, size: 0.027, speed: 1.12, colors: [[255, 225, 165], [235, 185, 115]], bands: 3, moons: 0 },
  { out: 0.4, size: 0.031, speed: 0.86, colors: [[85, 160, 255], [95, 220, 130]], bands: 5, moons: 1 },
  { out: 0.5, size: 0.022, speed: 0.68, colors: [[255, 125, 80], [215, 85, 55]], bands: 2, moons: 0 },
  { out: 0.72, size: 0.07, speed: 0.36, colors: [[255, 215, 170], [215, 145, 95]], bands: 7, moons: 3 },
  { out: 0.92, size: 0.053, speed: 0.24, colors: [[255, 232, 175], [225, 190, 125]], bands: 6, hasRings: true, moons: 1 },
  { out: 1.1, size: 0.04, speed: 0.16, colors: [[150, 240, 240], [115, 205, 235]], bands: 2, moons: 0 },
  { out: 1.24, size: 0.038, speed: 0.11, colors: [[95, 130, 255], [70, 95, 225]], bands: 3, moons: 1 },
]

// A ball lit from the sun's side, with bands that turn.
const drawBall = (
  canvas: Canvas,
  x: number,
  y: number,
  radius: number,
  toSun: readonly [number, number, number],
  { colors, bands }: Pick<Planet, 'colors' | 'bands'>,
  turn: number,
): void => {
  const reach = Math.max(1, radius)

  for (let side = -Math.floor(reach); side <= reach; side += 1) {
    const tall = Math.sqrt(reach * reach - side * side)

    for (let down = -Math.floor(tall); down <= tall; down += 1) {
      const nx = side / reach
      const ny = down / reach
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
      const lit = nx * toSun[0] + ny * toSun[1] + nz * toSun[2]
      const isBand =
        bands > 0 && Math.sin((ny + 0.12 * Math.sin(nx * 5 + turn)) * bands * 2.4) > 0.25
      canvas.plot(x + side, y + down, 78 + 177 * Math.max(0, lit), colors[isBand ? 1 : 0])
    }
  }
}

export const createPlanets: CreateSaver = (width, height) => {
  const reach = Math.min(width * 0.42, height * 1.05)
  const planets = PLANETS.map((planet): Planet => ({ ...planet, angle: between(0, 6.28) }))
  const rocks = Array.from({ length: 150 }, () => ({
    out: 0.605 + between(-0.03, 0.03),
    angle: between(0, 6.28),
    level: between(60, 150),
  }))
  const twinkle = createTwinkles(90, width, height)
  const newComet = (wait: number): Comet => {
    const way = pick([1, -1])

    return {
      x: way === 1 ? -20 : width + 20,
      y: between(0, height * 0.7),
      vx: way * between(0.1, 0.2) * width,
      vy: between(-0.02, 0.09) * height,
      wait,
    }
  }
  let comets = [newComet(between(2, 8))]
  let time = between(0, 60)

  return {
    step: (seconds, energy) => {
      const pace = seconds * (1 + 2.5 * energy)
      time += pace

      for (const planet of planets) {
        planet.angle += planet.speed * pace * 0.42
      }

      for (const rock of rocks) {
        rock.angle += pace * 0.2
      }

      for (const comet of comets) {
        comet.wait -= seconds * (1 + 2 * energy)

        if (comet.wait < 0) {
          comet.x += comet.vx * seconds
          comet.y += comet.vy * seconds
        }
      }

      comets = comets.filter(
        ({ x, y }) => x > -60 && x < width + 60 && y < height + 60 && y > -60,
      )

      if (comets.length === 0) {
        comets.push(newComet(between(6, 18)))
      }
    },
    draw: canvas => {
      const middleX = width / 2
      const middleY = height / 2
      // The whole system tips slowly, never quite flat.
      const tip = 0.34 + 0.13 * Math.sin(time * 0.05)
      const placed = planets.map(planet => {
        const depth = Math.sin(planet.angle)

        return {
          planet,
          depth,
          x: middleX + Math.cos(planet.angle) * planet.out * reach,
          y: middleY + depth * planet.out * reach * tip,
          radius: planet.size * 1.4 * reach * (1 + 0.16 * depth * planet.out),
        }
      })
      twinkle(canvas, time)

      for (const { out } of planets) {
        ring(canvas, middleX, middleY, out * reach, 58, [120, 150, 210], tip)
      }

      for (const { out, angle, level } of rocks) {
        canvas.plot(
          middleX + Math.cos(angle) * out * reach,
          middleY + Math.sin(angle) * out * reach * tip,
          level,
          ROCK,
        )
      }

      const drawPlanet = ({ planet, depth, x, y, radius }: (typeof placed)[number]): void => {
        const toSun = [
          -Math.cos(planet.angle) * 0.92,
          -depth * tip,
          -depth * 0.75 + 0.18,
        ] as const

        const drawRings = (isFront: boolean): void => {
          for (const size of [1.75, 2.15]) {
            for (let dot = 0; dot < 80; dot += 1) {
              const angle = (dot / 80) * Math.PI * 2

              if (Math.sin(angle) > 0 === isFront) {
                canvas.plot(
                  x + Math.cos(angle) * radius * size,
                  y + Math.sin(angle) * radius * size * (tip + 0.08) + Math.cos(angle) * radius * 0.35,
                  size === 1.75 ? 225 : 150,
                  planet.colors[0],
                )
              }
            }
          }
        }

        if (planet.hasRings === true) {
          drawRings(false)
        }

        // Hides what is behind it.
        wipeDisc(canvas, x, y, radius)
        drawBall(canvas, x, y, radius, toSun, planet, time * 0.8)

        if (planet.hasRings === true) {
          drawRings(true)
        }

        for (let moon = 0; moon < planet.moons; moon += 1) {
          const angle = time * (1.5 - moon * 0.35) + moon * 2.1
          const out = radius * (1.7 + moon * 0.55) + 2
          canvas.plot(x + Math.cos(angle) * out, y + Math.sin(angle) * out * tip, 225, [230, 230, 235])
          canvas.plot(x + Math.cos(angle) * out + 1, y + Math.sin(angle) * out * tip, 225, [230, 230, 235])
        }
      }

      for (const place of placed.filter(({ depth }) => depth <= 0)) {
        drawPlanet(place)
      }

      const sun = reach * 0.095

      for (let side = -Math.ceil(sun); side <= sun; side += 1) {
        const tall = Math.sqrt(Math.max(0, sun * sun - side * side))
        const near = Math.abs(side) / sun
        canvas.column(middleX + side, middleY - tall, middleY + tall, 255 - 40 * near, mix(SUN[0], SUN[1], near))
      }

      for (let flame = 0; flame < 44; flame += 1) {
        const angle = (flame / 44) * Math.PI * 2
        const long = sun * (1.12 + 0.55 * Math.abs(Math.sin(angle * 5 + time * 0.9) * Math.sin(angle * 3 - time * 0.6)))
        canvas.line(
          [middleX + Math.cos(angle) * sun * 0.95, middleY + Math.sin(angle) * sun * 0.95],
          [middleX + Math.cos(angle) * long, middleY + Math.sin(angle) * long],
          190,
          SUN[flame % 3 === 0 ? 1 : 2],
        )
      }

      for (const place of placed.filter(({ depth }) => depth > 0)) {
        drawPlanet(place)
      }

      for (const comet of comets) {
        if (comet.wait >= 0) {
          continue
        }

        // A comet's tail points away from the sun, not behind it.
        const dx = comet.x - middleX
        const dy = comet.y - middleY
        const far = Math.sqrt(dx * dx + dy * dy) + 1
        const long = Math.min(70, (reach * reach * 0.09) / far + 14)

        for (let hair = -2; hair <= 2; hair += 1) {
          canvas.line(
            [comet.x, comet.y],
            [
              comet.x + (dx / far) * long - (dy / far) * hair * 2.6,
              comet.y + (dy / far) * long + (dx / far) * hair * 2.6,
            ],
            235,
            ICE,
            25,
          )
        }

        canvas.plot(comet.x + 1, comet.y, 255, SUN[0])
        canvas.plot(comet.x, comet.y + 1, 255, SUN[0])
      }
    },
    // A shower of comets.
    celebrate: () => {
      comets.push(...Array.from({ length: 6 }, (_, at) => newComet(at * 0.45)))
    },
  }
}
