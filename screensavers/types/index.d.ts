export type Mode = 'auto' | 'drift' | 'warp'

export type Palette = 'color' | 'grey'

export type Tour = 'none' | 'demo' | 'shuffle'

// What a shuffle draws from.
export type Pool = 'all' | 'favorites'

// What a city or a garden grows from.
export type Source = 'project' | 'session'

export type SaverName =
  | 'stars'
  | 'mystify'
  | 'beziers'
  | 'pipes'
  | 'matrix'
  | 'flurry'
  | 'fireworks'
  | 'aquarium'
  | 'maze'
  | 'galaxy'
  | 'voyage'
  | 'blackhole'
  | 'planets'
  | 'wormhole'
  | 'aurora'
  | 'storm'
  | 'fireflies'
  | 'snow'
  | 'synthwave'
  | 'lava'
  | 'dna'
  | 'crystal'
  | 'airship'
  | 'camping'
  | 'tokyodrift'
  | 'city'
  | 'city3d'
  | 'garden'
  | 'garden3d'

// What a new session starts with.
export type Start = {
  readonly isOn: boolean
  readonly saver: SaverName
  readonly isShuffled: boolean
  readonly pool: Pool
  readonly palette: Palette
  readonly mode: Mode
}

declare module 'claude-code' {
  interface PluginState {
    screensavers: {
      // Whether this session has been set up as new sessions are to start.
      isStarted: boolean
      isOn: boolean
      mode: Mode
      palette: Palette
      saver: SaverName
      tour: Tour
      pool: Pool
      citySource: Source
      gardenSource: Source
      // Tokens that were new to Claude this session, and the size of the main
      // conversation when last looked at.
      tokens: number
      lastContext: number
    }
  }
}
