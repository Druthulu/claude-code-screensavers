import type { SaverName } from '../../types'
import type { CreateSaver } from '../saver'
import { createAirship } from './airship'
import { createAquarium } from './aquarium'
import { createAurora } from './aurora'
import { createBeziers } from './beziers'
import { createBlackhole } from './blackhole'
import { createCamping } from './camping'
import { createCity } from './city'
import { createCity3d } from './city3d'
import { createCrystal } from './crystal'
import { createDna } from './dna'
import { createFireflies } from './fireflies'
import { createFireworks } from './fireworks'
import { createFlurry } from './flurry'
import { createGalaxy } from './galaxy'
import { createGarden } from './garden'
import { createGarden3d } from './garden3d'
import { createLava } from './lava'
import { createMatrix } from './matrix'
import { createMaze } from './maze'
import { createMystify } from './mystify'
import { createPipes } from './pipes'
import { createPlanets } from './planets'
import { createSnow } from './snow'
import { createStars } from './stars'
import { createStorm } from './storm'
import { createSynthwave } from './synthwave'
import { createTokyodrift } from './tokyodrift'
import { createVoyage } from './voyage'
import { createWormhole } from './wormhole'

export const SAVERS: Readonly<Record<SaverName, { title: string; create: CreateSaver }>> = {
  stars: { title: 'Starfield', create: createStars },
  mystify: { title: 'Mystify', create: createMystify },
  beziers: { title: 'Beziers', create: createBeziers },
  pipes: { title: '3D Pipes', create: createPipes },
  matrix: { title: 'Matrix code rain', create: createMatrix },
  flurry: { title: 'Flurry', create: createFlurry },
  fireworks: { title: 'Fireworks', create: createFireworks },
  aquarium: { title: 'Aquarium', create: createAquarium },
  maze: { title: '3D Maze', create: createMaze },
  galaxy: { title: 'Spiral galaxy', create: createGalaxy },
  voyage: { title: 'Galaxy voyage', create: createVoyage },
  blackhole: { title: 'Black hole', create: createBlackhole },
  planets: { title: 'Solar system', create: createPlanets },
  wormhole: { title: 'Wormhole', create: createWormhole },
  aurora: { title: 'Aurora', create: createAurora },
  storm: { title: 'Thunderstorm', create: createStorm },
  fireflies: { title: 'Fireflies', create: createFireflies },
  snow: { title: 'Snowfall', create: createSnow },
  synthwave: { title: 'Synthwave drive', create: createSynthwave },
  lava: { title: 'Lava lamp', create: createLava },
  dna: { title: 'DNA helix', create: createDna },
  crystal: { title: 'Crystal', create: createCrystal },
  airship: { title: 'Airship over the mist', create: createAirship },
  camping: { title: 'Camping', create: createCamping },
  tokyodrift: { title: 'Tokyo drift', create: createTokyodrift },
  city: { title: 'City', create: createCity },
  city3d: { title: 'City drive (3D)', create: createCity3d },
  garden: { title: 'Garden', create: createGarden },
  garden3d: { title: 'Garden walk (3D)', create: createGarden3d },
}

export const NAMES: readonly SaverName[] = [
  'stars',
  'mystify',
  'beziers',
  'pipes',
  'matrix',
  'flurry',
  'fireworks',
  'aquarium',
  'maze',
  'galaxy',
  'voyage',
  'blackhole',
  'planets',
  'wormhole',
  'aurora',
  'storm',
  'fireflies',
  'snow',
  'synthwave',
  'lava',
  'dna',
  'crystal',
  'airship',
  'camping',
  'tokyodrift',
  'city',
  'city3d',
  'garden',
  'garden3d',
]
