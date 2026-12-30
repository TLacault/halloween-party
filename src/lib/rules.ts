// Pure game rules: no DOM, no Svelte. Tested by rules.test.ts.

export type TileKind = 'start' | 'gift' | 'punch' | 'krampus' | 'duel' | 'chimney' | 'naughty' | 'party' | 'shop' | 'game' | 'jackpot' | 'trap'
/** `fever` = the last round, everything pays double. `evil` = every pile on the road turned bad. `blackout` = lights out.
 *  `rush` = everyone moves further. */
export type Mood = 'night' | 'mulled' | 'blizzard' | 'aurora' | 'fever' | 'evil' | 'blackout' | 'rush'
export type Drink = number | 'shot' | 'bottoms' | 'waterfall'
/** The randomizers. Two random ones are offered each turn; the others are bought as items. */
export type Rng = 'die' | 'double' | 'coin' | 'wheel' | 'card' | 'd20'
export const RNGS: Rng[] = ['die', 'double', 'coin', 'wheel', 'card', 'd20']
/** Bag items. A randomizer in the bag is a ticket: it can be rolled once, on top of the two offered. */
export type Item = 'glove' | 'bell' | 'compass' | 'stocking' | 'cracker' | 'key' | 'velvet' | Rng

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
  /** Gifts taken from other players, for the titles at the end. */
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
  /** Tiles where a star waits to be bought (several at once). */
  stars: number[]
  /** Per tile: gifts lying on the road (>0), a lump of coal (<0), or nothing. Collected by whichever vehicle passes over. */
  piles: number[]
}

const LETTERS: Record<string, TileKind> = {
  S: 'start', C: 'gift', B: 'punch', H: 'krampus', D: 'duel', P: 'chimney', X: 'naughty', G: 'party', M: 'shop', A: 'game', J: 'jackpot', T: 'trap',
}

// ─── The board: a loop of tiles, plus side quests that leave it and merge back further on ───────────
export type ZoneId = 'disco' | 'bar' | 'arcade' | 'casino' | 'roller' | 'rooftop'
/** The districts of the New Year map, in walking order. Each has its own props, lights and games. */
export const ZONE_INFO: Record<ZoneId, { icon: string; name: [string, string]; text: [string, string]; color: string }> = {
  disco: { icon: '🪩', name: ['The Dancefloor', 'Le Dancefloor'], text: ['Rhythm and party games', 'Rythme et jeux de groupe'], color: '#ff3ea5' },
  bar: { icon: '🍾', name: ['The Champagne Bar', 'Le Bar à champagne'], text: ['Where the glasses fill up', 'Là où les verres se remplissent'], color: '#ffc531' },
  arcade: { icon: '🕹️', name: ['The Arcade', "La Salle d'arcade"], text: ['3D games, everyone at once', 'Des jeux 3D, tous en même temps'], color: '#00e5ff' },
  casino: { icon: '🎰', name: ['The Casino', 'Le Casino'], text: ['Bets, cards and jackpots', 'Paris, cartes et jackpots'], color: '#ff2d3f' },
  roller: { icon: '🛼', name: ['The Roller Rink', 'La Piste de roller'], text: ['Duels and races', 'Duels et courses'], color: '#a35cff' },
  rooftop: { icon: '🎆', name: ['The Rooftop', 'Le Rooftop'], text: ['Fireworks and big bets', "Feux d'artifice et gros paris"], color: '#3d7bff' },
}
export interface Quest {
  id: 'vip' | 'backstage' | 'secret' | 'alley' | 'express'
  /** Main tile it leaves from and the main tile it lands on. */
  from: number
  to: number
  letters: string
  icon: string
  name: [string, string]
  text: [string, string]
}
interface BoardMap { loop: string; zones: ZoneId[]; quests: Quest[]; stars: number }
const MAPS: Record<'classic' | 'disco', BoardMap> = {
  classic: { loop: 'SHDABCAGHCBPCXHDBMCDCDBXABCPHGMBCXHDGBCHBHPMCGBC', zones: [], quests: [], stars: 2 },
  // 12 tiles per zone. No two same tiles touch; every stretch of 6 has a drink and a gift.
  disco: {
    loop: 'SCGBAHCDBMAC' + 'BCHBXCBMGBCD' + 'ACBADCAHBACM' + 'JBCHJDCBXJMC' + 'DBCPDHCBDCBA' + 'GCBJHCMBXCAB',
    zones: ['disco', 'bar', 'arcade', 'casino', 'roller', 'rooftop'],
    stars: 4,
    quests: [
      { id: 'vip', from: 5, to: 13, letters: 'CJCACJ', icon: '🎟️', name: ['The VIP Lane', "L'Allée VIP"], text: ['Presents, jackpots, and a cheaper star at the end. The bouncer wants a tip.', 'Des cadeaux, des jackpots et une étoile en promo au bout. Le videur veut un pourboire.'] },
      { id: 'backstage', from: 17, to: 26, letters: 'TCXTCJT', icon: '🎭', name: ['Backstage', 'Les Coulisses'], text: ['Full of traps, but for the others.', 'Plein de pièges, mais pour les autres.'] },
      { id: 'secret', from: 29, to: 38, letters: 'ACADACA', icon: '👾', name: ['The Secret Level', 'Le Niveau secret'], text: ['One game after another, with gifts to win.', 'Des jeux à la chaîne, avec des cadeaux à gagner.'] },
      { id: 'alley', from: 42, to: 51, letters: 'XCJXTCJ', icon: '🌃', name: ['The Back Alley', 'La Ruelle'], text: ['Double your gifts at the end, or lose half.', 'Au bout, tu doubles tes cadeaux ou tu en perds la moitié.'] },
      { id: 'express', from: 55, to: 67, letters: 'DCBDCB', icon: '⚡', name: ['The Express Lane', 'La Voie express'], text: ['A short cut, straight to the rooftop.', 'Un raccourci direct vers le rooftop.'] },
    ],
  },
}

// Live bindings: theme.ts picks the map once, before anything reads them.
/** Every tile: the main loop first (0 = start), then the side quests one after another. */
export let BOARD: TileKind[] = []
/** Tiles on the main loop. */
export let LOOP = 0
export let QUESTS: Quest[] = []
/** Where each tile leads. Two entries = a fork: the main road first, the side quest second. */
export let NEXT: number[][] = []
export let PREV: number[] = []
/** District of each tile (null on the classic maps). */
export let ZONES: (ZoneId | null)[] = []
/** Side quest each tile belongs to. */
export let QUEST_AT: (Quest | null)[] = []
let MAP_STARS = 1

export function useMap(id: 'classic' | 'disco') {
  const m = MAPS[id]
  LOOP = m.loop.length
  QUESTS = m.quests
  MAP_STARS = m.stars
  BOARD = [...m.loop].map((c) => LETTERS[c])
  NEXT = BOARD.map((_, i) => [(i + 1) % LOOP])
  PREV = BOARD.map((_, i) => (i - 1 + LOOP) % LOOP)
  ZONES = BOARD.map((_, i) => m.zones[Math.floor((i / LOOP) * m.zones.length)] ?? null)
  QUEST_AT = BOARD.map(() => null)
  for (const q of m.quests) {
    let at = q.from
    for (const c of q.letters) {
      const i = BOARD.push(LETTERS[c]) - 1
      NEXT[at].push(i)
      NEXT.push([])
      PREV.push(at)
      ZONES.push(ZONES[q.from])
      QUEST_AT.push(q)
      at = i
    }
    NEXT[at].push(q.to)
  }
}
useMap('disco')
/** The tiles of a side quest, in order. */
export const questTiles = (q: Quest) => QUEST_AT.flatMap((x, i) => (x === q ? [i] : []))

export const TILE_INFO: Record<TileKind, { icon: string; name: [string, string]; color: string }> = {
  start: { icon: '🏠', name: ['North Pole', 'Pôle Nord'], color: '#f5f0ff' },
  gift: { icon: '🎁', name: ['Gift', 'Cadeau'], color: '#ffc531' },
  punch: { icon: '🍷', name: ['Mulled Wine', 'Vin chaud'], color: '#e01e3c' },
  krampus: { icon: '😈', name: ['Kramptus Card', 'Carte Kramptus'], color: '#a35cff' },
  duel: { icon: '❄️', name: ['Snowball Duel', 'Duel de boules de neige'], color: '#5cc8ff' },
  chimney: { icon: '🧱', name: ['Chimney', 'Cheminée'], color: '#ff7a1a' },
  naughty: { icon: '📜', name: ['Naughty List', 'Liste des vilains'], color: '#3a4250' },
  party: { icon: '🎄', name: ['Christmas Eve', 'Veillée'], color: '#1fbf5f' },
  shop: { icon: '🛍️', name: ['Christmas Market', 'Marché de Noël'], color: '#00e5c8' },
  game: { icon: '🎮', name: ['Game Time', 'Tous au jeu'], color: '#ff4fd8' },
  jackpot: { icon: '🎰', name: ['Jackpot', 'Jackpot'], color: '#ffe14d' },
  trap: { icon: '💣', name: ['Trap', 'Piège'], color: '#ff5a36' },
}

/** What everyone starts with (Setup.svelte). */
export const START_GIFTS = 10
export const LAP_BONUS = 5
export const STAR_PRICE = 20
/** The same star at the end of the VIP lane. */
export const VIP_PRICE = 14
/** The most a won double or nothing can pay. */
export const ALLEY_MAX = 15
/** Gifts for a group game, best first. Stars are never won, only bought. */
export const GAME_PRIZE = [10, 8, 6, 4, 3]
export const MAX_ITEMS = 3

/** Positions visited moving `steps` (negative = backwards), plus whether the start was passed forwards.
 *  `choose` settles the forks (main road by default). The director walks step by step and asks the driver. */
export function walk(from: number, steps: number, choose = (options: number[]) => options[0]) {
  const path: number[] = []
  let pos = from
  let lapped = false
  for (let i = 0; i < Math.abs(steps); i++) {
    pos = steps < 0 ? PREV[pos] : NEXT[pos].length > 1 ? choose(NEXT[pos]) : NEXT[pos][0]
    if (steps > 0 && pos === 0) lapped = true
    path.push(pos)
  }
  return { path, to: pos, lapped }
}

/** Steps to walk from a tile to every other one, going forward by the shortest road. */
export function distances(from: number) {
  const d = BOARD.map(() => Infinity)
  d[from] = 0
  for (const q = [from]; q.length; ) {
    const i = q.shift()!
    for (const j of NEXT[i]) if (d[j] === Infinity) (d[j] = d[i] + 1), q.push(j)
  }
  return d
}

// ─── Randomizers ───────────────────────────────────────────────────────────
export interface Segment {
  steps: number
  gifts?: number
  drink?: Drink
}
/** The roulette: risk and reward next to each other. */
export const WHEEL: Segment[] = [
  { steps: 2 }, { steps: 10, drink: 3 }, { steps: 4 }, { steps: 0, drink: 'shot' }, { steps: 6 }, { steps: 7, drink: 4 },
  { steps: 12, drink: 'shot' }, { steps: 3, gifts: 4 }, { steps: 8 }, { steps: 9, drink: 'shot' }, { steps: 5 }, { steps: 1, gifts: 6 },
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

/** Piles on the road: more vehicles, more to pick up. */
export const pileCount = (g: Game) => Math.round(BOARD.length / 5 + g.teams.length)
/** Tops up the road: gift piles and coal on empty tiles, never on the start or under a star. */
export function scatterPiles(g: Game, gifts = pileCount(g), coal = 0, rnd = Math.random) {
  const free = () => {
    const ids = g.piles.map((v, i) => (v === 0 && i !== 0 && !g.stars.includes(i) && !g.teams.some((t) => t.pos === i) ? i : -1)).filter((i) => i >= 0)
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

/** Stars for sale at once: enough that a full table isn't fighting over two of them. */
export const starCount = (g: Game) => Math.max(MAP_STARS, Math.ceil(g.teams.length * 0.6))

/** Tops the board up to `starCount` stars: each a few steps ahead of every vehicle and away from the others, never on the start.
 *  Half of them land within two or three turns of the crew that comes last, so few end the night with none. */
export function placeStars(g: Game, rnd = Math.random, not = -1) {
  while (g.stars.length < starCount(g)) {
    const from = [...g.teams.map((t) => distances(t.pos)), ...g.stars.map(distances)]
    let ok: number[] = []
    for (let d = 5; !ok.length && d >= 0; d--) ok = BOARD.map((_, i) => i).filter((i) => i !== 0 && i !== not && !g.stars.includes(i) && from.every((x) => x[i] >= d))
    const last = distances(teamRanking(g).at(-1)!.pos)
    const near = rnd() < 0.5 ? ok.filter((i) => last[i] <= 15) : []
    if (near.length) ok = near
    const i = ok[Math.floor(rnd() * ok.length)]
    g.stars.push(i)
    g.piles[i] = 0
  }
}
/** The star just bought (or blown away) turns up somewhere else. */
export function moveStar(g: Game, from: number, rnd = Math.random) {
  g.stars = g.stars.filter((i) => i !== from)
  placeStars(g, rnd, from)
}
/** The nearest star ahead of a tile. */
export function nextStar(g: Game, from: number) {
  const d = distances(from)
  return [...g.stars].sort((a, b) => (d[a] || Infinity) - (d[b] || Infinity))[0]
}
/** The two randomizers offered this turn. */
export function offer(rnd = Math.random): [Rng, Rng] {
  const a = Math.floor(rnd() * RNGS.length)
  const b = (a + 1 + Math.floor(rnd() * (RNGS.length - 1))) % RNGS.length
  return [RNGS[a], RNGS[b]]
}
