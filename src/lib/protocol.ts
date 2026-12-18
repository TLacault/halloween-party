// What travels between the game (laptop) and the phones. Shared by both sides.

/** The phone minigames. Each phone runs its own copy and sends back a raw value. */
export type PhoneGame = 'mash' | 'alt' | 'blind' | 'axe' | 'snowball' | 'bells' | 'guess'

export type Opt = { icon?: string; label: string; sub?: string; off?: boolean; group?: string }
export type Ask =
  | { kind: 'ok'; title: string; body?: string; icon?: string; label: string; urgent?: boolean }
  | { kind: 'choice'; title: string; body?: string; icon?: string; options: Opt[]; grid?: boolean }
  | { kind: 'player'; title: string; body?: string; icon?: string; ids: string[] }
  | { kind: 'number'; title: string; body?: string; icon?: string; min: number; max: number }
  | { kind: 'game'; game: PhoneGame; title: string; text: string; icon: string; duration: number; seed: number }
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

export type View = {
  lang: 'fr' | 'en'
  theme: 'xmas' | 'halloween'
  icons: { gift: string; star: string; ride: string }
  /** lobby: joining · game: playing · full: a game is running without this phone */
  phase: 'lobby' | 'game' | 'full'
  lobby?: { me?: Face & { ready: boolean }; avatars: string[]; colors: string[]; taken: string[]; count: number }
  me?: Me
  crew?: { name: string; members: Face[]; stars: number; gifts: number; rank: number; teams: number }
  players?: Face[]
  driver?: Face
  round?: number
  rounds?: number
  prompt?: Prompt
}

/** Phone → game. `from` is added by the relay. */
export type FromPhone =
  | { t: 'hello' }
  | { t: 'bye' }
  | { t: 'join'; name: string; avatar: string; color: string }
  | { t: 'ready'; on: boolean }
  | { t: 'answer'; q: number; v: number | string }
  | { t: 'live'; q: number; v: number; label?: string }

/** Game → phone. */
export type ToPhone = { t: 'view'; view: View } | { t: 'portraits'; map: Record<string, string> }
