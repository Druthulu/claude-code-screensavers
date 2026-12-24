import { expect, test } from 'claude-code/testing'

import { createDrive, CURB, LANE, pointOn } from '../hooks/savers/citymap'
import type { Building, Drive } from '../hooks/savers/citymap'

const newBuilding = (): Building => ({
  long: 11 + Math.random() * 9,
  deep: 12 + Math.random() * 8,
  tall: 20,
  key: 'a',
  color: [255, 255, 255],
  seed: 1,
})

// Whether anything stands on the street ahead, as far as we can see.
const isBlocked = ({ street, along, boxes }: Drive): boolean => {
  const [ax, az] = pointOn(street, along, -CURB + 0.1)
  const [bx, bz] = pointOn(street, along + 140, CURB - 0.1)

  return boxes.some(
    ({ x0, x1, z0, z1 }) =>
      x1 > Math.min(ax, bx) && x0 < Math.max(ax, bx) && z1 > Math.min(az, bz) && z0 < Math.max(az, bz),
  )
}

for (const energy of [0, 1]) {
  test(`the drive turns now and then and never hits a building, energy ${energy}`, () => {
    const { drive, step } = createDrive(newBuilding)
    let turns = 0
    let closest = Infinity
    let sharpest = 0
    let most = 0
    let last = drive.street
    let blocked = 0
    let ranRed = 0
    let stops = 0
    let stood = 0
    let longest = 0
    let nearestCar = Infinity
    let hardest = 0
    const minutes = 40

    for (let frame = 0; frame < minutes * 60 * 10; frame += 1) {
      const { facing, speed } = drive
      step(0.1, energy)
      turns += drive.street === last ? 0 : 1
      const change = Math.abs(Math.atan2(Math.sin(drive.facing - facing), Math.cos(drive.facing - facing)))
      sharpest = Math.max(sharpest, change)
      last = drive.street
      most = Math.max(most, drive.boxes.length)

      hardest = Math.max(hardest, (speed - drive.speed) / 0.1)
      const { along, street } = drive
      ranRed += street.crossings.some(one => one.isRed && Math.abs(one.at - along) < CURB) ? 1 : 0
      stood = drive.speed < 0.3 ? stood + 0.1 : 0
      stops += stood > 0.95 && stood < 1.05 ? 1 : 0
      longest = Math.max(longest, stood)

      for (const car of drive.cars) {
        const [x, z] = pointOn(car.street, car.along, car.way * LANE)
        nearestCar = Math.min(nearestCar, Math.hypot(x - drive.x, z - drive.z))
      }

      if (frame % 10 === 0 && isBlocked(drive)) {
        blocked += 1
      }

      for (const { x0, x1, z0, z1 } of drive.boxes) {
        const far = Math.hypot(
          Math.max(x0 - drive.x, drive.x - x1, 0),
          Math.max(z0 - drive.z, drive.z - z1, 0),
        )
        closest = Math.min(closest, far)
      }
    }

    // Some turns, but far fewer than there are crossings.
    expect(turns >= 3).toBe(true)
    expect(turns <= minutes * (energy === 0 ? 3 : 6)).toBe(true)
    expect(blocked).toBe(0)
    // A stop now and then, never for long, never through red or into a car.
    expect(ranRed).toBe(0)
    expect(stops >= 2).toBe(true)
    expect(stops <= turns).toBe(true)
    expect(longest < 20).toBe(true)
    expect(nearestCar > 3).toBe(true)
    expect(hardest < 25).toBe(true)
    // Buildings keep off the road, and the view never jumps.
    expect(closest > 2.5).toBe(true)
    expect(sharpest < 0.25).toBe(true)
    // What is behind us is let go.
    expect(most < 260).toBe(true)
  })
}
