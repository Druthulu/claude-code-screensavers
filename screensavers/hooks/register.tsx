import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Mode, Palette, Pool, SaverName, Source, Tour } from '../types'
import { answerAutoload, readStart } from './autoload'
import { createCanvas } from './canvas'
import type { Canvas } from './canvas'
import { answerFavorites, isFavorites, readFavorites } from './favorites'
import type { Saver } from './saver'
import { NAMES, SAVERS } from './savers/index'
import { createWorld, groupFiles, growthOf, isSkipped, SESSION_FOLDERS } from './world'
import type { Folder, Found } from './world'

const FRAME_MS = 40
const DEMO_SECONDS = 20
const SHUFFLE_SECONDS = 300
// How long Claude has to work for its end to be worth fireworks.
const CELEBRATED_SECONDS = 5
// The city and the garden: how long a time-lapse takes, how often the context
// is read, and how much of a project is listed.
const LAPSE_SECONDS = 20
const CONTEXT_SECONDS = 3
const LISTING_SECONDS = 30
const MOST_FOLDERS = 600
const MOST_FILES = 6000

const isStarted = atom({ plugin: 'screensavers', key: 'isStarted' } as const, false)
const isOn = atom({ plugin: 'screensavers', key: 'isOn' } as const, false)
const mode = atom({ plugin: 'screensavers', key: 'mode' } as const, 'auto')
const palette = atom({ plugin: 'screensavers', key: 'palette' } as const, 'color')
const chosen = atom({ plugin: 'screensavers', key: 'saver' } as const, 'stars')
const tour = atom({ plugin: 'screensavers', key: 'tour' } as const, 'none')
const pool = atom({ plugin: 'screensavers', key: 'pool' } as const, 'all')
const citySource = atom({ plugin: 'screensavers', key: 'citySource' } as const, 'session')
const gardenSource = atom({ plugin: 'screensavers', key: 'gardenSource' } as const, 'session')
const tokens = atom({ plugin: 'screensavers', key: 'tokens' } as const, 0)
const lastContext = atom({ plugin: 'screensavers', key: 'lastContext' } as const, 0)

const USAGE =
  'Usage: /screensaver [name|next|list|demo|shuffle] [auto|drift|warp] [color|grey] [on|off]\n' +
  'Favorites: favorite [names], unfavorite [names], favorites, shuffle favorites, shuffle all\n' +
  'New sessions: autoload [on|off|what to start with] [here]\n' +
  'For city, city3d, garden and garden3d also: [project|session] [2d|3d] [timelapse]'
const MODE_WORDS: Readonly<Record<string, Mode>> = {
  auto: 'auto',
  drift: 'drift',
  slow: 'drift',
  warp: 'warp',
  fast: 'warp',
}
const PALETTE_WORDS: Readonly<Record<string, Palette>> = {
  color: 'color',
  colors: 'color',
  colour: 'color',
  colours: 'color',
  grey: 'grey',
  gray: 'grey',
  greyscale: 'grey',
  grayscale: 'grey',
}
const SAVER_WORDS: Readonly<Record<string, SaverName>> = {
  ...Object.fromEntries(NAMES.map(name => [name, name])),
  starfield: 'stars',
  bezier: 'beziers',
  rain: 'matrix',
  firework: 'fireworks',
  fish: 'aquarium',
  campfire: 'camping',
  camp: 'camping',
  tokyo: 'tokyodrift',
  toykodrift: 'tokyodrift',
  touge: 'tokyodrift',
  drive: 'city3d',
  walk: 'garden3d',
  galaxies: 'voyage',
  travel: 'voyage',
  solar: 'planets',
  thunderstorm: 'storm',
  lightning: 'storm',
  firefly: 'fireflies',
  snowfall: 'snow',
  synth: 'synthwave',
  retrowave: 'synthwave',
}
const MODE_SAID: Readonly<Record<Mode, string>> = {
  auto: 'faster while Claude works',
  drift: 'always calm',
  warp: 'always at full speed',
}

let canvas: Canvas | undefined
let saver: Saver | undefined
let running: SaverName | undefined
let requestId: string | undefined
let look: Palette = 'color'
let touring: Tour = 'none'
let tourSeconds = 0
let isFast = false
let isWorking = false
let workedSeconds = 0
let energy = 0
let isBlitting = false
let timer: Timer | undefined
const world = createWorld()
let source: Source = 'session'
// The project's folders, once they are listed, and the session's growth.
let project: readonly Folder[] | undefined
let sessionGrowth = 0
let isCounting = false
let sinceContext = CONTEXT_SECONDS
let sinceListing = Infinity
let isListing = false
let isStale = true
// Seconds into a time-lapse, or -1.
let lapse = -1

const placeOf = (name: SaverName): string =>
  `${NAMES.indexOf(name) + 1} of ${NAMES.length}: ${SAVERS[name].title}`

const after = (name: SaverName): SaverName =>
  NAMES[(NAMES.indexOf(name) + 1) % NAMES.length] ?? 'stars'

const isCity = (name: SaverName | undefined): boolean => name === 'city' || name === 'city3d'
const isGarden = (name: SaverName | undefined): boolean => name === 'garden' || name === 'garden3d'
const isGrowing = (name: SaverName | undefined): boolean => isCity(name) || isGarden(name)

const sourceOf = async ($: EngineInterface, name: SaverName): Promise<Source> =>
  isCity(name) ? await read($, citySource) : await read($, gardenSource)

const paint = (): string => {
  if (canvas === undefined || saver === undefined) {
    return ''
  }

  canvas.clear()
  saver.draw(canvas)

  return canvas.cells(look)
}

// Another one by chance: of the favorites if the shuffle is set to them and
// there are any, or else of all.
const drawNext = async ($: EngineInterface, now: SaverName): Promise<SaverName> => {
  const liked = (await read($, pool)) === 'favorites' ? await readFavorites($) : []
  const from = liked.length > 0 ? liked : NAMES
  const others = from.filter(name => name !== now)

  return others[Math.floor(Math.random() * others.length)] ?? from[0] ?? now
}

// Moves a demo or a shuffle on to its next screensaver when it is time.
const moveTour = async ($: EngineInterface): Promise<void> => {
  const now = running ?? 'stars'

  if (touring === 'demo' && tourSeconds > DEMO_SECONDS) {
    tourSeconds = 0
    const next = after(now)

    if (next === NAMES[0]) {
      touring = 'none'
      await update($, tour, () => 'none' as const)
      $.ui.toast('That was the last screensaver. /screensaver <name> picks one.')
    } else {
      $.ui.toast(placeOf(next))
    }

    await update($, chosen, () => next)
  }

  if (touring === 'shuffle' && tourSeconds > SHUFFLE_SECONDS) {
    tourSeconds = 0
    const next = await drawNext($, now)
    await update($, chosen, () => next)
  }
}

// Reads the names and sizes of the project's files, never what is in them.
const listProject = async ($: EngineInterface): Promise<void> => {
  isListing = true

  try {
    const root = (await $.session.root()).replaceAll('\\', '/')
    const waiting: string[][] = [[]]
    const found: Found[] = []

    for (let at = 0; at < waiting.length && at < MOST_FOLDERS && found.length < MOST_FILES; at += 1) {
      const path = waiting[at]!

      try {
        for (const { name, kind, size } of await $.fs.list([root, ...path].join('/'))) {
          if (kind === 'file') {
            found.push({ name, size, path })
          } else if (kind === 'dir' && !isSkipped(name)) {
            waiting.push([...path, name])
          }
        }
      } catch {
        // A folder that cannot be read has no bed.
      }
    }

    const folders = groupFiles(found, root.split('/').at(-1) ?? 'project')

    if (JSON.stringify(folders) !== JSON.stringify(project)) {
      project = folders
    }
  } finally {
    isListing = false
    isStale = false
    sinceListing = 0
  }
}

// Counts what is new in the main conversation since the last look. After a
// compaction it is smaller, and counting goes on from there: the total only
// ever goes up, and nothing is counted twice.
const readContext = async ($: EngineInterface): Promise<void> => {
  // Two looks at once would both count the same tokens.
  if (isCounting) {
    return
  }

  isCounting = true

  try {
    const now = (await $.session.usage()).context.tokens
    const last = await read($, lastContext)

    if (now !== undefined && now !== last) {
      await update($, lastContext, () => now)

      if (now > last) {
        await update($, tokens, total => total + now - last)
      }
    }

    sessionGrowth = growthOf(await read($, tokens))
  } finally {
    isCounting = false
  }
}

// Keeps what the cities and the gardens show up to date, while one is on.
const tendWorld = ($: EngineInterface, seconds: number): void => {
  world.isWorking = isWorking
  sinceListing += seconds
  sinceContext += seconds

  if (sinceContext > CONTEXT_SECONDS) {
    sinceContext = 0
    void readContext($).catch(() => undefined)
  }

  if (!isGrowing(running)) {
    return
  }

  if (source === 'project' && isStale && !isListing && sinceListing > LISTING_SECONDS) {
    // What cannot be listed stays as it was.
    void listProject($).catch(() => undefined)
  }

  const folders = source === 'session' ? SESSION_FOLDERS : project

  if (folders !== undefined && folders !== world.folders) {
    world.folders = folders
    world.version += 1
  }

  // A project stands full grown, each thing as tall as its file is big.
  const grownTo = source === 'session' ? sessionGrowth : project === undefined ? 0 : 1

  if (touring === 'demo') {
    world.growth = Math.min(1, tourSeconds / (DEMO_SECONDS * 0.8))
  } else if (lapse >= 0) {
    lapse += seconds
    world.growth = Math.min(1, lapse / LAPSE_SECONDS)

    if (lapse > LAPSE_SECONDS + 5) {
      lapse = -1
      world.growth = grownTo
    }
  } else {
    world.growth += (grownTo - world.growth) * 0.02
  }
}

const tick = async ($: EngineInterface): Promise<void> => {
  if (saver === undefined || requestId === undefined || isBlitting) {
    return
  }

  isBlitting = true

  try {
    const seconds = FRAME_MS / 1000
    workedSeconds += isWorking ? seconds : 0
    tourSeconds += touring === 'none' ? 0 : seconds
    await moveTour($)
    tendWorld($, seconds)
    // A demo shows the second half of its time at full speed.
    const target = touring === 'demo' ? tourSeconds > DEMO_SECONDS / 2 : isFast || lapse >= 0
    // Eases between calm and full speed over about a second.
    energy += ((target ? 1 : 0) - energy) * 0.08
    saver.step(seconds, energy)
    await $.ui.blit({ requestId, key: 'screen', cells: paint() })
  } finally {
    isBlitting = false
  }
}

const stop = (): void => {
  timer?.cancel()
  timer = undefined
  requestId = undefined
}

const start = ($: EngineInterface): void => {
  timer ??= $.clock.every(FRAME_MS, () => tick($))
}

const listText = (now: SaverName, liked: readonly SaverName[]): string =>
  NAMES.map(
    (name, at) =>
      `${name === now ? '>' : ' '} ${at + 1}. ${name.padEnd(10)} ${SAVERS[name].title}${liked.includes(name) ? ' ★' : ''}`,
  ).join('\n')

const answer = async ($: EngineInterface, args: string, only?: SaverName): Promise<string> => {
  const words = args.toLowerCase().split(/[\s,]+/).filter(Boolean)
  const now = await read($, chosen)
  const wasOn = await read($, isOn)
  // "city 3d" is one name here.
  const joined = words.join(' ').replace(/\b(city|garden) 3d\b/g, (_, scene: string) => `${scene}3d`).split(' ')
  const favorites = await answerFavorites($, joined, only ?? now, word => SAVER_WORDS[word])

  if (favorites !== undefined) {
    return favorites
  }

  const autoload = await answerAutoload(
    $,
    joined,
    {
      isOn: wasOn,
      saver: only ?? now,
      isShuffled: (await read($, tour)) === 'shuffle',
      pool: await read($, pool),
      palette: await read($, palette),
      mode: await read($, mode),
    },
    {
      nameOf: word => SAVER_WORDS[word],
      modeOf: word => MODE_WORDS[word],
      paletteOf: word => PALETTE_WORDS[word],
    },
  )

  if (autoload !== undefined) {
    return autoload
  }

  const isShuffle = words.includes('shuffle')
  const newPool: Pool | undefined = !isShuffle
    ? undefined
    : words.some(isFavorites) ? 'favorites' : words.includes('all') ? 'all' : undefined
  const liked = isShuffle || words.includes('list') ? await readFavorites($) : []

  if (newPool === 'favorites' && liked.length === 0) {
    return 'You have no favorites to shuffle yet. Add the one you are watching with /screensaver favorite.'
  }

  if (newPool !== undefined) {
    await update($, pool, () => newPool)
  }

  let name = only
  let newTour: Tour = 'none'
  let isLapse = false
  let newSource: Source | undefined
  let view: '2d' | '3d' | undefined

  for (const word of words) {
    const newMode = MODE_WORDS[word]
    const newPalette = PALETTE_WORDS[word]

    if (newMode !== undefined) {
      await update($, mode, () => newMode)
    } else if (newPalette !== undefined) {
      await update($, palette, () => newPalette)
    } else if (SAVER_WORDS[word] !== undefined) {
      name = SAVER_WORDS[word]
    } else if (word === 'next') {
      // In a shuffle the next one is another by chance.
      name = (await read($, tour)) === 'shuffle' ? await drawNext($, now) : after(now)
    } else if (word === 'demo' || word === 'shuffle') {
      newTour = word
    } else if (word === 'timelapse') {
      isLapse = true
    } else if (word === 'project' || word === 'session') {
      newSource = word
    } else if (word === '2d' || word === '3d') {
      view = word
    } else if (word === 'list') {
      return listText(now, liked)
    } else if (isShuffle && (word === 'all' || isFavorites(word))) {
      // The pool, seen to above.
    } else if (word !== 'on' && word !== 'off') {
      return USAGE
    }
  }

  // With no words the command is a switch; /stars first goes to the stars.
  const isSwitch = words.length === 0 && (only === undefined || only === now)
  const isNowOn = isSwitch ? !wasOn : !words.includes('off')

  if (!isNowOn) {
    stop()
    await update($, isOn, () => false)

    return 'The screensaver is off. Run /screensaver to turn it back on.'
  }

  // Naming a screensaver ends a tour; "next" and the looks leave it running.
  const isKept = newTour === 'none' && (name === undefined || words.includes('next'))
  const nowTour = isKept ? await read($, tour) : newTour

  if (newTour === 'demo') {
    name ??= NAMES[0]
  }

  // How many a shuffle draws from; without favorites it is all of them.
  const isOfFavorites = isShuffle && liked.length > 0 && (await read($, pool)) === 'favorites'

  if (isOfFavorites && name === undefined && !liked.includes(now)) {
    name = await drawNext($, now)
  }

  // These words are for the cities and the gardens alone: the one named, the
  // one on now, or else the garden.
  if (isLapse || newSource !== undefined || view !== undefined) {
    const meant = name ?? now
    name = isGrowing(meant) ? meant : 'garden'

    if (view !== undefined) {
      name = isCity(name) ? (view === '3d' ? 'city3d' : 'city') : view === '3d' ? 'garden3d' : 'garden'
    }

    if (newSource !== undefined) {
      const chosenSource = newSource

      if (isCity(name)) {
        await update($, citySource, () => chosenSource)
      } else {
        await update($, gardenSource, () => chosenSource)
      }
    }
  }

  lapse = isLapse ? 0 : -1

  if (newTour !== 'none' || name !== undefined) {
    tourSeconds = 0
  }

  const showing = name ?? now
  await update($, tour, () => nowTour)
  await update($, chosen, () => showing)
  await update($, isOn, () => true)
  start($)

  if (newTour === 'demo') {
    return `Playing ${NAMES.length - NAMES.indexOf(showing)} from ${SAVERS[showing].title} on, ${DEMO_SECONDS} seconds each: calm, then at full speed. Name one to stop there.`
  }

  if (isLapse) {
    return `${SAVERS[showing].title}: grown from nothing in ${LAPSE_SECONDS} seconds, then back to now.`
  }

  const manner = `in ${(await read($, palette)) === 'grey' ? 'greyscale' : 'color'}, ${MODE_SAID[await read($, mode)]}`

  const from = isGrowing(showing)
    ? (await sourceOf($, showing)) === 'project'
      ? ' Built from your project files.'
      : ` Growing with this session: ${Math.round((await read($, tokens)) / 1000)}k new tokens so far.`
    : ''

  return newTour === 'shuffle'
    ? isOfFavorites && liked.length === 1
      ? `${SAVERS[showing].title} is your only favorite, so it stays on. Add more to shuffle them, or run /screensaver shuffle all.`
      : `Shuffling ${isOfFavorites ? `your ${liked.length} favorites` : `all ${NAMES.length}`}: another every ${SHUFFLE_SECONDS / 60} minutes, ${manner}. Now: ${SAVERS[showing].title}.`
    : `${placeOf(showing)}, ${manner}.${from}`
}

// Sets a new session up the way the person wants new sessions to start. A
// reload of the mod comes by here too, and leaves the session as it is.
const begin = async ($: EngineInterface): Promise<void> => {
  if (await read($, isStarted)) {
    return
  }

  await update($, isStarted, () => true)

  if ((await read($, tokens)) > 0) {
    // The mod was updated in a session that has it on already.
    await update($, isOn, () => true)

    return
  }

  const wanted = await readStart($)

  if (wanted === undefined) {
    return
  }

  await update($, palette, () => wanted.palette)
  await update($, mode, () => wanted.mode)
  await update($, pool, () => wanted.pool)

  if (wanted.isOn && wanted.isShuffled) {
    const first = await drawNext($, wanted.saver)
    await update($, chosen, () => first)
    await update($, tour, () => 'shuffle' as const)
  } else {
    await update($, chosen, () => wanted.saver)
  }

  await update($, isOn, () => wanted.isOn)
}

// Where a screensaver cannot show, its answer says so.
const withPlace = (text: string, isFullscreen: boolean): string =>
  isFullscreen
    ? text
    : `${text}\nNote: screensavers show only in a terminal with the fullscreen layout (/tui fullscreen), not in the desktop app.`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await begin($)
    await $.command.register({
      name: 'screensaver',
      description: 'Turn the screensaver off or on, or pick another',
      argumentHint: '[name|next|list|demo|shuffle|favorite|favorites|autoload] [auto|drift|warp] [color|grey]',
      immediate: true,
    })

    if (await read($, isOn)) {
      start($)
    }

    try {
      await $.command.register({
        name: 'stars',
        description: 'Show the starfield, or turn it off or on',
        argumentHint: '[auto|drift|warp] [color|grey] [on|off]',
        immediate: true,
      })
    } catch (error) {
      // Another mod may hold the name; /screensaver stars does the same.
      $.ui.log(`/stars is taken: ${String(error)}`)
    }

    return next(e)
  })

  // Lights a window in the city. The call itself goes on as it is.
  on('tool.call', ($, e, next) => {
    world.tools += 1

    return next(e)
  })

  // A subagent's tokens are its own, so they are added as each run ends. The
  // main conversation's are read as they come, and here if no screensaver is on.
  on('turn.complete', async ($, e, next) => {
    try {
      if (e.agentId === undefined) {
        await readContext($)
      } else if (e.usage !== undefined) {
        const fresh = e.usage.input_tokens + e.usage.cache_creation_input_tokens
        await update($, tokens, total => total + fresh)
      }
    } catch (error) {
      $.ui.log(`tokens not counted: ${String(error)}`)
    }

    return next(e)
  })

  on('command.run', { command: 'screensaver' }, async ($, e) => ({
    text: withPlace(await answer($, e.args), e.presentation.isFullscreen),
    isTextDisplayOnly: true,
  }))

  on('command.run', { command: 'stars' }, async ($, e) => ({
    text: withPlace(await answer($, e.args, 'stars'), e.presentation.isFullscreen),
    isTextDisplayOnly: true,
  }))

  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    const name = await read($, chosen)
    const pace = await read($, mode)
    look = await read($, palette)
    touring = await read($, tour)
    const newSource = await sourceOf($, name)

    if (!(await read($, isOn)) || e.surface !== 'terminal') {
      return next(e)
    }

    const columns = Math.min(512, e.props.columns)
    const rows = Math.min(256, e.props.rows)

    if (columns < 1 || rows < 1) {
      return next(e)
    }

    const isResized = canvas?.columns !== columns || canvas.rows !== rows

    if (isResized) {
      canvas = createCanvas(columns, rows)
    }

    if (isGrowing(name) && (running !== name || source !== newSource)) {
      // It comes up from the ground each time it is shown.
      world.growth = 0
    }

    source = newSource

    if (isResized || running !== name || saver === undefined) {
      saver = SAVERS[name].create(columns * 2, rows * 4, world)
      running = name
    }

    if (isWorking && !e.props.isWorking) {
      if (pace === 'auto' && workedSeconds > CELEBRATED_SECONDS) {
        saver.celebrate?.()
      }

      workedSeconds = 0
      // Claude may have made new files.
      isStale = true
    }

    requestId = e.requestId
    isWorking = e.props.isWorking
    isFast = pace === 'warp' || (pace === 'auto' && isWorking)

    const { Raster } = $.ui.resolve(e)

    return <Raster key="screen" columns={columns} rows={rows} cells={paint()} />
  })
}
