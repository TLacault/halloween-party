// What travels between the game (laptop) and the phones. Shared by both sides.

/** The phone minigames. Each phone runs its own copy and sends back a raw value. */
export type PhoneGame = 'dots' | 'tilt' | 'safe' | 'slice' | 'freeze' | 'mash' | 'blind' | 'axe' | 'snowball' | 'bells' | 'guess' | 'compass' | 'tug'

export type Opt = { icon?: string; label: string; sub?: string; off?: boolean; group?: string }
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
  /** `wait`: ms of countdown before it starts. `ring`: the players drawn around the compass. `team`: which side of the rope. */
  | { kind: 'game'; game: PhoneGame; title: string; text: string; icon: string; duration: number; seed: number; wait: number; ring?: string[]; team?: 0 | 1 }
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
  | { do: 'start' }
  | { do: 'next' }
  | { do: 'cancel' }
  | { do: 'rounds'; v: number }
  | { do: 'launch'; kind: 'game' | 'event'; id: string }
export type Launch = { id: string; icon: string; name: string }

/** At most this many players in a game. */
export const MAX_PLAYERS = 16

export type View = {
  lang: 'fr' | 'en'
  theme: 'disco' | 'xmas' | 'halloween'
  icons: { gift: string; star: string; ride: string }
  /** lobby: joining · game: playing · full: a game is running without this phone */
  phase: 'lobby' | 'game' | 'full'
  lobby?: { me?: Face & { ready: boolean }; avatars: string[]; colors: string[]; /** Colours other players have, and who has them. */ taken: { color: string; name: string; avatar: string }[]; /** The name and character asked for already belong to someone. */ clash?: boolean; full: boolean; count: number }
  me?: Me
  crew?: { name: string; members: Face[]; stars: number; gifts: number; rank: number; teams: number }
  players?: Face[]
  driver?: Face
  round?: number
  rounds?: number
  prompt?: Prompt
  /** Only on /admin.html. */
  admin?: { canStart: boolean; rounds: number; games: Launch[]; events: Launch[]; /** Names of what is about to be played. */ queue: string[] }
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
  /** Joystick -1..1 (y up), a = button held. */
  | { t: 'pad'; q: number; x: number; y: number; a: boolean }

/** Game → phone. */
export type ToPhone = { t: 'view'; view: View } | { t: 'portraits'; map: Record<string, string> }
