// What travels between the game (laptop) and the phones. Shared by both sides.

/** The phone minigames. Each phone runs its own copy and sends back a raw value. */
export type PhoneGame = 'dots' | 'tilt' | 'safe' | 'slice' | 'mash' | 'snowball' | 'bells' | 'guess' | 'compass' | 'tug' | 'torch' | 'draw' | 'match' | 'pose' | 'pong' | 'photo'

export type Opt = { icon?: string; label: string; sub?: string; off?: boolean; group?: string; /** The option is this player: shown with their character. */ pid?: string }
export type Ask =
  | { kind: 'ok'; title: string; body?: string; icon?: string; label: string; urgent?: boolean }
  | { kind: 'choice'; title: string; body?: string; icon?: string; options: Opt[]; grid?: boolean }
  | { kind: 'player'; title: string; body?: string; icon?: string; ids: string[] }
  | { kind: 'number'; title: string; body?: string; icon?: string; min: number; max: number }
  /** Everyone answers at once and may change their mind until `ms` runs out. Nothing is hidden: each phone and the TV show
   *  who picked what (`View.poll`). The phone sends every change as a `live` message with the option's index. */
  | { kind: 'poll'; title: string; body?: string; icon?: string; options: Opt[]; ms: number; grid?: boolean }
  /** The phone is a gamepad for a 3D game on the TV: `stick` = joystick, `a` = the label of the action button (none = no button).
   *  Sends `pad` messages while held. */
  | { kind: 'pad'; title: string; text: string; icon: string; stick: 'free' | 'x' | 'none'; a?: string; ms: number }
  /** `wait`: ms of countdown before it starts. `ring`: the players drawn around the compass. `team`: which side of the rope. `data`: this player's cards (match), the hue (photo). */
  | { kind: 'game'; game: PhoneGame; title: string; text: string; icon: string; duration: number; seed: number; wait: number; ring?: string[]; team?: 0 | 1; data?: number[] }
export type Prompt = Ask & { id: number }

export type Face = { id: string; name: string; color: string; avatar: string }
export type Me = Face & {
  stars: number
  gifts: number
  sips: number
  shots: number
  bottoms: number
  items: { icon: string; name: string; text: string }[]
  effects: string[]
  rank: number
}

/** What the admin's phone may ask for (see admin.svelte.ts). `launch` plays between two turns. */
export type AdminDo =
  /** `force`: leaves out whoever isn't ready. */
  | { do: 'start'; force?: boolean }
  /** A game was cut short (the TV reloaded): carry on with it, or drop it. */
  | { do: 'resume' }
  | { do: 'fresh' }
  | { do: 'next' }
  /** The whole queue, or only its nth entry. */
  | { do: 'cancel'; i?: number }
  | { do: 'rounds'; v: number }
  | { do: 'launch'; kind: 'game' | 'event'; id: string }
export type Launch = { id: string; icon: string; name: string }

/** At most this many players in a game. */
export const MAX_PLAYERS = 16

/** "Zoé" and "zoe " are the same name. */
export const sameName = (a: string, b: string) => a.trim().localeCompare(b.trim(), 'fr', { sensitivity: 'base' }) === 0
/** Two colours nobody would tell apart on the TV (weighted RGB distance; the closest two presets are 71 apart). */
export function tooClose(a: string, b: string) {
  const [x, y] = [a, b].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
  const red = (x[0] + y[0]) / 512
  const [r, g, bl] = x.map((n, i) => n - y[i])
  return Math.sqrt((2 + red) * r * r + 4 * g * g + (3 - red) * bl * bl) < 60
}

export type View = {
  lang: 'fr' | 'en'
  theme: 'disco' | 'xmas' | 'halloween'
  icons: { gift: string; star: string; ride: string }
  /** lobby: joining · game: playing · full: a game is running without this phone */
  phase: 'lobby' | 'game' | 'full'
  lobby?: { me?: Face & { ready: boolean }; avatars: string[]; colors: string[]; /** Who has which colour and character. `off`: their phone is gone. */ taken: { color: string; name: string; avatar: string; off?: boolean }[]; full: boolean; count: number }
  me?: Me
  crew?: { name: string; members: Face[]; stars: number; gifts: number; rank: number; teams: number }
  players?: Face[]
  driver?: Face
  round?: number
  rounds?: number
  prompt?: Prompt
  /** Only on /admin.html. */
  admin?: {
    canStart: boolean
    rounds: number
    /** How long the whole game should last. */
    minutes: number
    /** Lobby: everyone who opened the page. */
    who?: { name: string; color: string; ready: boolean; on: boolean }[]
    /** Lobby: the round an interrupted game had reached, if there is one to carry on. */
    saved?: number
    /** Names of the players the game is waiting for. */
    waiting: string[]
    games: Launch[]
    events: Launch[]
    /** What is about to be played, next first. */
    queue: Launch[]
  }
  /** The whole board is on screen because someone asked. Missing: can't be asked for right now. */
  wide?: boolean
  /** Live answers of the poll on screen: option index by player id, and who is already out. */
  poll?: { picks: Record<string, number>; out: string[] }
}

/** Phone → game. `from` is added by the relay. */
export type FromPhone =
  | { t: 'hello'; admin?: boolean }
  | ({ t: 'admin' } & AdminDo)
  | { t: 'bye' }
  | { t: 'join'; name: string; avatar: string; color: string }
  | { t: 'ready'; on: boolean }
  | { t: 'answer'; q: number; v: number | string }
  | { t: 'live'; q: number; v: number; label?: string }
  /** Show the whole board for a moment, or go back. */
  | { t: 'wide' }
  /** Joystick -1..1 (y up), a = button held. */
  | { t: 'pad'; q: number; x: number; y: number; a: boolean }

/** Game → phone. */
export type ToPhone = { t: 'view'; view: View } | { t: 'portraits'; map: Record<string, string> }
