import type { Canvas } from './canvas'
import type { World } from './world'

// One running screensaver, made for a canvas of one size.
export type Saver = {
  // Moves on by `seconds`. `energy` is 0 at rest and 1 at full speed.
  step: (seconds: number, energy: number) => void
  draw: (canvas: Canvas) => void
  // Claude finished a piece of work.
  celebrate?: () => void
}

// `width` and `height` are in dots.
export type CreateSaver = (width: number, height: number, world: World) => Saver

export const between = (low: number, high: number): number =>
  low + Math.random() * (high - low)

export const pick = <T>(list: readonly [T, ...T[]]): T =>
  list[Math.floor(Math.random() * list.length)] ?? list[0]

// A point that drifts inside the canvas and bounces off its edges.
export type Bouncer = { x: number; y: number; vx: number; vy: number }

export const createBouncer = (width: number, height: number): Bouncer => ({
  x: between(0, width),
  y: between(0, height),
  vx: between(0.1, 0.24) * width * (Math.random() < 0.5 ? -1 : 1),
  vy: between(0.14, 0.32) * height * (Math.random() < 0.5 ? -1 : 1),
})

export const bounce = (
  point: Bouncer,
  width: number,
  height: number,
  seconds: number,
): void => {
  point.x += point.vx * seconds
  point.y += point.vy * seconds

  // As in the originals, a corner leaves an edge at a new speed.
  if (point.x < 0 || point.x > width - 1) {
    point.vx = between(0.1, 0.24) * width * (point.x < 0 ? 1 : -1)
    point.x = Math.min(width - 1, Math.max(0, point.x))
  }

  if (point.y < 0 || point.y > height - 1) {
    point.vy = between(0.14, 0.32) * height * (point.y < 0 ? 1 : -1)
    point.y = Math.min(height - 1, Math.max(0, point.y))
  }
}
