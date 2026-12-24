// The streets of the 3D city and the drive through them. Lengths are in
// meters on a flat map; every street runs north, east, south or west.
import type { Color } from '../canvas'
import { between } from '../saver'

export type Building = {
  long: number
  deep: number
  tall: number
  key: string
  color: Color
  seed: number
}

export type Box = Building & { x0: number; x1: number; z0: number; z1: number }

export type Street = {
  x: number
  z: number
  // Which way it runs, in quarter turns to the right from north.
  turn: number
  // How far buildings stand along its left and its right side.
  ends: [number, number]
  crossings: Crossing[]
}

export type Crossing = {
  at: number
  // Where we go from it: left, straight on or right.
  way: -1 | 0 | 1
  left: Street
  right: Street
  // Whether we have red, for how much longer once we stand there, and
  // whether the cars of the side streets are on their way across.
  isRed: boolean
  wait: number
  isFlowing: boolean
}

export type Car = {
  street: Street
  along: number
  // With the street or against it.
  way: 1 | -1
  // How fast it likes to go, and how fast it goes now.
  speed: number
  now: number
  color: Color
  // The crossing it comes to from a side street.
  crossing?: Crossing
}

export type Drive = {
  boxes: Box[]
  cars: Car[]
  // Every street something of may be in view.
  streets: Street[]
  // Where we are, which way we look, in radians, and how fast we go.
  x: number
  z: number
  facing: number
  speed: number
  street: Street
  along: number
  // The turn we are in or about to take.
  signal: -1 | 0 | 1
}

// From the middle of a street to its buildings, and to the middle of a lane.
export const CURB = 7.6
export const LANE = 1.9
export const SEEN = 150
const DEEPEST = 20
// How far the side streets are built before we turn into one.
const STUB = 62
const RADIUS = { left: 11, right: 7 }
const TURN_SPEED = 8
// At least so many crossings go by between two turns.
const APART = 3
const TURN_CHANCE = 0.2
// The first turn comes early, to show that there are any.
const FIRST_TURN = 2
// Red lights are rare: so many crossings between two, and then by chance.
const STOPS_APART = 7
const STOP_CHANCE = 0.15
const FIRST_STOP = 3
// Where a car stops, from the middle of a crossing, and how hard it brakes.
const LINE = CURB + 4.6
const BRAKE = 4.5
const HARDEST = 9
const SIDE_SPEED = 9
const CARS: readonly Color[] = [
  [235, 90, 90],
  [100, 165, 255],
  [240, 220, 120],
  [220, 225, 235],
  [120, 215, 160],
]

const SIN = [0, 1, 0, -1]
const COS = [1, 0, -1, 0]

export const pointOn = (
  { x, z, turn }: Street,
  along: number,
  across: number,
): readonly [number, number] => [
  x + SIN[turn]! * along + COS[turn]! * across,
  z + COS[turn]! * along - SIN[turn]! * across,
]

export const createDrive = (
  newBuilding: () => Building,
): { drive: Drive; step: (seconds: number, energy: number) => void } => {
  const newStreet = (x: number, z: number, turn: number, start: number): Street => ({
    x,
    z,
    turn: ((turn % 4) + 4) % 4,
    ends: [start, start],
    crossings: [],
  })
  const first = newStreet(0, 0, 0, -20)
  const drive: Drive = {
    boxes: [],
    cars: [],
    streets: [first],
    x: LANE,
    z: 0,
    facing: 0,
    speed: 8,
    street: first,
    along: 0,
    signal: 0,
  }
  let sinceTurn = 0
  let isFirstTurn = true
  let sinceStop = 0
  let isFirstStop = true
  // How far through a turn we are, in radians, or -1 on a straight.
  let turned = -1
  let turning: Crossing | undefined

  // After a turn or two we may come back over ground that is built up. What
  // stands there from before makes way for the new street, far ahead of us.
  const clear = (street: Street, from: number, to: number, left: number, right: number): void => {
    const [ax, az] = pointOn(street, from, left)
    const [bx, bz] = pointOn(street, to, right)
    const x0 = Math.min(ax, bx)
    const x1 = Math.max(ax, bx)
    const z0 = Math.min(az, bz)
    const z1 = Math.max(az, bz)
    drive.boxes = drive.boxes.filter(
      box => box.x1 <= x0 + 0.01 || box.x0 >= x1 - 0.01 || box.z1 <= z0 + 0.01 || box.z0 >= z1 - 0.01,
    )
  }

  const addBox = (street: Street, side: number, at: number, building: Building): void => {
    const across = side === 0 ? -1 : 1
    const edges = [across * CURB, across * (CURB + building.deep)] as const
    clear(street, at, at + building.long, Math.min(...edges), Math.max(...edges))
    const [ax, az] = pointOn(street, at, across * CURB)
    const [bx, bz] = pointOn(street, at + building.long, across * (CURB + building.deep))
    drive.boxes.push({
      ...building,
      x0: Math.min(ax, bx),
      x1: Math.max(ax, bx),
      z0: Math.min(az, bz),
      z1: Math.max(az, bz),
    })
  }

  // Builds along both sides up to a point, and leaves the crossings open.
  const build = (street: Street, upTo: number): void => {
    const from = Math.min(...street.ends)

    if (from < upTo) {
      clear(street, from, upTo + DEEPEST, -CURB, CURB)
    }

    for (const side of [0, 1] as const) {
      while (street.ends[side] < upTo) {
        const at = street.ends[side] + between(0.6, 2.4)
        const building = newBuilding()
        const crossing = street.crossings.find(
          one => at < one.at + CURB && at + building.long > one.at - CURB,
        )

        if (crossing === undefined) {
          addBox(street, side, at, building)
          street.ends[side] = at + building.long
          continue
        }

        const room = crossing.at - CURB - at

        if (room >= 8) {
          // A corner building ends just where the crossing starts.
          addBox(street, side, at, { ...building, long: room })
        }

        street.ends[side] = crossing.at + CURB
      }
    }
  }

  const wayOn = (): Crossing['way'] => {
    sinceTurn += 1
    const isTurn = sinceTurn > APART && Math.random() < TURN_CHANCE

    if (!isTurn && !(isFirstTurn && sinceTurn === FIRST_TURN)) {
      return 0
    }

    sinceTurn = 0
    isFirstTurn = false

    return Math.random() < 0.5 ? -1 : 1
  }

  // We only ever stop where we go straight on.
  const isStop = (way: Crossing['way']): boolean => {
    sinceStop += 1
    const isRed =
      way === 0 &&
      (isFirstStop ? sinceStop >= FIRST_STOP : sinceStop > STOPS_APART && Math.random() < STOP_CHANCE)

    if (isRed) {
      sinceStop = 0
      isFirstStop = false
    }

    return isRed
  }

  const sideCar = (street: Street, along: number, crossing: Crossing): Car => ({
    street,
    along,
    way: -1,
    speed: SIDE_SPEED,
    now: 0,
    color: CARS[Math.floor(Math.random() * CARS.length)]!,
    crossing,
  })

  const addCrossing = (street: Street, at: number): void => {
    const [x, z] = pointOn(street, at, 0)
    // The corner buildings of this street stand on the side streets too.
    const left = newStreet(x, z, street.turn - 1, CURB + DEEPEST)
    const right = newStreet(x, z, street.turn + 1, CURB + DEEPEST)
    const way = wayOn()
    const crossing: Crossing = { at, way, left, right, isRed: isStop(way), wait: between(3.5, 6), isFlowing: false }
    street.crossings.push(crossing)
    build(left, STUB)
    build(right, STUB)
    drive.streets.push(left, right)

    for (const branch of [left, right]) {
      if (Math.random() < 0.65) {
        // Waits at the red light while we have green.
        drive.cars.push(sideCar(branch, LINE + 1.6, crossing))
      }
    }
  }

  const extend = (): void => {
    const { street, along } = drive

    for (;;) {
      const last = street.crossings.at(-1)
      const at = last === undefined
        ? Math.max(...street.ends, along) + CURB + between(12, 50)
        : last.at + between(75, 130)

      if ((last?.at ?? 0) > along + SEEN) {
        break
      }

      addCrossing(street, at)
    }

    build(street, along + SEEN)
  }

  const startOf = ({ at, way }: Crossing): number =>
    way === 1 ? at - LANE - RADIUS.right : at + LANE - RADIUS.left

  const place = (): void => {
    const { street } = drive
    const heading = (street.turn * Math.PI) / 2

    if (turning === undefined) {
      const [x, z] = pointOn(street, drive.along, LANE)
      Object.assign(drive, { x, z, facing: heading })

      return
    }

    // A quarter of a circle from our lane into the lane of the other street.
    const { way } = turning
    const radius = way === 1 ? RADIUS.right : RADIUS.left
    const along = startOf(turning) + Math.sin(turned) * radius
    const across = LANE + way * (1 - Math.cos(turned)) * radius
    const [x, z] = pointOn(street, along, across)
    Object.assign(drive, { x, z, facing: heading + way * turned })
  }

  // The fastest that still lets one stop in so much room.
  const brakingTo = (room: number): number => {
    const speed = Math.sqrt(2 * BRAKE * Math.max(0, room))

    return speed < 0.25 ? 0 : speed
  }

  // How far a car may go on: to a line it has to wait at, or the car before it.
  const roomFor = (car: Car): number => {
    let room = Infinity
    const stopAt = (line: number): void => {
      const far = (line - car.along) * car.way

      // Past the line already, it clears the crossing.
      if (far > -0.8) {
        room = Math.min(room, far)
      }
    }

    if (car.crossing !== undefined) {
      if (!car.crossing.isFlowing) {
        stopAt(LINE + 1.6)
      }
    } else {
      for (const one of car.street.crossings) {
        // Those that come toward us also let us turn left before them.
        const isOurTurn =
          car.way === -1 && one.way === -1 && car.street === drive.street && one.at - drive.along < 45

        if (one.isRed || isOurTurn) {
          stopAt(one.at - car.way * LINE)
        }
      }
    }

    for (const other of drive.cars) {
      if (other !== car && other.street === car.street && other.way === car.way) {
        const gap = (other.along - car.along) * car.way

        if (gap > 0) {
          room = Math.min(room, gap - 7)
        }
      }
    }

    return room
  }

  // Side streets have green while we have red. They go once we are close
  // enough to see it, and in time to be across before we go on.
  const runLights = (seconds: number, stop: Crossing | undefined): void => {
    if (stop === undefined) {
      return
    }

    const far = stop.at - LINE - drive.along
    // There may be a few cars before us at the line.
    const isWaiting = drive.speed < 0.3 && far < 70
    const isEmpty = drive.cars.every(
      car => car.street !== drive.street || Math.abs(car.along - stop.at) > LINE - 1,
    )

    if (!stop.isFlowing && stop.wait > 2 && (far < 32 || isWaiting) && isEmpty) {
      stop.isFlowing = true

      for (const branch of [stop.left, stop.right]) {
        const last = Math.max(LINE, ...drive.cars.filter(car => car.street === branch).map(car => car.along))
        drive.cars.push(sideCar(branch, last + between(9, 14), stop))

        if (Math.random() < 0.5) {
          drive.cars.push(sideCar(branch, last + between(22, 28), stop))
        }
      }
    }

    if (isWaiting) {
      stop.wait -= seconds
    }

    if (stop.wait < 1.6) {
      stop.isFlowing = false
    }

    const isClear = drive.cars.every(
      car => car.crossing !== stop || car.along > LINE || car.along < -CURB - 3,
    )

    if (stop.wait <= 0 && isClear) {
      stop.isRed = false
    }
  }

  const moveCars = (seconds: number, energy: number): void => {
    const sin = Math.sin(drive.facing)
    const cos = Math.cos(drive.facing)

    for (const car of drive.cars) {
      const ahead = car.along - drive.along
      const isLead = car.street === drive.street && car.way === 1 && ahead > 0 && ahead < 14
      const cruise = car.speed * (car.way === 1 ? 1 + 0.9 * energy : 1)
      // One just ahead of us keeps ahead, as long as the road is open.
      const wanted = isLead ? Math.max(cruise, drive.speed + 1.5) : cruise
      const room = roomFor(car)
      car.now = Math.min(car.now + Math.max(-12, Math.min(4 + 6 * energy, (wanted - car.now) * 3)) * seconds, brakingTo(room))
      car.along += car.way * Math.min(car.now * seconds, Math.max(0, room))
    }

    drive.cars = drive.cars.filter(car => {
      const [x, z] = pointOn(car.street, car.along, car.way * LANE)
      const far = (x - drive.x) * sin + (z - drive.z) * cos

      return far > -9 && Math.hypot(x - drive.x, z - drive.z) < SEEN + 40
    })

    const moving = drive.cars.filter(car => car.crossing === undefined && car.street === drive.street).length

    if (turning === undefined && moving < 5) {
      const isLeadNear = drive.cars.some(car => car.street === drive.street && car.way === 1)
      const way = isLeadNear || Math.random() < 0.65 ? -1 : 1
      const along = drive.along + (way === 1 ? between(70, 120) : between(90, SEEN))
      const isTaken = drive.cars.some(
        car => car.street === drive.street && car.way === way && Math.abs(car.along - along) < 14,
      )

      // Not on top of another, nor in the middle of a crossing.
      if (isTaken || drive.street.crossings.some(one => Math.abs(one.at - along) < LINE + 6)) {
        return
      }

      drive.cars.push({
        street: drive.street,
        along,
        way,
        speed: way === 1 ? between(11, 15) : between(8, 14),
        now: 11,
        color: CARS[Math.floor(Math.random() * CARS.length)]!,
      })
    }
  }

  const step = (seconds: number, energy: number): void => {
    const next = drive.street.crossings.find(one => one.way !== 0 && startOf(one) >= drive.along - 0.01)
    const until = next === undefined ? Infinity : startOf(next) - drive.along
    drive.signal = turning?.way ?? (next !== undefined && until < 40 ? next.way : 0)
    const wanted = 7.5 + 17 * energy
    const before = drive.speed
    const eased = before + Math.max(-7, Math.min(6, (wanted - before) * 0.9)) * seconds
    const stop = turning === undefined
      ? drive.street.crossings.find(one => one.isRed && one.at - LINE > drive.along - 0.8)
      : undefined
    // Stops at the line, or behind whoever stands there already.
    const lead = Math.min(
      Infinity,
      ...drive.cars
        .filter(car => car.street === drive.street && car.way === 1 && car.along > drive.along)
        .map(car => car.along - 8 + car.now ** 2 / (2 * BRAKE)),
    )
    const room = Math.min(turning === undefined ? lead : Infinity, stop === undefined ? Infinity : stop.at - LINE) - drive.along
    // Slow enough for the corner by the time we are there, and never harder on
    // the brake than a passenger would like.
    const corner = turning === undefined ? Math.sqrt(TURN_SPEED ** 2 + 2 * BRAKE * until) : TURN_SPEED
    const most = Math.min(corner, brakingTo(room))
    drive.speed = room < 0.02 ? 0 : Math.max(Math.min(eased, most), before - HARDEST * seconds)
    runLights(seconds, stop)
    let left = Math.min(drive.speed * seconds, Math.max(0, room))

    if (turning === undefined && left >= until) {
      left -= until
      drive.along += until
      turning = next
      turned = 0
    }

    if (turning === undefined) {
      drive.along += left
    } else {
      const radius = turning.way === 1 ? RADIUS.right : RADIUS.left
      turned += left / radius

      if (turned >= Math.PI / 2) {
        if (drive.street.crossings.some(one => one.isRed)) {
          // We turned off before a red light: the next street gets it instead.
          isFirstStop = true
          sinceStop = FIRST_STOP - 1
        }

        drive.street = turning.way === 1 ? turning.right : turning.left
        // The side streets we passed before are behind other buildings now.
        drive.streets = [turning.left, turning.right]
        drive.along = (turning.way === 1 ? radius + LANE : radius - LANE) + (turned - Math.PI / 2) * radius
        turning = undefined
        turned = -1
      }
    }

    place()
    extend()
    moveCars(seconds, energy)

    // What is well behind us, or far off to a side, is gone for good.
    const sin = Math.sin(drive.facing)
    const cos = Math.cos(drive.facing)
    const isKept = (x: number, z: number, behind: number): boolean => {
      const dx = x - drive.x
      const dz = z - drive.z

      return dx * sin + dz * cos > -behind && Math.hypot(dx, dz) < SEEN + 90
    }
    drive.boxes = drive.boxes.filter(box => isKept((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2, 40))
    drive.streets = drive.streets.filter(
      one => one === drive.street || one === turning?.left || one === turning?.right || isKept(one.x, one.z, 30),
    )
    drive.street.crossings = drive.street.crossings.filter(one => one.at > drive.along - 40)
  }

  extend()
  place()

  return { drive, step }
}
