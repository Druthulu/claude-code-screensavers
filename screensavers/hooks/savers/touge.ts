// A road that winds down a mountain, and the drive down it. Lengths are in
// meters. `at` is how far along the road, `across` how far right of its middle.
import type { Color } from '../canvas'
import { between } from '../saver'

export type RoadCar = {
  at: number
  // Our way, or toward us.
  way: 1 | -1
  speed: number
  color: Color
}

export type Run = {
  at: number
  across: number
  speed: number
  // How far the nose points into the bend, off the way the car travels, and
  // how far the front wheels are turned against it. In radians.
  slip: number
  steer: number
  cars: RoadCar[]
}

export type Road = {
  // Which way the road runs, in radians to the right of the city's middle.
  headingAt: (at: number) => number
  // How sharply it bends there: to the right above 0.
  bendAt: (at: number) => number
  placeAt: (at: number, across: number) => readonly [x: number, y: number, z: number]
}

// Half the road, and the middle of a lane. Traffic keeps to the left.
export const ROAD = 4.2
export const LANE = 2.1
export const SEEN = 240
const STEP = 2
const CARS: readonly Color[] = [
  [110, 170, 255],
  [245, 215, 110],
  [225, 230, 240],
  [130, 225, 165],
  [230, 130, 215],
]
// The bends: how wide each swings, in radians, and over how many meters.
const SWINGS = [
  [0.6, 47],
  [0.36, 29],
  [0.2, 17.3],
] as const

export const createRoad = (): Road => {
  const starts = SWINGS.map(() => between(0, 6.28))
  const dip = between(0, 6.28)
  // The road's middle and its way, each few meters, worked out as needed and
  // looked up after that: a frame asks for hundreds of places.
  const xs: number[] = []
  const ys: number[] = []
  const zs: number[] = []
  const ways: number[] = []
  const sins: number[] = []
  const coss: number[] = []

  const exactly = (at: number): number => {
    let sum = 0

    for (let one = 0; one < SWINGS.length; one += 1) {
      sum += SWINGS[one]![0] * Math.sin(at / SWINGS[one]![1] + starts[one]!)
    }

    return sum
  }

  const reach = (index: number): void => {
    for (let next = xs.length; next <= index; next += 1) {
      const at = next * STEP
      const halfway = exactly(at - STEP / 2)
      xs.push(next === 0 ? 0 : xs[next - 1]! + Math.sin(halfway) * STEP)
      zs.push(next === 0 ? 0 : zs[next - 1]! + Math.cos(halfway) * STEP)
      // Always downhill, steeper here and gentler there.
      ys.push(-0.075 * at - 1.3 * Math.sin(at / 38 + dip))
      const way = exactly(at)
      ways.push(way)
      sins.push(Math.sin(way))
      coss.push(Math.cos(way))
    }
  }

  return {
    headingAt: at => {
      const from = Math.max(0, at) / STEP
      const index = Math.floor(from)
      reach(index + 1)

      return ways[index]! + (ways[index + 1]! - ways[index]!) * (from - index)
    },
    bendAt: at => {
      let sum = 0

      for (let one = 0; one < SWINGS.length; one += 1) {
        const [wide, long] = SWINGS[one]!
        sum += (wide / long) * Math.cos(at / long + starts[one]!)
      }

      return sum
    },
    placeAt: (at, across) => {
      const from = Math.max(0, at) / STEP
      const index = Math.floor(from)
      const part = from - index
      reach(index + 1)
      const next = index + 1

      return [
        xs[index]! + (xs[next]! - xs[index]!) * part + (coss[index]! + (coss[next]! - coss[index]!) * part) * across,
        ys[index]! + (ys[next]! - ys[index]!) * part,
        zs[index]! + (zs[next]! - zs[index]!) * part - (sins[index]! + (sins[next]! - sins[index]!) * part) * across,
      ]
    },
  }
}

// How long it takes to gain so many meters on somebody, speeding up from one
// lead in speed to another.
const timeToPass = (meters: number, from: number, to: number): number => {
  const slowly = Math.max(0, from)
  const fast = Math.max(3, to)
  const speedingUp = Math.max(0, (fast - slowly) / 5)
  const gained = slowly * speedingUp + 2.5 * speedingUp * speedingUp

  return gained >= meters
    ? (Math.sqrt(slowly * slowly + 10 * meters) - slowly) / 5
    : speedingUp + (meters - gained) / fast
}

export const createRun = (road: Road): { run: Run; step: (seconds: number, energy: number, boost?: number) => void } => {
  const run: Run = { at: 20, across: -LANE, speed: 14, slip: 0, steer: 0, cars: [] }
  let untilOncoming = 2
  let untilSlow = 7

  const addCars = (seconds: number): void => {
    untilOncoming -= seconds
    untilSlow -= seconds
    const slow = run.cars.find(car => car.way === 1 && car.at > run.at - 8)
    const color = CARS[Math.floor(Math.random() * CARS.length)]!

    if (untilOncoming < 0) {
      untilOncoming = between(2.5, 7)

      // Nobody comes up the hill just as we pass someone.
      if (slow === undefined || slow.at - run.at > 90) {
        run.cars.push({ at: run.at + SEEN, way: -1, speed: between(9, 13), color })
      }
    }

    if (untilSlow < 0 && slow === undefined) {
      untilSlow = between(9, 18)
      run.cars.push({ at: run.at + between(130, 170), way: 1, speed: between(7, 9), color })
    }

    run.cars = run.cars.filter(car => car.at > run.at - 14 && car.at < run.at + SEEN + 30)
  }

  return {
    run,
    step: (seconds, energy, boost = 0) => {
      const bend = road.bendAt(run.at + 5)
      const sharp = Math.min(1, Math.abs(bend) / 0.035)
      let wanted = (14 + 15 * energy + 9 * boost) * (1 - 0.3 * sharp)

      // The line through the bend: to its inside, if the other lane is free.
      let across = -0.4 + 2.2 * Math.max(-1, Math.min(1, bend / 0.03))

      const nextOf = (way: 1 | -1, from: number): RoadCar | undefined =>
        run.cars
          .filter(car => car.way === way && car.at - run.at > from)
          .sort((one, two) => one.at - two.at)[0]
      const oncoming = nextOf(-1, -5)
      const slow = nextOf(1, -8)
      const untilMet = oncoming === undefined ? Infinity : (oncoming.at - run.at - 5) / (run.speed + oncoming.speed)

      if (untilMet < 2.4) {
        across = -LANE
      }

      if (slow !== undefined && slow.at - run.at < 62) {
        const gap = slow.at - run.at
        // Closes up gently, and hangs back a little if it got too near.
        const behind = slow.speed + Math.max(-4, (gap - 13) * 0.6)
        const isBeside = gap < 7
        const passing = timeToPass(gap + 11, run.speed - slow.speed, wanted * 0.85 - slow.speed)
        // Reckoned as if we were up to speed already, which is the worst case.
        const free = oncoming === undefined
          ? Infinity
          : (oncoming.at - run.at - 5) / (Math.max(run.speed, wanted) + oncoming.speed)

        if (isBeside && run.across > 0.4 || free > passing + 1.5) {
          across = LANE
          // Not up to its bumper before we are over in the other lane.
          if (run.across < 0.9) {
            wanted = Math.min(wanted, behind)
          }
        } else {
          across = -LANE
          wanted = Math.min(wanted, behind)
        }
      }

      run.speed += Math.max(-15, Math.min(7, (wanted - run.speed) * 2.2)) * seconds
      run.at += run.speed * seconds
      run.across += (across - run.across) * Math.min(1, 2.7 * seconds)

      // The tail comes out before the bend and swings over between two.
      const slip = Math.max(-0.74, Math.min(0.74, bend * 34)) * (0.8 + 0.25 * energy)
      run.slip += (slip - run.slip) * Math.min(1, 3.4 * seconds)
      run.steer += (-run.slip * 0.95 + bend * 5 - run.steer) * Math.min(1, 7 * seconds)

      for (const car of run.cars) {
        car.at += car.way * car.speed * seconds
      }

      addCars(seconds)
    },
  }
}
