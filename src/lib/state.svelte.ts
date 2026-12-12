import { BOARD, type Game, type Player, type Drink, type Rng, type Suit } from './rules'

export const game: Game = $state({
  players: [],
  turn: 0,
  round: 1,
  rounds: 12,
  mood: 'night',
  moodRounds: 0,
  lastEvent: '',
  started: false,
  over: false,
  pos: 0,
  star: 24,
  piles: Array(BOARD.length).fill(0),
  wild: 'coin',
})

export type Tone = 'good' | 'bad' | 'scary' | 'party' | 'neutral'
export type Result = { name: string; score: string }
/** One line of the on-screen "what just happened" popup. */
export type Hit = { pid: string; icon: string; text: string; tone: 'drink' | 'gain' | 'loss' | 'block' | 'item' }

/** What the overlay shows. The director sets it, the UI renders it. */
export type Panel =
  | { kind: 'banner'; player: Player; index: number }
  | { kind: 'rng'; title: string; who: string; done: boolean; outcome: string }
  | { kind: 'hits'; title?: string; icon?: string; items: Hit[] }
  | { kind: 'pass'; player: Player; title: string; icon: string }
  | { kind: 'menu'; title: string; body: string; icon: string; options: { icon: string; label: string; sub?: string; off?: boolean }[]; index: number }
  | { kind: 'mash'; title: string; who: string; start: number; duration: number; count: number; results: Result[] }
  | { kind: 'alt'; title: string; who: string; start: number; duration: number; count: number; want: 'A' | 'B'; slip: number; results: Result[] }
  | { kind: 'blind'; title: string; who: string; start: number; target: number; stopped?: number; results: Result[] }
  | { kind: 'card'; title: string; body: string; icon: string; tone: Tone; sub?: string; a?: string; b?: string; flip?: number }
  | { kind: 'pick'; title: string; body: string; ids: string[]; index: number; icon: string; auto?: boolean }
  | { kind: 'timer'; title: string; body: string; icon: string; seconds: number; start: number }
  | { kind: 'pendulum'; title: string; who: string; start: number; speed: number; stopped?: number; results: Result[] }
  | { kind: 'reaction'; title: string; who: string; phase: 'wait' | 'go' | 'done' | 'early'; ms?: number; results: Result[] }
  | { kind: 'seance'; title: string; who: string; seq: ('A' | 'B')[]; shown: number; lit: 'A' | 'B' | null; input: number; phase: 'show' | 'input' | 'fail' | 'win' }
  | { kind: 'hotskull'; title: string; category: string; holder: string; start: number; fuse: number; boom: boolean }
  | { kind: 'bats'; title: string; count: number; start: number; duration: number; reveal: boolean; seed: number }
  | { kind: 'grave'; title: string; who: string; current: number; next?: number; streak: number; target: number; result?: 'right' | 'wrong' }
  | { kind: 'final'; ranking: Player[] }

export const ui = $state({
  panel: null as Panel | null,
  toasts: [] as { id: number; text: string; color: string; pid?: string }[],
  subtitle: '',
})

export const scene = $state({
  focus: null as string | null, // player id the camera follows, null = overview
  diceZoom: false,
  scare: 0, // bump to trigger a jumpscare
  flash: 0, // bump for lightning
  shake: 0,
  celebrate: 0,
  intro: 0, // performance.now() when the gate opens: the camera flies from the lineup into the board
})

export const AVATARS = ['character-vampire', 'character-skeleton', 'character-zombie', 'character-ghost', 'character-keeper']
export const COLORS = ['#ff3b5c', '#ffb000', '#3dff8a', '#00e5ff', '#a35cff', '#ff4fd8', '#ff7a1a', '#c6ff3d', '#5c7cff', '#f2ead6']

/** The setup lineup, before the game exists. `born` drives the rise-from-the-grave animation. */
const LOBBY = 'midnight-crypt-lobby'
function loadLobby() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOBBY) ?? 'null')
    if (Array.isArray(saved) && saved.length >= 2) return saved.map((p, i) => ({ ...p, key: i + 1, born: 0 }))
  } catch {}
  return [
    { key: 1, name: 'Tim', avatar: AVATARS[0], color: COLORS[0], born: 0 },
    { key: 2, name: '', avatar: AVATARS[1], color: COLORS[1], born: 0 },
    { key: 3, name: '', avatar: AVATARS[2], color: COLORS[2], born: 0 },
  ]
}
export const lobby = $state({ players: loadLobby() as { key: number; name: string; avatar: string; color: string; born: number }[] })

let toastId = 0
/** With a player id the toast slides out of that player's leaderboard row; without, it's a general notice. */
export function toast(text: string, color = '#fff', pid?: string) {
  const id = ++toastId
  ui.toasts.push({ id, text, color, pid })
  if (ui.toasts.length > 12) ui.toasts.shift()
  setTimeout(() => (ui.toasts = ui.toasts.filter((t) => t.id !== id)), pid ? 4500 : 6000)
}

export const byId = (id: string) => game.players.find((p) => p.id === id)!
export const current = () => game.players[game.turn]

const SAVE = 'midnight-crypt-save'
export function save() {
  try {
    localStorage.setItem(SAVE, JSON.stringify(game))
  } catch {}
}
export function loadSave(): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(SAVE) ?? 'null')
    // Saves from the Halloween version have no sleigh: ignore them.
    return g?.started && !g.over && Array.isArray(g.piles) ? g : null
  } catch {
    return null
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(SAVE)
  } catch {}
}

/**
 * Saves the game on every change (debounced) and once more when the tab goes away, and asks the
 * browser to confirm before closing a tab with a game in progress. Resuming replays the current
 * player's turn from its start.
 */
export function installAutosave() {
  const live = () => game.started && !game.over
  let timer = 0
  $effect.root(() => {
    $effect(() => {
      const json = JSON.stringify(game)
      if (!live()) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        try {
          localStorage.setItem(SAVE, json)
        } catch {}
      }, 300) as unknown as number
    })
    $effect(() => {
      const json = JSON.stringify(lobby.players.map(({ name, avatar, color }) => ({ name, avatar, color })))
      try {
        localStorage.setItem(LOBBY, json)
      } catch {}
    })
  })
  addEventListener('pagehide', () => live() && save())
  addEventListener('visibilitychange', () => document.hidden && live() && save())
  addEventListener('beforeunload', (e) => {
    if (!live()) return
    save()
    e.preventDefault()
    e.returnValue = ''
  })
}

export type { Drink }

// Dice: the director asks, the physics scene answers once the dice settle.
/** The coin, roulette, card and d20 drawn in 3D on the altar. `type` null = nothing showing. */
export const rng3d = $state({ type: null as null | 'coin' | 'wheel' | 'card' | 'd20', value: 0, suit: '♥' as Suit, start: 0, duration: 0 })

/** `faces`: what the six faces read (a character die); null = classic pips. */
export const dice = $state({ nonce: 0, count: 1, values: [] as number[], faces: null as number[] | null })
let diceResolve: ((v: number[]) => void) | null = null
export function rollDice(count: number, faces: number[] | null = null) {
  return new Promise<number[]>((r) => {
    diceResolve = r
    dice.count = count
    dice.faces = faces
    dice.values = []
    dice.nonce++
  })
}
export function settleDice(v: number[]) {
  dice.values = v
  diceResolve?.(v)
  diceResolve = null
}
