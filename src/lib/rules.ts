// Pure game rules: no DOM, no Svelte. Tested by rules.test.ts.

export type TileKind = 'start' | 'candy' | 'blood' | 'hex' | 'duel' | 'portal' | 'crypt' | 'party' | 'confess'
export type Mood = 'night' | 'blood' | 'blackout' | 'rave' | 'witching'
export type Drink = number | 'shot' | 'bottoms' | 'waterfall'

export interface Effect {
  kind: 'shield' | 'buddy' | 'six' | 'double' | 'mirror' | 'rule'
  rounds: number
  target?: string
  label?: string
}

export interface Player {
  id: string
  name: string
  color: string
  avatar: string
  pos: number
  souls: number
  sips: number
  shots: number
  bottoms: number
  given: number
  effects: Effect[]
}

export interface Game {
  players: Player[]
  turn: number
  round: number
  rounds: number
  mood: Mood
  moodRounds: number
  lastEvent: string
  started: boolean
  over: boolean
}

const LETTERS: Record<string, TileKind> = {
  S: 'start', C: 'candy', B: 'blood', H: 'hex', D: 'duel', P: 'portal', X: 'crypt', G: 'party', T: 'confess',
}
// Generated once with constraints: no two same tiles touch, every stretch of 5 has a drink and a reward.
export const BOARD: TileKind[] = [...'SBHCBTCBDTCHXGBHCDGBPTCHXHDTHCGBGHPCBTCPGDXHCBDC'].map((c) => LETTERS[c])

export const TILE_INFO: Record<TileKind, { icon: string; name: [string, string]; color: string }> = {
  start: { icon: '🏚️', name: ['The Gate', 'La Grille'], color: '#f5f0ff' },
  candy: { icon: '🍬', name: ['Candy', 'Bonbons'], color: '#ffb000' },
  blood: { icon: '🩸', name: ['Blood Offering', 'Offrande de sang'], color: '#ff1f4b' },
  hex: { icon: '🃏', name: ['Hex Card', 'Carte maléfice'], color: '#a35cff' },
  duel: { icon: '⚔️', name: ['Duel', 'Duel'], color: '#ff6a00' },
  portal: { icon: '🌀', name: ['Portal', 'Portail'], color: '#00e5ff' },
  crypt: { icon: '⚰️', name: ['The Crypt', 'La Crypte'], color: '#4a5a6a' },
  party: { icon: '👻', name: ['Haunting', 'Hantise'], color: '#3dff8a' },
  confess: { icon: '🕯️', name: ['Confession', 'Confession'], color: '#ff4fd8' },
}

export const LAP_BONUS = 5

/** Positions visited moving `steps` (negative = backwards), plus whether the Gate was passed forwards. */
export function walk(from: number, steps: number, n = BOARD.length) {
  const path: number[] = []
  let pos = from
  let lapped = false
  const dir = Math.sign(steps)
  for (let i = 0; i < Math.abs(steps); i++) {
    pos = (pos + dir + n) % n
    if (dir > 0 && pos === 0) lapped = true
    path.push(pos)
  }
  return { path, to: pos, lapped }
}

export interface DrinkHit {
  id: string
  drink: Drink
  why?: string
}

/** Who actually drinks what once shields, mirrors, buddies and the Blood Moon apply. Mutates effects and stats. */
export function resolveDrink(g: Game, id: string, drink: Drink, why?: string): DrinkHit[] {
  const hits: DrinkHit[] = []
  const seen = new Set<string>()
  const go = (pid: string, d: Drink, reason?: string) => {
    if (seen.has(pid)) return
    seen.add(pid)
    const p = g.players.find((x) => x.id === pid)
    if (!p) return
    const shield = p.effects.find((e) => e.kind === 'shield')
    if (shield) {
      p.effects.splice(p.effects.indexOf(shield), 1)
      hits.push({ id: pid, drink: 0, why: '🧄' })
      return
    }
    const mirror = p.effects.find((e) => e.kind === 'mirror')
    if (mirror) {
      p.effects.splice(p.effects.indexOf(mirror), 1)
      const i = g.players.indexOf(p)
      const next = g.players[(i + 1) % g.players.length]
      if (next.id !== pid) return go(next.id, d, `🪞 ${p.name}`)
    }
    if (typeof d === 'number' && g.mood === 'blood') d *= 2
    if (typeof d === 'number') p.sips += d
    else if (d === 'shot') p.shots++
    else if (d === 'bottoms') p.bottoms++
    else p.sips += 3
    hits.push({ id: pid, drink: d, why: reason })
    for (const e of p.effects) if (e.kind === 'buddy' && e.target) go(e.target, d, `🩸 ${p.name}`)
  }
  go(id, drink, why)
  return hits
}

export function drinkLabel(d: Drink, fr = false) {
  if (d === 'shot') return fr ? 'un SHOT' : 'a SHOT'
  if (d === 'bottoms') return fr ? 'CUL SEC' : 'BOTTOMS UP'
  if (d === 'waterfall') return fr ? 'CASCADE' : 'WATERFALL'
  return fr ? (d === 1 ? '1 gorgée' : `${d} gorgées`) : d === 1 ? '1 sip' : `${d} sips`
}

/** End of a full round: tick effect and mood timers. */
export function tickRound(g: Game) {
  for (const p of g.players) {
    for (const e of p.effects) e.rounds--
    p.effects = p.effects.filter((e) => e.rounds > 0)
  }
  if (g.moodRounds > 0 && --g.moodRounds === 0) g.mood = 'night'
}

export function ranking(players: Player[]) {
  return [...players].sort((a, b) => b.souls - a.souls || a.sips - b.sips)
}

/** In-game clock: 21:00 at round 1, midnight after the last round. */
export function clockTime(round: number, rounds: number) {
  const mins = Math.min(180, Math.round(((round - 1) / rounds) * 180))
  const h = 21 + Math.floor(mins / 60)
  return { h: h === 24 ? 0 : h, m: mins % 60, frac: mins / 180 }
}
