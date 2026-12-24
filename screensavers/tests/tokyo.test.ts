import { expect, test } from 'claude-code/testing'

import { createRoad, createRun, LANE, ROAD } from '../hooks/savers/touge'
import { createCanvas } from '../hooks/canvas'
import { createTokyodrift } from '../hooks/savers/tokyodrift'
import { createWorld } from '../hooks/world'
import { testDrawing } from './cells'

testDrawing(['tokyodrift'])

test('the back of the car is whole in every frame', () => {
  const canvas = createCanvas(120, 36)
  const saver = createTokyodrift(canvas.width, canvas.height, createWorld())
  const tail = (255 << 16) | (45 << 8) | 55
  const counts: number[] = []

  for (let frame = 0; frame < 500; frame += 1) {
    saver.step(0.04, frame > 250 ? 1 : 0)
    canvas.clear()
    saver.draw(canvas)
    // Below the middle there are no tail lights but our own.
    counts.push(canvas.raw.inks.slice(120 * 21).filter(ink => ink === tail).length)
  }

  // The road used to cut the bumper and its lights off every few meters.
  expect(Math.min(...counts) >= 3).toBe(true)
})

for (const energy of [0, 1]) {
  test(`the drift stays on the road and off the other cars, energy ${energy}`, () => {
    const road = createRoad()
    const { run, step } = createRun(road)
    let nearest = Infinity
    let widest = 0
    let slowest = Infinity
    let passed = 0
    let left = 0
    let right = 0
    let seen = new Set(run.cars)

    for (let frame = 0; frame < 20 * 60 * 10; frame += 1) {
      step(0.1, energy, frame % 400 < 35 ? 1 : 0)
      widest = Math.max(widest, Math.abs(run.across))
      slowest = Math.min(slowest, run.speed)
      left += run.slip < -0.3 ? 1 : 0
      right += run.slip > 0.3 ? 1 : 0

      for (const car of run.cars) {
        const along = car.at - run.at
        const beside = Math.abs(-car.way * LANE - run.across)

        // Side by side there has to be a lane between us.
        if (Math.abs(along) < 4.6) {
          nearest = Math.min(nearest, beside)
          passed += seen.has(car) ? 0 : 1
          seen.add(car)
        }
      }

      seen = new Set([...seen].filter(car => run.cars.includes(car)))
    }

    expect(passed > 60).toBe(true)
    expect(nearest > 2.6).toBe(true)
    expect(widest < ROAD - 1).toBe(true)
    expect(slowest > 4).toBe(true)
    // It slides both ways, and often.
    expect(left > 800 && right > 800).toBe(true)
  })
}
