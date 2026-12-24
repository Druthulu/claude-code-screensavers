import type { Color } from '../canvas'
import { between, pick } from '../saver'
import type { CreateSaver } from '../saver'

type Dot = { x: number; y: number; z: number; level: number; color: Color }

type Kind = 'spiral' | 'barred' | 'ring' | 'oval' | 'nebula'

type Body = {
  dots: readonly Dot[]
  x: number
  y: number
  // How far ahead; it passes the eye at 0.
  far: number
  size: number
  spin: number
  turning: number
  tip: number
  lean: number
}

type Star = { x: number; y: number; far: number; color: Color }

const DOTS = 950
const BODIES = 12
const STARS = 110
const FARTHEST = 9
const NEAREST = 0.22
const WHITE: Color = [255, 255, 255]
const CORE: Color = [255, 228, 175]
// For each galaxy: its stars, its arms and the clouds in them.
const LOOKS: readonly [readonly [Color, Color, Color], ...(readonly [Color, Color, Color])[]] = [
  [[190, 215, 255], [90, 150, 255], [255, 90, 160]],
  [[235, 205, 255], [185, 105, 255], [80, 215, 255]],
  [[255, 225, 195], [255, 150, 75], [255, 85, 110]],
  [[200, 255, 235], [65, 220, 200], [165, 110, 255]],
  [[255, 215, 235], [255, 105, 190], [255, 190, 90]],
  [[220, 255, 205], [110, 225, 110], [70, 170, 255]],
]
const STAR_COLORS: readonly [Color, ...Color[]] = [
  WHITE,
  WHITE,
  [180, 208, 255],
  [255, 215, 160],
  [255, 170, 140],
]

const spread = (): number => Math.random() + Math.random() + Math.random() + Math.random() - 2

// The dots come in no order, so a galaxy far away draws only the first few.
const createDots = (kind: Kind, [stars, arms, clouds]: readonly [Color, Color, Color]): Dot[] => {
  const lumps = Array.from({ length: 7 }, () => ({
    x: spread() * 0.42,
    y: spread() * 0.42,
    z: spread() * 0.3,
    size: between(0.13, 0.3),
    color: pick([stars, arms, arms, clouds, clouds]),
  }))
  const armCount = pick([2, 2, 3])
  const twist = between(1.9, 2.9)

  return Array.from({ length: DOTS }, (): Dot => {
    const angle = between(0, Math.PI * 2)

    if (kind === 'nebula') {
      const lump = lumps[Math.floor(Math.random() * lumps.length)]!

      return {
        x: lump.x + spread() * lump.size,
        y: lump.y + spread() * lump.size,
        z: lump.z + spread() * lump.size,
        level: Math.random() < 0.06 ? 255 : between(70, 200),
        color: Math.random() < 0.06 ? WHITE : lump.color,
      }
    }

    if (kind === 'oval') {
      const out = Math.random() ** 1.9

      return {
        x: Math.cos(angle) * out,
        y: Math.sin(angle) * out * 0.65,
        z: spread() * 0.25 * (1 - out),
        level: 255 - 190 * out,
        color: out < 0.3 ? CORE : stars,
      }
    }

    if (Math.random() < 0.2) {
      const out = 0.2 * Math.random()

      return {
        x: Math.cos(angle) * out,
        y: Math.sin(angle) * out,
        z: spread() * 0.07,
        level: 255 - 450 * out,
        color: CORE,
      }
    }

    if (kind === 'ring') {
      const out = Math.random() < 0.3 ? between(0.15, 0.8) : 0.78 + spread() * 0.1

      return {
        x: Math.cos(angle) * out,
        y: Math.sin(angle) * out,
        z: spread() * 0.03,
        level: between(90, 240),
        color: pick([stars, arms, arms, clouds]),
      }
    }

    if (kind === 'barred' && Math.random() < 0.22) {
      return {
        x: between(-0.42, 0.42),
        y: spread() * 0.05,
        z: spread() * 0.04,
        level: between(150, 250),
        color: CORE,
      }
    }

    const start = kind === 'barred' ? 0.4 : 0.1
    const out = start + (1 - start) * Math.random()
    const arm = Math.floor(Math.random() * armCount) * ((Math.PI * 2) / armCount)
    const count = kind === 'barred' ? Math.floor(Math.random() * 2) * Math.PI : arm
    const turned = count - twist * Math.log(out / start) * (start > 0.2 ? 1.5 : 1) + spread() * 0.24

    return {
      x: Math.cos(turned) * out,
      y: Math.sin(turned) * out,
      z: spread() * 0.03,
      level: between(90, 235) * (1.15 - 0.45 * out),
      color: Math.random() < 0.25 ? clouds : Math.random() < 0.6 ? arms : stars,
    }
  })
}

export const createVoyage: CreateSaver = (width, height) => {
  const lens = height * 0.95
  const wide = Math.max(1, width / height / 1.4)
  const kinds: readonly [Kind, ...Kind[]] = [
    'spiral', 'spiral', 'spiral', 'barred', 'barred', 'ring', 'oval', 'nebula', 'nebula',
  ]
  // Shapes are worked out once and shared: a new one would drop a frame.
  const shapes = kinds.map((kind, at) => createDots(kind, LOOKS[at % LOOKS.length]!))
  let lastShape = Math.floor(between(0, shapes.length))
  let bearing = between(0, Math.PI * 2)
  let boost = 0
  let speed = 0.4

  const newBody = (far: number): Body => {
    lastShape = (lastShape + 1 + Math.floor(Math.random() * 3)) % shapes.length
    // Each comes in on another side than the last, and none head-on.
    bearing += 2.4 + between(-0.4, 0.4)

    return {
      dots: shapes[lastShape]!,
      x: Math.cos(bearing) * between(0.55, 1.35) * wide,
      y: Math.sin(bearing) * between(0.4, 0.85),
      far,
      size: between(0.28, 0.5),
      spin: between(0, Math.PI * 2),
      turning: between(0.18, 0.4) * (Math.random() < 0.5 ? -1 : 1),
      tip: between(0.35, 1.25),
      lean: between(0, Math.PI),
    }
  }

  const newStar = (far: number): Star => ({
    x: between(-1, 1) * wide * far * 0.8,
    y: between(-0.6, 0.6) * far,
    far,
    color: pick(STAR_COLORS),
  })

  let bodies = Array.from({ length: BODIES }, (_, at) =>
    newBody(0.8 + ((FARTHEST - 0.8) * (at + 1)) / BODIES),
  )
  let stars = Array.from({ length: STARS }, () => newStar(between(0.4, FARTHEST)))

  return {
    step: (seconds, energy) => {
      boost = Math.max(0, boost - seconds / 2.5)
      speed = 0.4 + 1 * energy + 4 * Math.min(1, boost * 1.5)

      for (const body of bodies) {
        body.far -= speed * seconds
        body.spin += body.turning * seconds * (1 + energy)
      }

      for (const star of stars) {
        star.far -= speed * seconds
      }

      bodies = bodies.map(body => (body.far < NEAREST ? newBody(FARTHEST) : body))
      stars = stars.map(star =>
        star.far < 0.15 || Math.abs(star.x / star.far) > wide || Math.abs(star.y / star.far) > 0.8
          ? newStar(between(FARTHEST * 0.6, FARTHEST))
          : star,
      )
    },
    draw: canvas => {
      const middleX = width / 2
      const middleY = height / 2

      for (const { x, y, far, color } of stars) {
        const level = 235 - 19 * far
        const back = far + speed * 0.07
        canvas.line(
          [middleX + (x / far) * lens, middleY + (y / far) * lens],
          [middleX + (x / back) * lens, middleY + (y / back) * lens],
          level,
          color,
        )
      }

      for (const body of bodies) {
        const centerX = middleX + (body.x / body.far) * lens
        const centerY = middleY + (body.y / body.far) * lens
        const radius = (body.size / body.far) * lens

        if (
          centerX < -radius * 1.4 || centerX > width + radius * 1.4 ||
          centerY < -radius * 1.4 || centerY > height + radius * 1.4
        ) {
          continue
        }

        const spinSin = Math.sin(body.spin)
        const spinCos = Math.cos(body.spin)
        const tipSin = Math.sin(body.tip)
        const tipCos = Math.cos(body.tip)
        const leanSin = Math.sin(body.lean)
        const leanCos = Math.cos(body.lean)
        // Spin, then tip, then lean, folded into one step for each dot.
        const xx = (spinCos * leanCos - spinSin * tipSin * leanSin) * radius
        const xy = (-spinSin * leanCos - spinCos * tipSin * leanSin) * radius
        const xz = tipCos * leanSin * radius
        const yx = (spinCos * leanSin + spinSin * tipSin * leanCos) * radius
        const yy = (-spinSin * leanSin + spinCos * tipSin * leanCos) * radius
        const yz = -tipCos * leanCos * radius
        // Comes out of the dark, and is brighter the nearer it is.
        const glow = Math.min(1, (FARTHEST - body.far) / 1.5) * (1.1 - 0.05 * body.far)
        const count = Math.min(DOTS, Math.round(18 + radius * radius * 0.95))
        const isBig = radius > 34

        for (let at = 0; at < count; at += 1) {
          const dot = body.dots[at]!
          const dotX = centerX + dot.x * xx + dot.y * xy + dot.z * xz
          const dotY = centerY + dot.x * yx + dot.y * yy + dot.z * yz
          canvas.plot(dotX, dotY, dot.level * glow, dot.color)

          if (isBig) {
            canvas.plot(dotX + 1, dotY, dot.level * glow, dot.color)
          }
        }
      }
    },
    // A short jump through hyperspace.
    celebrate: () => {
      boost = 1
    },
  }
}
