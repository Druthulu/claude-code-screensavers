import type { EngineInterface } from 'claude-code'

import type { SaverName } from '../types'
import { NAMES, SAVERS } from './savers/index'

// The person's favorites. They are kept in the store, so they outlast the
// session, and every session shares them.

// What the store holds may be from another version of this mod: only names
// that are still there count, in the order of the list.
const known = (value: unknown): SaverName[] =>
  Array.isArray(value) ? NAMES.filter(name => value.includes(name)) : []

// None, if the store cannot be read: nothing here is worth stopping for.
export async function readFavorites($: EngineInterface): Promise<SaverName[]> {
  try {
    return known(await $.store.get('favorites'))
  } catch {
    return []
  }
}

// Changes the list as it stands now, though another session may be at it too.
async function changeFavorites(
  $: EngineInterface,
  change: (list: SaverName[]) => SaverName[],
): Promise<SaverName[]> {
  for (let tries = 0; tries < 5; tries += 1) {
    const { value, version } = await $.store.get('favorites', { isVersioned: true })
    const list = change(known(value))
    const { isSet } = await $.store.set('favorites', list, { ifVersion: version })

    if (isSet) {
      return list
    }
  }

  throw new Error('another session kept changing them')
}

const ADD = new Set(['favorite', 'favourite', 'fav'])
const DROP = new Set(['unfavorite', 'unfavourite', 'unfav'])
const LIST = new Set(['favorites', 'favourites', 'favs'])

export const isFavorites = (word: string): boolean => LIST.has(word)

const titles = (names: readonly SaverName[]): string =>
  names.map(name => SAVERS[name].title).join(', ')

const HOW = 'Add the one you are watching with /screensaver favorite, or any others by name: /screensaver favorite pipes galaxy.'

// Answers the words that look after the favorites, and leaves all others.
// It never changes what is on the screen.
export async function answerFavorites(
  $: EngineInterface,
  words: readonly string[],
  now: SaverName,
  nameOf: (word: string) => SaverName | undefined,
): Promise<string | undefined> {
  const isAdding = words.some(word => ADD.has(word))
  const isDropping = words.some(word => DROP.has(word))
  const isListing = words.some(isFavorites)

  if (words.includes('shuffle') || !(isAdding || isDropping || isListing)) {
    return undefined
  }

  const rest = words.filter(word => !ADD.has(word) && !DROP.has(word) && !LIST.has(word))
  const isAll = isDropping && rest.includes('all')
  const names: SaverName[] = []

  for (const word of isAll ? [] : rest) {
    const name = nameOf(word)

    if (name === undefined) {
      return `There is no screensaver called "${word}". /screensaver list shows them all.`
    }

    names.push(name)
  }

  if (isListing && names.length === 0 && !isAdding && !isDropping) {
    const list = await readFavorites($)

    return list.length === 0
      ? `You have no favorites yet. ${HOW}`
      : `Your favorites (${list.length}):\n${list.map(name => `  ${name.padEnd(10)} ${SAVERS[name].title}`).join('\n')}\nPlay them with /screensaver shuffle favorites.`
  }

  const meant = names.length === 0 ? [now] : names

  try {
    let before: SaverName[] = []

    if (isDropping) {
      const list = await changeFavorites($, old => {
        before = old

        return isAll ? [] : old.filter(name => !meant.includes(name))
      })
      const gone = before.filter(name => !list.includes(name))
      const left = list.length === 0 ? 'You have no favorites now.' : `Your favorites (${list.length}): ${titles(list)}.`

      return gone.length === 0
        ? `${isAll ? 'There was nothing to remove' : `Not among your favorites: ${titles(meant)}`}. ${left}`
        : `Removed from your favorites: ${titles(gone)}. ${left}`
    }

    const list = await changeFavorites($, old => {
      before = old

      return NAMES.filter(name => old.includes(name) || meant.includes(name))
    })
    const fresh = list.filter(name => !before.includes(name))
    const all = `Your favorites (${list.length}): ${titles(list)}.`

    return fresh.length === 0
      ? `Already among your favorites: ${titles(meant)}. ${all}`
      : `★ Added to your favorites: ${titles(fresh)}. ${all}`
  } catch (error) {
    return `Your favorites could not be saved: ${error instanceof Error ? error.message : String(error)}`
  }
}
