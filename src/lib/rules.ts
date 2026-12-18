// Pure game rules: no DOM, no Svelte. Tested by rules.test.ts.

export type TileKind = 'start' | 'gift' | 'punch' | 'krampus' | 'duel' | 'chimney' | 'naughty' | 'party' | 'mistletoe' | 'shop'
export type Mood = 'night' | 'mulled' | 'blizzard' | 'aurora' | 'midnight'
export type Drink = number | 'shot' | 'bottoms' | 'waterfall'
export type Item = 'glove' | 'bell' | 'compass' | 'stocking' | 'cracker' | 'key'
/** The randomizers. `die` is the player's own character die; the rest are the wild ones. */
export type Rng = 'die' | 'double' | 'coin' | 'wheel' | 'card' | 'd20'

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
  gifts: number
  stars: number
  items: Item[]
  sips: number
  shots: number
  bottoms: number
  given: number
  /** Gifts taken from other players, for the "Grinchiest" bonus star. */
  stolen: number
  /** Round minigames won. */
  wins: number
  effects: Effect[]
}

/** A crew sharing one vehicle (1 to 4 players). Solo mode = one crew per player. */
export interface Team {
  id: string
  name: string
  color: string
  members: string[]
  /** Tile the vehicle stands on. */
  pos: number
  /** How many turns this crew has driven: members take the reins in turn. */
  drives: number
}

export interface Game {
  players: Player[]
  teams: Team[]
  /** Index of the crew on turn. */
  turn: number
  round: number
  rounds: number
  mood: Mood
  moodRounds: number
  lastEvent: string
  started: boolean
  over: boolean
  /** Tile the star waits on. */
  star: number
  /** Per tile: gifts lying on the road (>0), a lump of coal (<0), or nothing. Collected by whichever vehicle passes over. */
  piles: number[]
  /** The wild randomizer offered to the next driver, so the table can see it coming. */
  wild: Rng
}

const LETTERS: Record<string, TileKind> = {
  S: 'start', C: 'gift', B: 'punch', H: 'krampus', D: 'duel', P: 'chimney', X: 'naughty', G: 'party', T: 'mistletoe', M: 'shop',
}
// Generated once with constraints: no two same tiles touch, every stretch of 6 has a drink and a gift,
// shops, chimneys and naughty lists are spread out.
export const BOARD: TileKind[] = [...'SHDTBCTGHCBPCXHDBMCDCDBXTBCPHGMBCXHDGBCHBHPMCGBC'].map((c) => LETTERS[c])

export const TILE_INFO: Record<TileKind, { icon: string; name: [string, string]; color: string }> = {
  start: { icon: '🏠', name: ['North Pole', 'Pôle Nord'], color: '#f5f0ff' },
  gift: { icon: '🎁', name: ['Gift', 'Cadeau'], color: '#ffc531' },
  punch: { icon: '🍷', name: ['Mulled Wine', 'Vin chaud'], color: '#e01e3c' },
  krampus: { icon: '😈', name: ['Kramptus Card', 'Carte Kramptus'], color: '#a35cff' },
  duel: { icon: '❄️', name: ['Snowball Duel', 'Duel de boules de neige'], color: '#5cc8ff' },
  chimney: { icon: '🧱', name: ['Chimney', 'Cheminée'], color: '#ff7a1a' },
  naughty: { icon: '📜', name: ['Naughty List', 'Liste des vilains'], color: '#3a4250' },
  party: { icon: '🎄', name: ['Christmas Eve', 'Veillée'], color: '#1fbf5f' },
  mistletoe: { icon: '🌿', name: ['Mistletoe', 'Gui'], color: '#ff4fd8' },
  shop: { icon: '🛍️', name: ['Christmas Market', 'Marché de Noël'], color: '#00e5c8' },
}

export const LAP_BONUS = 5
export const STAR_PRICE = 15
export const MAX_ITEMS = 3

/** Positions visited moving `steps` (negative = backwards), plus whether the North Pole was passed forwards. */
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

// ─── Randomizers ───────────────────────────────────────────────────────────
/** Every character die adds up to 21 like a normal d6: same average, different gamble. */
export const SUPER_DICE: Record<string, number[]> = {
  'character-skeleton': [3, 3, 3, 4, 4, 4],
  'character-vampire': [0, 0, 1, 6, 7, 7],
  'character-zombie': [1, 1, 1, 2, 6, 10],
  'character-ghost': [1, 2, 3, 4, 5, 6],
  'character-keeper': [0, 2, 4, 4, 5, 6],
}
export const superDie = (avatar: string) => SUPER_DICE[avatar] ?? [1, 2, 3, 4, 5, 6]

export interface Segment {
  steps: number
  gifts?: number
  drink?: Drink
}
/** The roulette: risk and reward next to each other. */
export const WHEEL: Segment[] = [
  { steps: 2 }, { steps: 10, drink: 3 }, { steps: 4 }, { steps: 0, drink: 'shot' }, { steps: 6 },
  { steps: 12, drink: 'shot' }, { steps: 3, gifts: 4 }, { steps: 8 }, { steps: 5 }, { steps: 1, gifts: 6 },
]

export const SUITS = ['♥', '♦', '♣', '♠'] as const
export type Suit = (typeof SUITS)[number]
/** A card from a 52 deck: rank 1 (ace) to 13 (king). Faces walk 10. Hearts give 2 gifts, spades cost 2 sips. */
export function cardOutcome(rank: number, suit: Suit): Segment {
  return { steps: Math.min(10, rank), gifts: suit === '♥' ? 2 : undefined, drink: suit === '♠' ? 2 : undefined }
}
export const cardLabel = (rank: number) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank] ?? String(rank)

/** d20 walks half its value. A natural 20 walks 10 and the others drink, a natural 1 doesn't move and takes a shot. */
export function d20Outcome(n: number): Segment & { others?: Drink } {
  if (n === 20) return { steps: 10, others: 2 }
  if (n === 1) return { steps: 0, drink: 'shot' }
  return { steps: Math.ceil(n / 2) }
}

/** Coin: heads flies far, tails crawls and costs sips. */
export const coinOutcome = (heads: boolean): Segment => (heads ? { steps: 8 } : { steps: 1, drink: 2 })

/** Two classic dice: any 1 is a shot, a double pays 5 gifts. */
export function doubleOutcome(a: number, b: number): Segment {
  return { steps: a + b, drink: a === 1 || b === 1 ? 'shot' : undefined, gifts: a === b ? 5 : undefined }
}

// ─── Drinking ──────────────────────────────────────────────────────────────
export interface DrinkHit {
  id: string
  drink: Drink
  why?: string
}

/** Who actually drinks what once shields, mirrors, buddies and mulled-wine fever apply. Mutates effects and stats. */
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
      hits.push({ id: pid, drink: 0, why: '🧦' })
      return
    }
    const mirror = p.effects.find((e) => e.kind === 'mirror')
    if (mirror) {
      p.effects.splice(p.effects.indexOf(mirror), 1)
      const i = g.players.indexOf(p)
      const next = g.players[(i + 1) % g.players.length]
      if (next.id !== pid) return go(next.id, d, `🪞 ${p.name}`)
    }
    if (typeof d === 'number' && g.mood === 'mulled') d *= 2
    if (typeof d === 'number') p.sips += d
    else if (d === 'shot') p.shots++
    else if (d === 'bottoms') p.bottoms++
    else p.sips += 3
    hits.push({ id: pid, drink: d, why: reason })
    for (const e of p.effects) if (e.kind === 'buddy' && e.target) go(e.target, d, `🔗 ${p.name}`)
  }
  go(id, drink, why)
  return hits
}

/**
 * Moves up to `n` gifts from one player to another. A stocking shield blocks the theft (and is used up).
 * Returns how many actually changed hands.
 */
export function steal(from: Player, to: Player, n: number) {
  const shield = from.effects.find((e) => e.kind === 'shield')
  if (shield) {
    from.effects.splice(from.effects.indexOf(shield), 1)
    return 0
  }
  const k = Math.max(0, Math.min(n, from.gifts))
  from.gifts -= k
  to.gifts += k
  to.stolen += k
  return k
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

/** Stars first, then gifts, then whoever drank less. */
export function ranking(players: Player[]) {
  return [...players].sort((a, b) => b.stars - a.stars || b.gifts - a.gifts || a.sips - b.sips)
}

export const crew = (g: Game, t: Team) => t.members.map((id) => g.players.find((p) => p.id === id)!).filter(Boolean)
export const teamOf = (g: Game, pid: string) => g.teams.find((t) => t.members.includes(pid))!
/** A crew's score is the sum of its members'. */
export const teamScore = (g: Game, t: Team) =>
  crew(g, t).reduce((a, p) => ({ stars: a.stars + p.stars, gifts: a.gifts + p.gifts, sips: a.sips + p.sips }), { stars: 0, gifts: 0, sips: 0 })
export function teamRanking(g: Game) {
  const s = new Map(g.teams.map((t) => [t, teamScore(g, t)]))
  return [...g.teams].sort((a, b) => s.get(b)!.stars - s.get(a)!.stars || s.get(b)!.gifts - s.get(a)!.gifts || s.get(a)!.sips - s.get(b)!.sips)
}
/** Whose turn: the crew on turn, its members taking the reins one after another. */
export function driverOf(g: Game) {
  const t = g.teams[g.turn]
  return t && g.players.find((p) => p.id === t.members[t.drives % t.members.length])!
}

/**
 * Splits the players into crews of at most `size`, as even as possible (sizes differ by one at most).
 * The order is shuffled by `rnd` so the crews are a surprise.
 */
export function makeTeams(players: Player[], size: number, rnd = Math.random): Team[] {
  const ps = [...players]
  for (let i = ps.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[ps[i], ps[j]] = [ps[j], ps[i]]
  }
  const n = Math.max(1, Math.ceil(ps.length / Math.max(1, size)))
  const groups: Player[][] = Array.from({ length: n }, () => [])
  ps.forEach((p, i) => groups[i % n].push(p))
  return groups.map((m, i) => ({
    id: `t${i}`,
    name: m.map((p) => p.name).join(' & '),
    color: m[0].color,
    members: m.map((p) => p.id),
    pos: 0,
    drives: 0,
  }))
}

/** Tops up the road: gift piles and coal on empty tiles, never on the North Pole or under the star. */
export function scatterPiles(g: Game, gifts = 10, coal = 0, rnd = Math.random) {
  const free = () => {
    const ids = g.piles.map((v, i) => (v === 0 && i !== 0 && i !== g.star && !g.teams.some((t) => t.pos === i) ? i : -1)).filter((i) => i >= 0)
    return ids[Math.floor(rnd() * ids.length)]
  }
  while (g.piles.filter((v) => v > 0).length < gifts) {
    const i = free()
    if (i === undefined) break
    g.piles[i] = 1 + Math.floor(rnd() * 4)
  }
  while (g.piles.filter((v) => v < 0).length < coal) {
    const i = free()
    if (i === undefined) break
    g.piles[i] = -1
  }
}

/** The star lands somewhere at least 10 tiles from every vehicle (fewer when the road is crowded), never on the North Pole. */
export function placeStar(g: Game, rnd = Math.random) {
  const n = BOARD.length
  const gap = (i: number) => Math.min(...g.teams.map((t) => Math.min((i - t.pos + n) % n, (t.pos - i + n) % n)), n)
  let ok: number[] = []
  for (let d = 10; !ok.length && d >= 0; d -= 2) ok = Array.from({ length: n }, (_, i) => i).filter((i) => i !== 0 && i !== g.star && gap(i) >= d)
  g.star = ok[Math.floor(rnd() * ok.length)]
  g.piles[g.star] = 0
}

/** In-game clock: 21:00 at round 1, midnight after the last round. */
export function clockTime(round: number, rounds: number) {
  const mins = Math.min(180, Math.round(((round - 1) / rounds) * 180))
  const h = 21 + Math.floor(mins / 60)
  return { h: h === 24 ? 0 : h, m: mins % 60, frac: mins / 180 }
}
