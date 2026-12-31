import type { Cue } from '../phone/games/logic'
import './theme' // first: it picks the map the board is built from
import { BOARD, driverOf, teamOf, type Game, type Player, type Drink, type Suit } from './rules'

export const game: Game = $state({
  players: [],
  teams: [],
  turn: 0,
  round: 1,
  rounds: 12,
  mood: 'night',
  moodRounds: 0,
  lastEvent: '',
  started: false,
  over: false,
  stars: [],
  piles: Array(BOARD.length).fill(0),
})

export type Tone = 'good' | 'bad' | 'scary' | 'party' | 'neutral'
export type Result = { name: string; score: string }
/** One player in a simultaneous phone minigame, as the big screen shows it. */
export type LiveRow = { pid: string; progress: number; label: string; done: boolean; rank?: number }
/** One line of the on-screen "what just happened" popup. */
export type Hit = { pid: string; icon: string; text: string; tone: 'drink' | 'gain' | 'loss' | 'block' | 'item' }

/** The middle of a poll: cards on the table, two sides of which one gets crushed, rock-paper-scissors against the host, or nothing. */
export type PollStage =
  | { type: 'cards'; cards: { rank: number; suit: Suit; up: boolean }[] }
  | { type: 'sides'; crushed: number | null }
  | { type: 'rps'; host: number | null }
  | { type: 'none' }

/** What the overlay shows. The director sets it, the UI renders it. */
export type Stage =
  /** Hidden things (0..1 on the screen) and everybody's light. `found`: who has the target, in order. */
  | { type: 'torch'; things: { icon: string; x: number; y: number }[]; target: number; lights: Record<string, { x: number; y: number }>; found: string[]; show: boolean }
  /** `good`: who found the shared picture, in order. */
  | { type: 'match'; cards: number[][]; round: number; good: string[] }
  /** Everything else comes from the seed. */
  | { type: 'pose'; cues: Cue[]; lives: Record<string, number> }
  /** `gone`: when a cup was hit. `gold`: the one worth 3. Balls fly for FLY ms from `at`. */
  | { type: 'pong'; gone: number[]; gold: number; lanes: Record<string, number>; balls: { id: number; pid: string; u: number; d: number; at: number; hit: boolean }[] }
  | { type: 'photo'; hue: number; name: string; shots: { pid: string; src: string; score: number }[]; done: boolean }
  | { type: 'draw'; done: string[] }

export type Panel =
  | { kind: 'banner'; player: Player; index: number }
  | { kind: 'rng'; title: string; who: string; done: boolean; outcome: string }
  | { kind: 'hits'; title?: string; icon?: string; items: Hit[] }
  | { kind: 'menu'; title: string; body: string; icon: string; options: { icon?: string; label: string; sub?: string; off?: boolean }[]; index: number }
  | { kind: 'card'; title: string; body: string; icon: string; tone: Tone; sub?: string; a?: string; b?: string; flip?: number; hint?: string; who?: { pid: string; mark: string }[] }
  | { kind: 'pick'; title: string; body: string; ids: string[]; index: number; icon: string; auto?: boolean }
  | { kind: 'timer'; title: string; body: string; icon: string; seconds: number; start: number }
  | { kind: 'hotskull'; title: string; category: string; holder: string; start: number; fuse: number; boom: boolean }
  | { kind: 'bats'; title: string; count: number; start: number; duration: number; reveal: boolean; seed: number }
  | { kind: 'live'; title: string; icon: string; text: string; start: number; rows: LiveRow[]; done: boolean }
  /** Everybody's phone is a needle. `hidden` until the end of a round without looking; `good` once it is judged. `ring`: who is around it. */
  | { kind: 'compass'; title: string; body: string; icon: string; start: number; ms: number; dirs: Record<string, number>; hidden: boolean; good: string[] | null; lead?: string; ring?: string[]; points: Record<string, number> }
  /** Tug of war. `pos` goes from -1 (first team wins) to 1. `pulls`: when each player last pulled. */
  | { kind: 'tug'; title: string; text: string; icon: string; start: number; ms: number; pos: number; teams: [string[], string[]]; pulls: Record<string, number>; boost: [number, number]; won: 0 | 1 | null }
  /** Everybody plays on the TV at once (together.ts). `points` and `out` are shown under each character, `stage` is the game itself. */
  | { kind: 'crowd'; title: string; body: string; icon: string; start: number; ms: number; ids: string[]; points: Record<string, number>; out: string[]; stage: Stage }
  /** A fork in the road: main road or side quest (`scene.fork` lights both on the board). */
  | { kind: 'fork'; title: string; who: string; options: { icon: string; label: string; sub: string }[]; index: number }
  /** A question everyone answers live (answers in `polls`, phones.svelte.ts). `stage` is what the middle of the screen shows. */
  | { kind: 'poll'; title: string; body: string; icon: string; options: { icon?: string; label: string; /** Shows this player's face. */ pid?: string; /** Their drawing. */ draw?: string }[]; ids: string[]; out: string[]; start: number; ms: number; reveal: number[] | null; stage: PollStage; points?: Record<string, number> }
  /** A 3D game with the phones as gamepads (src/arena). */
  | { kind: 'arena'; game: string; title: string; text: string; icon: string; start: number; ms: number; phase: 'intro' | 'play' | 'done'; scores: Record<string, number>; out: string[] }
  /** The tutorial's little host (src/lib/tutorial.ts). */
  | { kind: 'guide'; step: number; steps: number; title: string; body: string }
  | { kind: 'final'; ranking: Player[] }

export const ui = $state({
  panel: null as Panel | null,
  /** What just happened on the road, shown for a moment while the game carries on. */
  pops: [] as { id: number; title?: string; icon?: string; items: Hit[] }[],
  toasts: [] as { id: number; text: string; color: string; pid?: string }[],
})

export const scene = $state({
  focus: null as string | null, // player id the camera follows, null = overview
  diceZoom: false,
  scare: 0, // bump to trigger a jumpscare
  flash: 0, // bump for lightning
  shake: 0,
  /** Who asked for the whole board from their phone: the camera steps back and the panels make way. */
  wide: null as string | null,
  celebrate: 0, // bump for fireworks
  fork: null as number[] | null, // the two tiles a driver can step on
  /** Where the camera looks instead of the usual, for the tutorial: a world point and how far from it. */
  look: null as { at: [number, number, number]; dist: number } | null,
  intro: 0, // performance.now() when the gate opens: the camera flies from the lineup into the board
})

/** Nothing on screen but the board, or a panel that waits for one person: anyone may ask for the whole view (`scene.wide`). */
export const boardFree = () =>
  game.started && !game.over && !scene.diceZoom && !scene.look && (!ui.panel || ['banner', 'card', 'fork', 'pick', 'menu', 'hits'].includes(ui.panel.kind))

export { AVATARS } from './theme'
export const COLORS = ['#ff3b5c', '#ffb000', '#3dff8a', '#00e5ff', '#a35cff', '#ff4fd8', '#ff7a1a', '#c6ff3d', '#5c7cff', '#f2ead6', '#c0262d', '#0f9d76', '#2747d9', '#b08968', '#8fa3b8', '#ffc9de']

/**
 * The setup lineup, filled by phones joining. `id` is the phone's id (it becomes the player id),
 * `born` drives the rise-from-the-grave animation.
 */
export type LobbyEntry = { key: number; id: string; name: string; avatar: string; color: string; born: number; ready: boolean }
export const lobby = $state({ players: [] as LobbyEntry[], crew: 1 })

let toastId = 0
/** With a player id the toast slides out of that player's leaderboard row; without, it's a general notice. */
export function toast(text: string, color = '#fff', pid?: string) {
  const id = ++toastId
  ui.toasts.push({ id, text, color, pid })
  if (ui.toasts.length > 12) ui.toasts.shift()
  setTimeout(() => (ui.toasts = ui.toasts.filter((t) => t.id !== id)), pid ? 4500 : 6000)
}

export const byId = (id: string) => game.players.find((p) => p.id === id)!
/** The player at the reins of the vehicle on turn. */
export const current = () => driverOf(game)
/** The vehicle a player rides (or the one on turn). */
export const vehicle = (p: Player = current()) => teamOf(game, p.id)
/** Crews are a thing (more than one player per vehicle somewhere). */
export const crews = () => game.teams.some((t) => t.members.length > 1)

const SAVE = 'midnight-crypt-save-2'
export function save() {
  try {
    localStorage.setItem(SAVE, JSON.stringify(game))
  } catch {}
}
export function loadSave(): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(SAVE) ?? 'null')
    // A save from another map (the theme changed since) can't be resumed.
    return g?.started && !g.over && Array.isArray(g.teams) && g.piles?.length === BOARD.length ? g : null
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
let tossResolve: ((v: number) => void) | null = null
/** Throws the physical coin or d20 (Rng3D.svelte); resolves with what lands face up (coin: 1 = heads). */
export function toss(type: 'coin' | 'd20') {
  return new Promise<number>((r) => {
    tossResolve = r
    Object.assign(rng3d, { type, value: 0, start: performance.now(), duration: 0 })
  })
}
export function settleToss(v: number) {
  rng3d.value = v
  tossResolve?.(v)
  tossResolve = null
}

/** `faces`: what the six faces read (a character die); null = classic pips. */
export const dice = $state({ nonce: 0, count: 1, values: [] as number[], faces: null as number[] | null, shown: false })
let diceResolve: ((v: number[]) => void) | null = null
export function rollDice(count: number, faces: number[] | null = null) {
  return new Promise<number[]>((r) => {
    diceResolve = r
    dice.count = count
    dice.faces = faces
    dice.values = []
    dice.shown = true
    dice.nonce++
  })
}
export function settleDice(v: number[]) {
  dice.values = v
  diceResolve?.(v)
  diceResolve = null
}
