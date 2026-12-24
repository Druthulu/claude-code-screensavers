// What the cities and the gardens are made from: the project's files, by name
// and size alone, or this session, by how much Claude has read in it.
export type ProjectFile = { name: string; size: number }

export type Folder = { name: string; files: readonly ProjectFile[] }

export type World = {
  // The biggest folders first. Empty until they are listed.
  folders: readonly Folder[]
  // Goes up each time `folders` changes.
  version: number
  // How grown things are, 0 to 1.
  growth: number
  // How many tools Claude has run since the mod loaded.
  tools: number
  isWorking: boolean
}

export const createWorld = (): World => ({
  folders: [],
  version: 0,
  growth: 0,
  tools: 0,
  isWorking: false,
})

// The same number, 0 to 1, for the same text: a plant keeps its place.
export const chanceOf = (text: string, salt = 0): number => {
  let hash = 2166136261 ^ salt

  for (let at = 0; at < text.length; at += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(at), 16777619)
  }

  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909)

  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

// 0 for an empty file, about 0.45 for 1 KB and 1 from 10 MB on.
export const bulkOf = (size: number): number =>
  Math.min(1, Math.log10(1 + Math.max(0, size)) / 7)

export type Chosen = { folder: string; file: ProjectFile; key: string }

// What a session grows, whatever the project: twelve mixed beds or districts,
// enough to fill any window.
const KINDS = ['md', 'ts', 'json', 'py', 'css', 'exe', 'png', 'dat', 'js', 'zip', 'cs']
export const SESSION_FOLDERS: readonly Folder[] = Array.from({ length: 12 }, (_, bed) => ({
  name: `bed${bed}`,
  files: Array.from({ length: 16 }, (_, one) => ({
    name: `${bed}-${one}.${KINDS[Math.floor(chanceOf(`${bed}/${Math.floor(one / 3)}`, 1) * KINDS.length)]}`,
    size: 10 ** (2 + chanceOf(`${bed}-${one}`) * 4.6),
  })),
}))

// How many new tokens bring a session's growth to about two thirds. It slows
// from there and never quite ends, so a long session still has room to grow.
const GROWTH_TOKENS = 400_000

export const growthOf = (tokens: number): number => 1 - Math.exp(-tokens / GROWTH_TOKENS)

// Which files get a place where there is room for so many. Every folder has a
// share, a bigger one a bigger share, and each shows files of all its sizes.
export const choose = (folders: readonly Folder[], room: number): Chosen[] => {
  const known = folders.length === 0 ? SESSION_FOLDERS : folders
  const shown = known.filter(({ files }) => files.length > 0).slice(0, Math.max(1, Math.floor(room / 3)))
  const total = shown.reduce((sum, { files }) => sum + files.length, 0)
  const weight = shown.reduce((sum, { files }) => sum + Math.sqrt(files.length), 0)

  return shown.flatMap(({ name, files }) => {
    const share =
      total <= room
        ? files.length
        : Math.min(files.length, Math.max(1, Math.floor((room * Math.sqrt(files.length)) / weight)))
    const bySize = [...files].sort((one, two) => two.size - one.size)

    return Array.from({ length: share }, (_, at) => {
      const file = bySize[Math.floor((at * bySize.length) / share)]!

      return { folder: name, file, key: `${name}/${file.name}` }
    }).sort((one, two) => chanceOf(one.key, 7) - chanceOf(two.key, 7))
  })
}

// How far one thing has grown, 0 to 1. Each starts at a moment of its own, so
// that something is always just coming up.
export const grownOf = (growth: number, key: string): number =>
  Math.max(0, Math.min(1, (growth + 0.06 - chanceOf(key, 3) * 0.66) / 0.4))

// Named folders of made or fetched files, which say little of the project.
const SKIPPED: ReadonlySet<string> = new Set([
  'node_modules', 'dist', 'build', 'out', 'target', 'vendor', 'obj', 'venv', 'coverage', '__pycache__',
])

export const isSkipped = (folder: string): boolean =>
  folder.startsWith('.') || SKIPPED.has(folder.toLowerCase())

export type Found = ProjectFile & { path: readonly string[] }

// One folder for each at the top. Where that leaves a few, or one that holds
// nearly everything, the biggest is split into the folders inside it.
export const groupFiles = (found: readonly Found[], project: string): Folder[] => {
  const add = (to: Map<string, Found[]>, name: string, file: Found): void => {
    const group = to.get(name)

    if (group === undefined) {
      to.set(name, [file])
    } else {
      group.push(file)
    }
  }
  let groups = new Map<string, Found[]>()

  for (const file of found) {
    add(groups, file.path[0] ?? project, file)
  }

  for (let split = 0; split < 6 && groups.size < 9; split += 1) {
    const [name, files] = [...groups].reduce((most, one) => (one[1].length > most[1].length ? one : most), ['', []])
    const depth = name.split('/').length
    const inside = new Set(files.map(({ path }) => path[depth]))

    if (files.length < 12 || files.length < found.length * 0.4 || inside.size < 2) {
      break
    }

    const next = new Map([...groups].filter(([other]) => other !== name))

    for (const file of files) {
      const part = file.path[depth]
      add(next, part === undefined ? name : `${name}/${part}`, file)
    }

    groups = next
  }

  return [...groups]
    .map(([name, files]): Folder => ({
      // The last part says enough on a small sign.
      name: name.split('/').at(-1) ?? name,
      files: files.map(({ name: file, size }) => ({ name: file, size })),
    }))
    .sort((one, two) => two.files.length - one.files.length)
}
