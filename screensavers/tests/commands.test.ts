import { expect, mock, test } from 'claude-code/testing'

import { drawnIn, isAllGrey, wordsOf } from './cells'

const COLUMNS = 40
const ROWS = 10
const SCREEN = {
  plugin: 'screensavers',
  component: 'Underlay',
  requestId: 'site:underlay',
  surface: 'terminal',
  props: { columns: COLUMNS, rows: ROWS, isWorking: false, view: {} },
} as const
const TYPED = {
  command: 'screensaver',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: true, columns: 120 },
} as const

test('the command picks, recolors, tours and switches off', async ($, on) => {
  const clock = mock.clock(on)
  const frames: string[] = []
  const toasts: string[] = []
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', (_, e) => {
    toasts.push(String(e.text))

    return { value: undefined }
  })
  on('ui.blit', (_, e) => {
    if ('cells' in e) {
      frames.push(e.cells)
    }

    return { value: {} }
  })
  const run = async (args: string, command = 'screensaver'): Promise<string> =>
    String((await $.command.run({ ...TYPED, command, args })).text)
  const play = async (seconds: number): Promise<void> => {
    for (let step = 0; step < seconds * 25; step += 1) {
      await clock.advance(40)
    }
  }

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(SCREEN)
  await play(1)
  // Nobody asked for one yet.
  expect(frames.length).toBe(0)
  expect(await run('')).toMatch(/1 of 29: Starfield/)
  await play(1)
  expect(new Set(frames).size > 15).toBe(true)

  expect(await run('next')).toMatch(/2 of 29: Mystify/)
  expect(await run('aquarium grey')).toMatch(/8 of 29: Aquarium, in greyscale/)
  await play(1)
  expect(isAllGrey(frames.at(-1))).toBe(true)
  expect(await run('color')).toMatch(/Aquarium, in color/)
  await play(1)
  expect(isAllGrey(frames.at(-1))).toBe(false)

  expect(await run('list')).toMatch(/> 8\. aquarium/)
  expect(await run('sideways')).toMatch(/Usage/)

  expect(await run('demo')).toMatch(/Playing 29 from Starfield/)
  await play(21)
  expect(toasts.at(-1)).toBe('2 of 29: Mystify')

  for (let skips = 0; skips < 27; skips += 1) {
    await run('next')
  }

  expect(await run('list')).toMatch(/> 29\. garden3d/)
  await play(21)
  expect(toasts.at(-1)).toMatch(/last screensaver/)
  expect(await run('list')).toMatch(/> 1\. stars/)

  expect(await run('')).toMatch(/off/)
  expect(await ui.find({ type: 'Raster' })).toBeUndefined()
  const before = frames.length
  await play(1)
  expect(frames.length).toBe(before)

  expect(await run('pipes')).toMatch(/3D Pipes/)
  expect(await ui.find({ type: 'Raster' })).toBeDefined()
  expect(await run('', 'stars')).toMatch(/Starfield/)
  expect(await run('', 'stars')).toMatch(/off/)
  await ui.unmount()
})

test('the garden is planted from the project and grown by the context', async ($, on) => {
  const clock = mock.clock(on)
  const listed: string[] = []
  const frames: string[] = []
  let percent = 4
  const file = (name: string, size: number) => ({ name, size, kind: 'file' as const, mtimeMs: 0, isLink: false })
  const folder = (name: string) => ({ name, size: 0, kind: 'dir' as const, mtimeMs: 0, isLink: false })
  const DISK: Record<string, ReturnType<typeof file | typeof folder>[]> = {
    '/work/app': [folder('src'), folder('docs'), folder('node_modules'), folder('.git'), file('main.ts', 900)],
    '/work/app/src': Array.from({ length: 9 }, (_, at) => file(`part${at}.ts`, 400 * 4 ** at)),
    '/work/app/docs': [file('guide.md', 5000), file('notes.md', 90)],
  }
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.root', () => ({ value: '/work/app' }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000, tokens: percent * 2000, percent }, rateLimits: [] },
  }))
  on('fs.list', (_, e) => {
    // Windows spells the same path its own way.
    const path = String(e.path).replace(/^[A-Z]:/i, '').replaceAll('\\', '/')
    listed.push(path)

    return { value: DISK[path] ?? [] }
  })
  on('ui.blit', (_, e) => {
    if ('cells' in e) {
      frames.push(e.cells)
    }

    return { value: {} }
  })
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  const play = async (seconds: number): Promise<void> => {
    for (let step = 0; step < seconds * 25; step += 1) {
      await clock.advance(40)
    }
  }
  const textIn = (cells: unknown): string =>
    [...wordsOf(cells)].filter((_, at) => at % 3 === 0).map(code => String.fromCharCode(code)).join('')
  const drawnNow = (): number => drawnIn(frames.at(-1))

  await $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...SCREEN, props: { ...SCREEN.props, columns: 80, rows: 24 } })
  await play(1)
  // Nothing is listed until the garden or the city is on.
  expect(listed.join(' ')).toBe('')

  const say = async (args: string): Promise<string> =>
    String((await $.command.run({ ...TYPED, args })).text)
  const readableIn = (cells: unknown): string => textIn(cells).replace(/[^a-z]/gi, '')

  // By itself it grows with the session, and reads no files.
  expect(await say('garden')).toMatch(/Growing with this session/)
  await play(5)
  expect(listed.join(' ')).toBe('')
  const young = drawnNow()

  // A compaction makes the context small again; the total goes on.
  percent = 90
  await play(4)
  percent = 10
  await play(4)
  percent = 95
  await play(4)
  expect(await say('garden')).toMatch(/350k new tokens/)
  await play(3)
  expect(drawnNow() > young * 1.3).toBe(true)

  // A subagent's new tokens count too; what it read from the cache does not.
  await $.turn.complete({
    answer: 'done', reason: 'answered', isAborted: false, durationMs: 1, turnId: 't1', agentId: 'a1',
    usage: { model: 'm', input_tokens: 10000, output_tokens: 5, cache_creation_input_tokens: 40000, cache_read_input_tokens: 900000 },
  } as never)
  expect(await say('garden')).toMatch(/400k new tokens/)

  // The project is another setting, kept apart for the city and the garden.
  expect(await say('garden project')).toMatch(/Built from your project files/)
  await play(6)
  expect([...listed].sort().join(' ')).toBe('/work/app /work/app/docs /work/app/src')
  expect(drawnNow() > 20).toBe(true)
  expect(await say('city')).toMatch(/Growing with this session/)
  expect(await say('garden')).toMatch(/Built from your project files/)

  // No names on the signs.
  expect(readableIn(frames.at(-1))).toBe('')

  expect(await say('city 3d')).toMatch(/City drive/)
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await play(1)
  expect(drawnNow() > 20).toBe(true)
  expect(await say('timelapse')).toMatch(/City drive \(3D\): grown/)
  expect(await say('2d')).toMatch(/City,/)
  expect(await say('demo garden3d')).toMatch(/Playing 1 from Garden walk/)
  await ui.unmount()
})

test('favorites are kept, and a shuffle draws from them or from all', { timeoutMs: 15000 }, async ($, on) => {
  const clock = mock.clock(on)
  // What an older version may have left: a name that is gone by now.
  mock.store(on, { favorites: ['pipes', 'plasma'] })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.blit', () => ({ value: {} }))
  on('ui.toast', () => ({ value: undefined }))
  const say = async (args: string, command = 'screensaver'): Promise<string> =>
    String((await $.command.run({ ...TYPED, command, args })).text)
  const showing = async (): Promise<string> => /> +\d+\. (\w+)/.exec(await say('list'))?.[1] ?? ''
  const minutes = async (count: number): Promise<void> => {
    for (let step = 0; step < count * 60 * 25; step += 1) {
      await clock.advance(40)
    }
  }

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  // As small as a window gets: this is about the clock alone.
  const ui = await $.ui.mount({ ...SCREEN, props: { ...SCREEN.props, columns: 4, rows: 2 } })
  expect(await say('favorites')).toMatch(/Your favorites \(1\):\n +pipes/)

  // Adding never changes what is on.
  await say('dna')
  expect(await say('favorite')).toMatch(/Added to your favorites: DNA helix\. Your favorites \(2\)/)
  expect(await say('favorite city 3d, matrix')).toMatch(/Added to your favorites: Matrix code rain, City drive \(3D\)/)
  expect(await showing()).toBe('dna')
  expect(await say('fav dna')).toMatch(/Already among your favorites/)
  expect(await say('favorite sideways')).toMatch(/no screensaver called "sideways"/)
  expect(await say('list')).toMatch(/dna +DNA helix ★/)
  expect(await say('list')).not.toMatch(/Aurora ★/)
  expect(await say('unfavorite city3d')).toMatch(/Removed from your favorites: City drive/)
  expect(await say('favorite', 'stars')).toMatch(/Added to your favorites: Starfield/)
  expect(await say('unfavorite stars')).toMatch(/Removed/)

  // It starts on a favorite, and goes on to others, never the same again.
  const liked = ['pipes', 'matrix', 'dna']
  await say('aurora')
  expect(await say('shuffle favorites')).toMatch(/Shuffling your 3 favorites/)
  let last = await showing()
  expect(liked.includes(last)).toBe(true)
  await minutes(5.1)
  const later = await showing()
  expect(liked.includes(later) && later !== last).toBe(true)
  last = later

  for (let skip = 0; skip < 25; skip += 1) {
    await say('next')
    const now = await showing()
    expect(liked.includes(now) && now !== last).toBe(true)
    last = now
  }

  // And over to all of them, without a stop.
  expect(await say('shuffle all')).toMatch(/Shuffling all 29/)
  const seen = new Set<string>()

  for (let skip = 0; skip < 60; skip += 1) {
    await say('next')
    seen.add(await showing())
  }

  expect(seen.size > 12).toBe(true)
  expect(await say('shuffle')).toMatch(/Shuffling all 29/)

  // With one left it stays; with none it says so, and changes nothing.
  await say('unfavorite pipes matrix')
  expect(await say('shuffle favorites')).toMatch(/DNA helix is your only favorite/)
  expect(await say('unfavorite all')).toMatch(/You have no favorites now/)
  expect(await say('shuffle favorites')).toMatch(/no favorites to shuffle yet/)
  expect(await showing()).toBe('dna')
  await ui.unmount()
})

for (const [folder, saved, expected] of [
  ['C:\\Work\\Game', undefined, 'off'],
  ['C:\\Work\\Game', { everywhere: { isOn: true, saver: 'pipes', palette: 'grey', mode: 'warp' } }, 'pipes'],
  ['C:\\Work\\Game', { everywhere: { isOn: true, saver: 'pipes' }, projects: { 'c:/work/game': { isOn: false } } }, 'off'],
  ['/home/me/site', { everywhere: { isOn: false }, projects: { '/home/me/site': { isOn: true, saver: 'galaxy' } } }, 'galaxy'],
  ['/home/me/other', { everywhere: { isOn: false }, projects: { '/home/me/site': { isOn: true, saver: 'galaxy' } } }, 'off'],
  // From another version: a name that is gone, and plain nonsense.
  ['/home/me/other', { everywhere: { isOn: true, saver: 'plasma', palette: 7 } }, 'stars'],
  ['/home/me/other', 'nonsense', 'off'],
] as const) {
  test(`a new session in ${folder} starts with ${expected}, set to ${JSON.stringify(saved)}`, async ($, on) => {
    mock.clock(on)
    mock.store(on, saved === undefined ? {} : { autoload: saved })
    on('session.root', () => ({ value: folder }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    await $.session.start({ cwd: folder, surface: 'terminal', isInteractive: true })
    const ui = await $.ui.mount(SCREEN)
    const list = String((await $.command.run({ ...TYPED, args: 'list' })).text)
    expect((await ui.find({ type: 'Raster' })) !== undefined).toBe(expected !== 'off')

    if (expected !== 'off') {
      expect(list).toMatch(new RegExp(`> +\\d+\\. ${expected} `))
    }

    // A reload of the mod runs this again, and must leave things alone.
    await $.command.run({ ...TYPED, args: 'dna' })
    await $.session.start({ cwd: folder, surface: 'terminal', isInteractive: true })
    expect(String((await $.command.run({ ...TYPED, args: 'list' })).text)).toMatch(/> +\d+\. dna /)
    await ui.unmount()
  })
}

test('autoload is set for all projects or for this one', async ($, on) => {
  mock.clock(on)
  mock.store(on, { favorites: ['pipes', 'dna'] })
  on('session.root', () => ({ value: '/home/me/site' }))
  on('ui.blit', () => ({ value: {} }))
  const say = async (args: string, isFullscreen = true): Promise<string> =>
    String((await $.command.run({ ...TYPED, presentation: { isFullscreen, columns: 120 }, args })).text)

  expect(await say('autoload')).toMatch(/All projects: off\n +This project: the same as all projects/)
  await say('tokyodrift grey')
  expect(await say('autoload on')).toMatch(/All projects: Tokyo drift, in greyscale, faster while Claude works/)
  expect(await say('autoload city 3d color warp here')).toMatch(/This project: City drive \(3D\), in color, always at full speed/)
  // It is for sessions to come: this one goes on as it was.
  expect(await say('list')).toMatch(/> +\d+\. tokyodrift/)
  expect(await say('autoload shuffle favorites')).toMatch(/All projects: shuffle your favorites, in greyscale[^]*setting of its own/)
  expect(await say('autoload off here')).toMatch(/This project: off/)
  expect(await say('autoload here reset')).toMatch(/shuffle your favorites[^]*This project: the same/)
  expect(await say('autoload off')).toMatch(/All projects: off/)
  expect(await say('autoload sideways')).toMatch(/"sideways" means nothing here/)
  // Where it cannot show, it says so.
  expect(await say('pipes', false)).toMatch(/only in a terminal with the fullscreen layout/)
  expect(await say('pipes')).not.toMatch(/Note:/)
})
