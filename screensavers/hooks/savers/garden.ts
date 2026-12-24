import { createCanvas } from '../canvas'
import type { Canvas, Color } from '../canvas'
import { between } from '../saver'
import type { CreateSaver } from '../saver'
import { disc, drawSprite, mix, sprite, wipeDisc } from '../shapes'
import { bulkOf, chanceOf, choose, grownOf } from '../world'

export type Species =
  | 'tulip' | 'daisy' | 'sunflower' | 'lavender' | 'fern' | 'tomato'
  | 'rose' | 'corn' | 'tree' | 'mushroom' | 'pumpkin'

export type Plant = {
  key: string
  species: Species
  color: Color
  x: number
  base: number
  tall: number
  beat: number
}

type Bed = { x: number; end: number; base: number }

const GREEN: Color = [85, 200, 95]
const DARK_GREEN: Color = [60, 160, 100]
export const SOIL: Color = [165, 110, 75]
export const PLANK: Color = [215, 160, 100]
const YELLOW: Color = [255, 220, 80]
const WHITE: Color = [255, 255, 255]
export const WATER: Color = [120, 200, 255]
export const SUN: Color = [255, 225, 120]
export const CLOUD: Color = [205, 220, 240]
export const PETALS: readonly Color[] = [
  [255, 95, 115],
  [255, 150, 65],
  [255, 130, 205],
  [195, 125, 255],
  [255, 235, 235],
  [120, 165, 255],
  [255, 215, 90],
]
const ANY_SPECIES: readonly Species[] = [
  'tulip', 'daisy', 'sunflower', 'lavender', 'fern', 'rose', 'corn', 'mushroom',
]
// What grows from a kind of file. Any other kind keeps to one plant of its own.
const KINDS: Readonly<Record<string, Species>> = {
  ts: 'tulip', tsx: 'tulip', js: 'sunflower', jsx: 'sunflower', mjs: 'sunflower',
  py: 'lavender', rb: 'rose', css: 'rose', html: 'rose', vue: 'rose',
  c: 'corn', h: 'corn', cpp: 'corn', cs: 'corn', rs: 'corn', go: 'corn', java: 'corn',
  md: 'fern', txt: 'fern', rst: 'fern', log: 'fern', url: 'daisy', lnk: 'daisy', sh: 'daisy', ps1: 'daisy',
  json: 'tomato', yml: 'tomato', yaml: 'tomato', toml: 'tomato', ini: 'tomato', conf: 'tomato', xml: 'tomato',
  exe: 'tree', dll: 'tree', so: 'tree', lib: 'tree', pdb: 'tree', wasm: 'tree',
  zip: 'pumpkin', '7z': 'pumpkin', gz: 'pumpkin', rar: 'pumpkin', lock: 'pumpkin',
  dat: 'mushroom', bin: 'mushroom', db: 'mushroom', pak: 'mushroom',
  png: 'daisy', jpg: 'daisy', svg: 'daisy', dds: 'daisy',
}
export const RAINBOW: readonly Color[] = [
  [255, 90, 90], [255, 165, 70], [255, 235, 90], [95, 225, 120], [95, 165, 255], [175, 115, 255],
]
const RAINBOW_SECONDS = 7

const COAT = {
  h: [255, 215, 120], b: [225, 175, 85], s: [255, 205, 165], r: [235, 90, 85],
  o: [90, 135, 230], k: [130, 90, 65], c: [150, 215, 225],
} as const satisfies Record<string, Color>
export const GARDENER = [
  sprite([
    '...hhhhh......',
    '..hhhhhhh.....',
    'hhbbbbbbbhh...',
    '...sssss......',
    '...sssss......',
    '....sss.......',
    '..rroroor.....',
    '.rrroooorrr...',
    '.rr.oooo.rrr..',
    '.rr.oooo..rrss',
    '....oooo......',
    '....oooo......',
    '...oo..oo.....',
    '...oo..oo.....',
    '..kkk..kkk....',
  ], COAT),
  sprite([
    '...hhhhh......',
    '..hhhhhhh.....',
    'hhbbbbbbbhh...',
    '...sssss......',
    '...sssss......',
    '....sss.......',
    '..rroroor.....',
    '.rrroooorrr...',
    '.rr.oooo.rrr..',
    '.rr.oooo..rrss',
    '....oooo......',
    '....oooo......',
    '....oooo......',
    '....oooo......',
    '....kkkkk.....',
  ], COAT),
] as const
export const CAN = sprite([
  '..ccc....c',
  '.c...c..cc',
  '.ccccccccc',
  '.cccccccc.',
  '.ccccccc..',
  '.ccccccc..',
], COAT)

export const speciesOf = (name: string): Species => {
  const kind = name.includes('.') ? (name.split('.').at(-1) ?? '').toLowerCase() : ''

  return KINDS[kind] ?? ANY_SPECIES[Math.floor(chanceOf(kind) * ANY_SPECIES.length)]!
}

const drawFlower = (
  canvas: Canvas,
  species: Species,
  x: number,
  y: number,
  open: number,
  size: number,
  color: Color,
): void => {
  const radius = Math.max(1, size * open)

  if (species === 'tulip') {
    for (let side = -Math.round(radius); side <= radius; side += 1) {
      const notch = Math.abs(side) === Math.round(radius / 2) ? 1.5 : 0
      canvas.column(x + side, y - radius * 1.5 + notch, y + radius * (0.9 - Math.abs(side) / radius / 1.6), 235, color)
    }

    return
  }

  const isSunflower = species === 'sunflower'
  const petals = isSunflower ? 12 : 8
  const petal = isSunflower ? YELLOW : color

  for (let at = 0; at < petals; at += 1) {
    const angle = (at / petals) * Math.PI * 2
    canvas.line(
      [x, y],
      [x + Math.cos(angle) * radius * 1.35, y + Math.sin(angle) * radius * 1.35],
      225,
      petal,
    )
  }

  // Close up, a petal is a leaf of its own.
  if (radius > 7) {
    for (let at = 0; at < petals; at += 1) {
      const angle = (at / petals) * Math.PI * 2
      disc(canvas, x + Math.cos(angle) * radius * 0.85, y + Math.sin(angle) * radius * 0.85, radius * 0.36, 205, petal)
    }
  }

  if (radius > 1.6) {
    disc(canvas, x, y, radius * 0.45, 245, isSunflower ? [190, 115, 60] : YELLOW)
  }
}

export const drawPlant = (
  canvas: Canvas,
  plant: Plant,
  grown: number,
  time: number,
  perk: number,
  mostBloom = 5.5,
): void => {
  const { species, color, x, base, beat } = plant

  if (grown <= 0) {
    canvas.plot(x, base, 120, PLANK)

    return
  }

  const tall = Math.max(3, plant.tall * grown ** 0.75 * (1 + 0.07 * perk))
  const sway = Math.sin(time * 1.1 + beat) * tall * 0.055
  const topX = x + sway
  const topY = base - tall
  // Leaves first; the flower or fruit comes in the second half.
  const open = Math.max(0, Math.min(1, (grown - 0.45) / 0.45))

  if (grown < 0.16) {
    canvas.line([x, base], [x, base - 3], 210, GREEN)
    canvas.line([x, base - 3], [x - 2, base - 5], 230, GREEN)
    canvas.line([x, base - 3], [x + 2, base - 5], 230, GREEN)

    return
  }

  const leafAt = (part: number, side: number, long: number): void => {
    const y = base - tall * part
    canvas.line([x + sway * part, y], [x + sway * part + side * long, y - long * 0.7], 175, GREEN)
  }

  switch (species) {
    case 'tree': {
      const crown = Math.max(3, tall * 0.33)
      const middle = base - tall + crown

      for (let side = -1; side <= Math.max(0, tall / 26); side += 1) {
        canvas.column(x + side, middle, base, 165, [175, 120, 80])
      }

      wipeDisc(canvas, x + sway * 0.6, middle, crown * 0.9)

      for (const [dx, dy, part, level] of [
        [0, 0, 1, 130], [-0.75, 0.42, 0.68, 110], [0.75, 0.36, 0.7, 120], [-0.25, -0.35, 0.55, 165],
      ] as const) {
        disc(canvas, x + dx * crown + sway * 0.6, middle + dy * crown, crown * part, level, DARK_GREEN)
      }

      // Apples or blossom, as its color says.
      for (let fruit = 0; fruit < 6 * open; fruit += 1) {
        const angle = beat + fruit * 2.4
        const out = crown * (0.3 + 0.1 * (fruit % 7))
        disc(canvas, x + Math.cos(angle) * out + sway * 0.6, middle + Math.sin(angle) * out * 0.8, Math.max(1.2, crown * 0.06), 250, color)
      }

      return
    }

    case 'fern': {
      for (let frond = 0; frond < 7; frond += 1) {
        const lean = (frond - 3) / 3
        const tipX = x + lean * tall * 0.62 + sway
        const tipY = base - tall * (1 - 0.42 * Math.abs(lean))
        const midX = x + lean * tall * 0.2
        const midY = base - tall * 0.68
        canvas.line([x, base], [midX, midY], 150, DARK_GREEN)
        canvas.line([midX, midY], [tipX, tipY], 215, GREEN)
      }

      return
    }

    case 'mushroom': {
      const cap = Math.max(2, tall * 0.42)
      canvas.column(x, base - tall * 0.75, base, 215, [240, 225, 205])
      canvas.column(x + 1, base - tall * 0.75, base, 215, [240, 225, 205])

      for (let side = -Math.round(cap); side <= cap; side += 1) {
        const up = Math.sqrt(Math.max(0, cap * cap - side * side)) * 0.8
        canvas.column(x + side, base - tall * 0.66 - up, base - tall * 0.66, 190, [235, 80, 75])
      }

      for (const [dx, dy] of [[-0.5, 0.32], [0.45, 0.25], [0, 0.58]] as const) {
        canvas.plot(x + dx * cap, base - tall * 0.66 - dy * cap, 255, WHITE)
        canvas.plot(x + dx * cap + 1, base - tall * 0.66 - dy * cap, 255, WHITE)
      }

      return
    }

    case 'pumpkin': {
      const size = Math.max(2, tall * 0.3)
      canvas.line([x - size * 2, base - 1], [x + size * 2, base - 1], 150, DARK_GREEN)
      leafAt(0.25, -1, size * 1.4)
      leafAt(0.25, 1, size * 1.4)

      if (open > 0) {
        for (const [dx, level] of [[-0.6, 170], [0.6, 170], [0, 230]] as const) {
          disc(canvas, x + dx * size * open, base - size * open, size * open * 0.85, level, [255, 145, 45])
        }

        canvas.line([x, base - size * 1.8 * open], [x + 2, base - size * 1.8 * open - 3], 200, GREEN)
      }

      return
    }

    default:
  }

  canvas.line([x, base], [x + sway * 0.4, base - tall * 0.5], 165, DARK_GREEN)
  canvas.line([x + sway * 0.4, base - tall * 0.5], [topX, topY], 190, GREEN)

  if (tall > 60) {
    canvas.line([x + 1, base], [x + 1 + sway * 0.4, base - tall * 0.5], 165, DARK_GREEN)
    canvas.line([x + 1 + sway * 0.4, base - tall * 0.5], [topX + 1, topY], 190, GREEN)
  }

  const long = mostBloom > 5.5 ? 1.5 + tall * 0.14 : Math.min(6, 1.5 + tall * 0.14)

  switch (species) {
    case 'tomato': {
      canvas.column(x + 2, base - tall * 1.05, base, 110, PLANK)

      for (let part = 0.2; part < 0.95; part += 0.16) {
        leafAt(part, 1, long * 1.1)
        leafAt(part + 0.06, -1, long * 1.1)
      }

      for (let fruit = 0; fruit < 5 * open; fruit += 1) {
        const side = fruit % 2 === 0 ? -1 : 1
        disc(canvas, x + side * (2.5 + (fruit % 3)), base - tall * (0.28 + fruit * 0.14), 1 + open, 240, [255, 80, 65])
      }

      return
    }

    case 'corn': {
      for (let part = 0.15; part < 0.85; part += 0.17) {
        leafAt(part, Math.round(part * 6) % 2 === 0 ? 1 : -1, long * 1.5)
      }

      if (open > 0) {
        canvas.column(x + 2, base - tall * 0.62 - 5 * open, base - tall * 0.62, 240, YELLOW)
        canvas.column(x + 3, base - tall * 0.62 - 4 * open, base - tall * 0.62, 240, YELLOW)
        canvas.line([topX, topY], [topX + 2, topY - 4 * open], 215, PLANK)
        canvas.line([topX, topY], [topX - 2, topY - 4 * open], 215, PLANK)
      }

      return
    }

    case 'lavender': {
      for (const side of [-1, 0, 1]) {
        const headX = topX + side * long * 0.9
        const headY = topY + Math.abs(side) * tall * 0.14
        canvas.line([x, base], [headX, headY], 140, DARK_GREEN)

        for (let bud = 0; bud < tall * 0.36 * open; bud += 2) {
          canvas.plot(headX - 1, headY + bud, 225, [180, 130, 255])
          canvas.plot(headX + 1, headY + bud + 1, 245, [205, 165, 255])
        }
      }

      return
    }

    case 'rose': {
      for (const [dx, dy] of [[0, 0], [-0.32, 0.24], [0.32, 0.3], [-0.18, 0.56], [0.24, 0.62]] as const) {
        const flowerX = topX + dx * tall * 0.8
        const flowerY = topY + dy * tall
        canvas.line([x, base - tall * 0.15], [flowerX, flowerY], 120, DARK_GREEN)

        if (open > 0) {
          disc(canvas, flowerX, flowerY, 0.8 + 1.5 * open, 235, color)
        }
      }

      return
    }

    default:
      leafAt(0.3, 1, long)
      leafAt(0.45, -1, long)

      if (open > 0) {
        drawFlower(canvas, species, topX, topY, open, Math.min(mostBloom, 2 + tall * 0.055), color)
      } else if (grown > 0.32) {
        canvas.plot(topX, topY - 1, 220, color)
      }
  }
}

export const createGarden: CreateSaver = (width, height, world) => {
  const layer = createCanvas(width / 2, height / 4)
  let plants: Plant[] = []
  let beds: Bed[] = []
  let planned = -1
  let untilDrawn = 0
  let time = between(0, 60)
  let energy = 0
  let rainbow = 0
  // The gardener, the plant in hand and how long it has been watered.
  const gardener = { x: width * 0.5, base: height - 8, target: -1, poured: 0, isPouring: false, way: 1 }
  const perks = new Map<string, number>()
  const wings = Array.from({ length: 16 }, () => ({
    x: between(0, width),
    y: between(0.2, 0.9) * height,
    beat: between(0, 6.28),
    color: PETALS[Math.floor(Math.random() * PETALS.length)]!,
  }))
  const clouds = Array.from({ length: 3 }, (_, at) => ({
    x: (at / 3) * width + between(0, 40),
    y: between(0.05, 0.2) * height,
    size: between(6, 11),
  }))

  // A bigger project fills more terraces, up to what the window holds.
  const plan = (): void => {
    planned = world.version
    const mostRows = Math.max(1, Math.floor(height / 46))
    const perRow = Math.max(3, Math.floor(width / 10))
    const chosen = choose(world.folders, mostRows * perRow)
    const terraces = Math.max(1, Math.min(mostRows, Math.ceil(chosen.length / (perRow * 0.62))))
    const inRow = Math.ceil(chosen.length / terraces)
    const rowTall = terraces === 1 ? height * 0.52 : (height * 0.9) / terraces
    plants = []
    beds = []

    for (let row = 0; row < terraces; row += 1) {
      const planted = chosen.slice(row * inRow, (row + 1) * inRow)
      const folders = new Set(planted.map(({ folder }) => folder)).size
      const gaps = Math.max(0, folders - 1) * 10
      const step = Math.min(26, (width * 0.95 - gaps) / Math.max(1, planted.length))
      // The first folders are the biggest, and get the front.
      const base = Math.round(height - 9 - row * rowTall)
      let x = (width - gaps - step * planted.length) / 2 + step / 2

      for (const [at, { folder, file, key }] of planted.entries()) {
        if (at === 0 || planted[at - 1]!.folder !== folder) {
          x += at === 0 ? 0 : 10
          beds.push({ x: Math.round(x - step / 2), end: 0, base })
        }

        const species = speciesOf(file.name)
        const bulk = bulkOf(file.size)
        const most = rowTall * (species === 'tree' ? 0.98 : species === 'mushroom' || species === 'pumpkin' ? 0.42 : 0.82)
        plants.push({
          key,
          species,
          color: PETALS[Math.floor(chanceOf(key, 9) * PETALS.length)]!,
          x: Math.round(x + (chanceOf(key, 4) - 0.5) * step * 0.3),
          base: base - 1,
          tall: Math.max(6, most * (0.2 + 0.8 * bulk ** 1.4) * (0.88 + 0.2 * chanceOf(key))),
          beat: chanceOf(key, 2) * 6.28,
        })
        x += step
        beds.at(-1)!.end = Math.round(x - step / 2)
      }
    }

    // Back terraces first, so that the front ones stand before them.
    plants.sort((one, two) => one.base - two.base)
    beds.sort((one, two) => one.base - two.base)
    gardener.target = -1
  }

  const drawLayer = (): void => {
    layer.clear()

    for (const base of new Set(beds.map(bed => bed.base))) {
      for (const bed of beds.filter(one => one.base === base)) {
        for (let x = bed.x; x <= bed.end; x += 1) {
          layer.wipe(x, base, base + 7)

          if ((x * 5) % 3 !== 0) {
            layer.plot(x, base + (x % 2), 120, SOIL)
          }
        }

        layer.line([bed.x, base + 3], [bed.end, base + 3], 175, PLANK)
        layer.column(bed.x, base - 1, base + 6, 200, PLANK)
        layer.column(bed.end, base - 1, base + 6, 200, PLANK)
      }

      for (const plant of plants) {
        if (plant.base === base - 1) {
          drawPlant(layer, plant, grownOf(world.growth, plant.key), time, perks.get(plant.key) ?? 0)
        }
      }
    }
  }

  // The next plant to water: one still growing, not far away.
  const nextTarget = (): number => {
    let best = -1
    let least = Infinity

    for (const [at, plant] of plants.entries()) {
      const grown = grownOf(world.growth, plant.key)
      const far =
        Math.abs(plant.x - gardener.x) +
        Math.abs(plant.base - gardener.base) * 1.5 +
        (grown > 0 && grown < 1 ? 0 : width * 0.5) +
        (perks.get(plant.key) ?? 0) * width +
        Math.random() * width * 0.3

      if (at !== gardener.target && far < least) {
        least = far
        best = at
      }
    }

    return best
  }

  const tend = (seconds: number): void => {
    const plant = plants[gardener.target]
    gardener.isPouring = false

    if (plant === undefined) {
      gardener.target = energy > 0.12 ? nextTarget() : -1

      return
    }

    const stand = plant.x - gardener.way * 19
    const far = stand - gardener.x

    if (Math.abs(far) > 2 || Math.abs(gardener.base - plant.base) > 1) {
      const pace = seconds * (12 + 40 * energy)
      gardener.x += Math.sign(far) * Math.min(Math.abs(far), pace)
      gardener.base += Math.sign(plant.base - gardener.base) * Math.min(Math.abs(plant.base - gardener.base), pace)

      if (Math.abs(plant.x - gardener.x) > 24) {
        gardener.way = plant.x > gardener.x ? 1 : -1
      }

      return
    }

    // The can stays up while Claude works, and a little after.
    if (energy > 0.12) {
      gardener.isPouring = true
      gardener.poured += seconds
      perks.set(plant.key, Math.min(1, (perks.get(plant.key) ?? 0) + seconds * 0.8))

      if (gardener.poured > 2.3) {
        gardener.poured = 0
        gardener.target = nextTarget()
      }
    }
  }

  return {
    step: (seconds, newEnergy) => {
      energy = newEnergy
      time += seconds
      rainbow = Math.max(0, rainbow - seconds)

      if (planned !== world.version) {
        plan()
        untilDrawn = 0
      }

      for (const [key, perk] of perks) {
        if (perk < 0.02) {
          perks.delete(key)
        } else {
          perks.set(key, perk - seconds * 0.07)
        }
      }

      tend(seconds)

      for (const wing of wings) {
        wing.beat += seconds * 1.1
        wing.x += (Math.sin(wing.beat * 1.3) * 9 + Math.cos(wing.beat * 0.31) * 7) * seconds
        wing.y += (Math.cos(wing.beat * 1.7) * 9 + (height * 0.55 - wing.y) * 0.03) * seconds
        wing.x = (wing.x + width) % width
      }

      for (const cloud of clouds) {
        cloud.x = (cloud.x + seconds * 2.2 + 40) % (width + 80) - 40
      }

      // Plants sway slowly: one drawing in three is enough.
      untilDrawn -= 1

      if (untilDrawn <= 0) {
        untilDrawn = 3
        drawLayer()
      }
    },
    draw: canvas => {
      const sunX = width * 0.87
      const sunY = height * 0.13
      const sun = Math.min(11, height * 0.065)
      disc(canvas, sunX, sunY, sun, 225, SUN)

      for (let ray = 0; ray < 12; ray += 1) {
        const angle = (ray / 12) * Math.PI * 2 + time * 0.08
        canvas.line(
          [sunX + Math.cos(angle) * (sun + 3), sunY + Math.sin(angle) * (sun + 3)],
          [sunX + Math.cos(angle) * (sun + 7), sunY + Math.sin(angle) * (sun + 7)],
          170,
          SUN,
        )
      }

      for (const { x, y, size } of clouds) {
        for (let puff = -2; puff <= 2; puff += 1) {
          for (let dot = 0; dot < 16; dot += 1) {
            const angle = (dot / 16) * Math.PI
            canvas.plot(x + puff * size * 0.7 + Math.cos(angle) * size * 0.6, y - Math.sin(angle) * size * (0.85 - Math.abs(puff) * 0.22), 105, CLOUD)
          }
        }
      }

      if (rainbow > 0) {
        const glow = Math.min(1, rainbow, RAINBOW_SECONDS - rainbow)

        for (const [band, color] of RAINBOW.entries()) {
          const out = Math.min(width * 0.44, height * 0.95) - band * 4

          for (let dot = 0; dot < 260; dot += 1) {
            const angle = (dot / 260) * Math.PI
            canvas.plot(width / 2 + Math.cos(angle) * out * 1.15, height * 0.98 - Math.sin(angle) * out * 0.95, 205 * glow, color)
          }
        }
      }

      canvas.paste(layer)

      const butterflies = Math.min(wings.length, 2 + Math.floor(world.growth * 6) + Math.floor(world.tools / 6))

      for (const { x, y, beat, color } of wings.slice(0, butterflies)) {
        const flap = Math.abs(Math.sin(beat * 7)) * 2.4 + 0.6
        canvas.line([x, y], [x - flap, y - 2], 240, color)
        canvas.line([x, y + 1], [x - flap * 0.7, y + 2], 220, color)
        canvas.line([x, y], [x + flap, y - 2], 240, color)
        canvas.line([x, y + 1], [x + flap * 0.7, y + 2], 220, color)
      }

      const isWalking = energy > 0.12 && !gardener.isPouring
      const isFlipped = gardener.way === -1
      const left = gardener.x - (isFlipped ? 8 : 6)
      const top = gardener.base - 15

      for (let side = 0; side < 14; side += 1) {
        canvas.wipe(Math.round(left) + side, top, gardener.base)
      }

      drawSprite(canvas, GARDENER[isWalking ? Math.floor(time * 6) % 2 : 0]!, left, top, isFlipped)

      const canX = gardener.x + (isFlipped ? -16 : 6)
      const canY = top + (gardener.isPouring ? 4 : 9)
      drawSprite(canvas, CAN, canX, canY, isFlipped)

      if (gardener.isPouring) {
        const spoutX = gardener.x + gardener.way * 16

        for (let drop = 0; drop < 26; drop += 1) {
          const age = Math.random()
          canvas.plot(spoutX + gardener.way * age * 4 + between(-2.5, 2.5) * age, canY + 1 + age * age * (gardener.base - canY), between(150, 255), WATER)
        }
      }

      // Watered plants glisten.
      for (const plant of plants) {
        const perk = perks.get(plant.key) ?? 0

        if (perk > 0.3 && Math.random() < 0.35) {
          canvas.plot(plant.x + between(-4, 4), plant.base - between(0, plant.tall), 255, mix(WATER, WHITE, 0.5))
        }
      }
    },
    celebrate: () => {
      rainbow = RAINBOW_SECONDS

      for (const { key } of plants) {
        perks.set(key, 0.5 + Math.random() * 0.5)
      }
    },
  }
}
