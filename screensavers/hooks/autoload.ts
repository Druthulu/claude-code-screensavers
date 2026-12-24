import type { EngineInterface } from 'claude-code'

import type { Mode, Palette, Pool, SaverName, Start } from '../types'
import { NAMES, SAVERS } from './savers/index'

// What a new session starts with: one setting for every project, and one of
// its own for any project that has it. Kept in the store, by project folder.
type Settings = { everywhere?: Start; projects: Record<string, Start> }

const isOneOf = <T extends string>(value: unknown, list: readonly T[]): value is T =>
  list.some(one => one === value)

// The store may hold what another version of this mod wrote.
const knownStart = (value: unknown): Start | undefined => {
  if (typeof value !== 'object' || value === null) {
    return undefined
  }

  const { isOn, saver, isShuffled, pool, palette, mode } = value as Record<string, unknown>

  return {
    isOn: isOn === true,
    saver: isOneOf(saver, NAMES) ? saver : 'stars',
    isShuffled: isShuffled === true,
    pool: isOneOf(pool, ['all', 'favorites']) ? pool : 'all',
    palette: isOneOf(palette, ['color', 'grey']) ? palette : 'color',
    mode: isOneOf(mode, ['auto', 'drift', 'warp']) ? mode : 'auto',
  }
}

const known = (value: unknown): Settings => {
  const { everywhere, projects } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const own: Record<string, Start> = {}

  for (const [folder, one] of Object.entries(typeof projects === 'object' && projects !== null ? projects : {})) {
    const start = knownStart(one)

    if (start !== undefined) {
      own[folder] = start
    }
  }

  const general = knownStart(everywhere)

  return general === undefined ? { projects: own } : { everywhere: general, projects: own }
}

// One spelling for a project's folder. Windows takes any case for the same one.
async function projectFolder($: EngineInterface): Promise<string> {
  const root = (await $.session.root()).replaceAll('\\', '/').replace(/\/+$/, '')

  return /^[a-z]:/i.test(root) ? root.toLowerCase() : root
}

// What this session should start with; nothing where nothing was ever set.
export async function readStart($: EngineInterface): Promise<Start | undefined> {
  try {
    const { everywhere, projects } = known(await $.store.get('autoload'))

    return projects[await projectFolder($)] ?? everywhere
  } catch {
    return undefined
  }
}

async function changeSettings($: EngineInterface, change: (settings: Settings) => Settings): Promise<Settings> {
  for (let tries = 0; tries < 5; tries += 1) {
    const { value, version } = await $.store.get('autoload', { isVersioned: true })
    const settings = change(known(value))
    const { isSet } = await $.store.set('autoload', settings, { ifVersion: version })

    if (isSet) {
      return settings
    }
  }

  throw new Error('another session kept changing it')
}

const PACES: Readonly<Record<Mode, string>> = {
  auto: 'faster while Claude works',
  drift: 'always calm',
  warp: 'always at full speed',
}

const describe = (start: Start | undefined): string => {
  if (start === undefined || !start.isOn) {
    return 'off'
  }

  const what = start.isShuffled
    ? `shuffle ${start.pool === 'favorites' ? 'your favorites' : 'all of them'}`
    : SAVERS[start.saver].title

  return `${what}, in ${start.palette === 'grey' ? 'greyscale' : 'color'}, ${PACES[start.mode]}`
}

const report = ({ everywhere, projects }: Settings, folder: string): string =>
  [
    'When a new session starts:',
    `  All projects: ${describe(everywhere)}`,
    `  This project: ${folder in projects ? describe(projects[folder]) : 'the same as all projects'}`,
  ].join('\n')

const HELP = [
  'To set it: /screensaver autoload on (starts with what you have now), off, or what to start with,',
  'such as autoload tokyodrift grey, or autoload shuffle favorites. Add "here" for this project alone,',
  'and "autoload here reset" to have this project follow the rest again.',
].join('\n')

export type Words = {
  nameOf: (word: string) => SaverName | undefined
  modeOf: (word: string) => Mode | undefined
  paletteOf: (word: string) => Palette | undefined
}

const TRIGGERS = new Set(['autoload', 'autostart'])

// Answers `autoload` and the words with it, and leaves all others. It changes
// how new sessions start, never the one it is typed in.
export async function answerAutoload(
  $: EngineInterface,
  words: readonly string[],
  current: Start,
  { nameOf, modeOf, paletteOf }: Words,
): Promise<string | undefined> {
  if (!words.some(word => TRIGGERS.has(word))) {
    return undefined
  }

  const start: { -readonly [Key in keyof Start]: Start[Key] } = { ...current, isOn: true }
  let isHere = false
  let isReset = false
  let isChange = false

  for (const word of words) {
    const name = nameOf(word)
    const mode = modeOf(word)
    const palette = paletteOf(word)
    const pool: Pool | undefined = /^fav(ou?rites|s)$/.test(word) ? 'favorites' : word === 'all' ? 'all' : undefined

    if (TRIGGERS.has(word) || word === 'everywhere') {
      continue
    } else if (word === 'here') {
      isHere = true
      continue
    } else if (word === 'reset' || word === 'default') {
      isReset = true
    } else if (word === 'on' || word === 'off') {
      start.isOn = word === 'on'
    } else if (name !== undefined) {
      start.saver = name
      start.isShuffled = false
    } else if (mode !== undefined) {
      start.mode = mode
    } else if (palette !== undefined) {
      start.palette = palette
    } else if (word === 'shuffle') {
      start.isShuffled = true
    } else if (pool !== undefined) {
      start.pool = pool
      start.isShuffled = true
    } else {
      return `"${word}" means nothing here.\n${HELP}`
    }

    isChange = true
  }

  try {
    const folder = await projectFolder($)

    if (!isChange) {
      return `${report(known(await $.store.get('autoload')), folder)}\n${HELP}`
    }

    const settings = await changeSettings($, ({ everywhere, projects }) => {
      const own = { ...projects }

      if (isHere) {
        delete own[folder]
      }

      if (isHere && !isReset) {
        own[folder] = start
      }

      const general = isHere ? everywhere : isReset ? undefined : start

      return general === undefined ? { projects: own } : { everywhere: general, projects: own }
    })
    const isHidden = !isHere && folder in settings.projects

    return `${report(settings, folder)}${isHidden ? '\nThis project has a setting of its own, which wins here. "autoload here reset" takes it away.' : ''}`
  } catch (error) {
    return `That could not be saved: ${error instanceof Error ? error.message : String(error)}`
  }
}
