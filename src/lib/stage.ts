// The director's primitives: put a panel on the screen, ask the right phone, show what it changed.
// director.ts (the board) and games.ts (the group games) are both written with these.
import { MAX_ITEMS, TILE_INFO, drinkLabel, resolveDrink, steal as stealRule, type Drink, type Item, type Player, type Segment, type SUITS } from './rules'
import { game, ui, scene, byId, current, vehicle, rollDice, toss, dice, rng3d, type Tone, type LiveRow, type Hit } from './state.svelte'
import { nextButtonOr, type Btn } from './input'
import { ask } from './phones.svelte'
import { adminPlayer } from './admin.svelte'
import type { Opt } from './protocol'
import { sfx, setTension } from './audio'
import { settings, tr, tx } from './settings.svelte'
import * as C from './content'
import type { Minigame } from './content'

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const SOUND: Record<Tone, () => void> = { good: sfx.good, bad: sfx.bad, scary: sfx.thunder, party: sfx.gong, neutral: () => {} }
export const fr = () => settings.lang === 'fr'
export const tileName = (k: keyof typeof TILE_INFO) => tr(TILE_INFO[k].name)
export const G = (n: number) => `${n} 🎁`

// ─── Primitives ───────────────────────────────────────────────────────────
const phoneHint = (who: Player, verb: [string, string]) => `📱 ${who.name} ${tx(verb[0], verb[1])}`

/** A beat so a double-tap doesn't skip what just appeared, then `who` taps "continue" on their phone. */
async function tapOn(who: Player, title: string, icon: string, label = tx('Continue', 'Continuer')) {
  await sleep(450)
  await ask(who.id, { kind: 'ok', title, icon, label })
}

// ─── What just happened: every drink, gift, theft and item lands in a queue, shown big on screen ──
let pending: Hit[] = []
export const queue = (p: Player, icon: string, text: string, tone: Hit['tone']) => pending.push({ pid: p.id, icon: tr(icon), text, tone })

/** Shows everything queued since the last popup, then moves on (or on a button press). */
export async function flush(title?: string, icon?: string) {
  if (!pending.length && !title) return
  const items = pending
  pending = []
  ui.panel = { kind: 'hits', title, icon: icon && tr(icon), items }
  if (items.some((h) => h.tone === 'drink')) sfx.bad()
  else if (items.some((h) => h.tone === 'gain' || h.tone === 'item')) sfx.good()
  await sleep(350)
  await nextButtonOr(Math.min(4500, 1600 + items.length * 650))
  ui.panel = null
  await sleep(150)
}

let popId = 0
/** Shows what was just queued at once, without stopping the game: what a vehicle picks up or loses on the move. */
export function pop(title?: string, icon?: string) {
  if (!pending.length && !title) return
  const id = ++popId
  ui.pops = [...ui.pops.slice(-3), { id, title, icon: icon && tr(icon), items: pending }]
  pending = []
  setTimeout(() => (ui.pops = ui.pops.filter((p) => p.id !== id)), 3200)
}

export type Say = { title: string; body: string; icon: string; tone?: Tone; sub?: string; who?: Player }

/** A card on screen; `who` (the admin by default, or the driver when there is none) taps on to move on. */
export async function announce(o: Say) {
  await flush()
  const who = o.who ?? adminPlayer() ?? current()
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: tr(o.icon), tone: o.tone ?? 'neutral', sub: o.sub, flip: Math.random(), hint: phoneHint(who, ['taps to continue', 'continue sur son téléphone']) }
  SOUND[o.tone ?? 'neutral']()
  await tapOn(who, o.title, tr(o.icon))
  ui.panel = null
}

/** A two-way card: `who` picks on their phone. Returns A for the first option, B for the second. */
export async function choose(o: Say & { a: string; b: string }): Promise<Btn> {
  await flush()
  const who = o.who ?? current()
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: tr(o.icon), tone: o.tone ?? 'neutral', sub: o.sub, a: o.a, b: o.b, flip: Math.random(), hint: phoneHint(who, ['chooses on their phone', 'choisit sur son téléphone']) }
  SOUND[o.tone ?? 'neutral']()
  await sleep(450)
  const i = await ask(who.id, { kind: 'choice', title: o.title, body: o.body, icon: tr(o.icon), options: [{ label: o.a }, { label: o.b }] })
  ui.panel = null
  return i === 1 ? 'B' : 'A'
}

export const confirm = async (title: string, body: string, icon: string, yes = tx('Yes', 'Oui'), no = tx('No', 'Non'), who?: Player) =>
  (await choose({ title, body, icon, a: yes, b: no, who })) === 'A'

/** `who` picks a player on their phone; the screen lights the chosen one. */
export async function pickFrom(title: string, body: string, icon: string, ids: string[], who = current()): Promise<Player> {
  await flush()
  ui.panel = { kind: 'pick', title, body: `${body}\n${phoneHint(who, ['chooses', 'choisit'])}`, icon, ids, index: -1 }
  const before = scene.focus
  await sleep(350)
  const id = (await ask(who.id, { kind: 'player', title, body, icon, ids })) as string
  const p = ui.panel as { index: number } | null
  if (p) p.index = ids.indexOf(id)
  scene.focus = id
  sfx.tick(true)
  await sleep(700)
  ui.panel = null
  scene.focus = before
  return byId(id)
}
/** Teammates are never the target of your own picks, unless nobody else is left. */
export function pick(title: string, body: string, icon: string, exclude: string[] = [], who = current()) {
  const mates = vehicle(who).members
  let ids = game.players.filter((p) => !exclude.includes(p.id) && !mates.includes(p.id)).map((p) => p.id)
  if (!ids.length) ids = game.players.filter((p) => !exclude.includes(p.id)).map((p) => p.id)
  return pickFrom(title, body, icon, ids, who)
}

/** A list on screen and on `who`'s phone. Options marked `off` can't be taken. Returns the index. */
export async function menu(title: string, body: string, icon: string, options: Opt[], who = current(), grid = false) {
  await flush()
  ui.panel = { kind: 'menu', title, body: `${body}\n${phoneHint(who, ['chooses', 'choisit'])}`, icon, options, index: -1 }
  await sleep(350)
  const i = (await ask(who.id, { kind: 'choice', title, body, icon, options, grid })) as number
  const p = ui.panel as { index: number } | null
  if (p) p.index = i
  sfx.tick(true)
  await sleep(500)
  ui.panel = null
  return i
}

export function drink(who: Player | Player[], d: Drink, why?: string) {
  for (const p of [who].flat()) {
    for (const h of resolveDrink(game, p.id, d, why)) {
      const q = byId(h.id)
      const what = h.drink === 0 ? tx('blocked by the stocking', 'bloqué par la chaussette') : drinkLabel(h.drink, fr())
      const icon = h.drink === 0 ? '🧦' : h.drink === 'shot' ? '🥃' : h.drink === 'bottoms' ? '🍻' : '🍺'
      queue(q, icon, `${what}${h.why ? ` · ${h.why}` : ''}`, h.drink === 0 ? 'block' : 'drink')
    }
  }
}

export function gifts(who: Player | Player[], n: number) {
  const amount = n > 0 && game.mood === 'fever' ? n * 2 : n
  // The leaderboard animates the change itself (floating +/− on the player's tag).
  for (const p of [who].flat()) {
    const before = p.gifts
    p.gifts = Math.max(0, p.gifts + amount)
    const d = p.gifts - before
    const line = d > 0 && pending.find((h) => h.pid === p.id && h.icon === tr('🎁') && h.tone === 'gain')
    if (line) line.text = `+${+line.text + d}` // several in a row read as one
    else if (d) queue(p, '🎁', `${d > 0 ? '+' : '−'}${Math.abs(d)}`, d > 0 ? 'gain' : 'loss')
  }
}

/** One more star, always paid for: never doubled, not even in the last round. */
export function star(p: Player, n = 1) {
  p.stars += n
  scene.celebrate++
  queue(p, '⭐', `+${n}`, 'gain')
}

export function steal(from: Player, to: Player, n: number) {
  const k = stealRule(from, to, n)
  if (k) sfx.whoosh(), queue(to, '🫳', tx(`steals ${G(k)} from ${from.name}`, `vole ${G(k)} à ${from.name}`), 'gain')
  else if (n > 0) queue(from, '🧦', tx('theft blocked', 'vol bloqué'), 'block')
  return k
}

export function give(p: Player, item: Item) {
  if (item === 'stocking') {
    p.effects.push({ kind: 'shield', rounds: 99, label: tx('🧦 Stocking', '🧦 Chaussette') })
    return queue(p, '🧦', tx('Armoured stocking: next drink or theft blocked', 'Chaussette blindée : prochaine boisson ou vol bloqué'), 'item')
  }
  if (p.items.length >= MAX_ITEMS) return gifts(p, 3)
  p.items.push(item)
  queue(p, C.ITEMS[item].icon, tr(C.ITEMS[item].name), 'item')
}

/** Tension back to what the mood wants. */
export const calm = () => setTension(false)

export function scare() {
  scene.scare++
  scene.shake++
  sfx.scream()
}

export async function timer(title: string, body: string, icon: string, seconds: number) {
  ui.panel = { kind: 'timer', title, body, icon, seconds, start: performance.now() }
  setTension(true, 120)
  await sleep(seconds * 1000)
  calm()
  sfx.boom()
  ui.panel = null
}

// ─── On-screen randomizers ─────────────────────────────────────────────────
const SPIN_MS = { wheel: 4200, card: 2600 }

/** The 3D coin, roulette, card or d20 on the altar. The camera zooms in, the result shows underneath.
 *  The coin and the d20 are real physics: `value` is ignored and what lands face up is returned (coin: 1 = heads). */
export async function showRng(type: 'coin' | 'wheel' | 'card' | 'd20', value: number, outcome: string | ((v: number) => string), who = current().name, title = '', suit?: (typeof SUITS)[number]) {
  await flush()
  scene.diceZoom = true
  await sleep(600)
  ui.panel = { kind: 'rng', title, who, done: false, outcome: '' }
  sfx.dice()
  if (type === 'coin' || type === 'd20') value = await Promise.race([toss(type), sleep(9000).then(() => (type === 'coin' ? C.randInt(0, 1) : C.randInt(1, 20)))])
  else {
    Object.assign(rng3d, { type, value, suit: suit ?? '♥', start: performance.now(), duration: SPIN_MS[type] })
    const ticker = setInterval(() => sfx.tick(), type === 'wheel' ? 140 : 220)
    await sleep(SPIN_MS[type])
    clearInterval(ticker)
  }
  Object.assign(ui.panel as { done: boolean; outcome: string }, { done: true, outcome: typeof outcome === 'function' ? outcome(value) : outcome })
  sfx.gong()
  await sleep(500)
  await nextButtonOr(2200)
  ui.panel = null
  rng3d.type = null
  scene.diceZoom = false
  await sleep(300)
  return value
}

export const face = (v: number) => (v ? tx('Heads', 'Face') : tx('Tails', 'Pile'))
export const coin = async (title: string) => (await showRng('coin', 0, face, current().name, title)) === 1
export const nat = (n: number) => (n === 20 ? tx('NATURAL 20', '20 NATUREL') : n === 1 ? tx('NATURAL 1', '1 NATUREL') : String(n))
export const d20 = (title: string) => showRng('d20', 0, nat, current().name, title)

export const segText = (s: Segment) =>
  [s.steps === 1 ? tx('1 tile', '1 case') : tx(`${s.steps} tiles`, `${s.steps} cases`), s.gifts ? `+${G(s.gifts)}` : '', s.drink ? `🍺 ${drinkLabel(s.drink, fr())}` : ''].filter(Boolean).join(' · ')

/** The physical dice in the middle of the board. */
export async function throwDice(n: number) {
  scene.diceZoom = true
  sfx.dice()
  const v = await Promise.race([rollDice(n), sleep(7000).then(() => Array.from({ length: n }, () => C.randInt(1, 6)))])
  await sleep(900)
  scene.diceZoom = false
  dice.shown = false
  return v
}

// ─── Mini-games: everyone at once, each on their own phone ────────────────
const GAME_MS: Record<Minigame, number> = { dots: 28500, tilt: 24000, safe: 28000, slice: 20000, freeze: 12000, mash: 5000, blind: 20000, axe: 15000, snowball: 9000, bells: 25000, guess: 30000 }
/** Time to read, and to find the button that turns the sensors on. */
const countdown = (g: Minigame) => (g === 'mash' || g === 'snowball' ? 3000 : 5000)

/** How a phone's raw result ranks (higher is better) and reads on screen. */
function scoreOf(g: Minigame, v: number | null): { score: number; label: string } {
  if (v === null) return { score: -1e9, label: '📵' }
  if (g === 'blind') return { score: -Math.abs(v - 10000), label: `${v < 10000 ? '−' : '+'}${(Math.abs(v - 10000) / 1000).toFixed(2)} s` }
  if (g === 'snowball') return v >= 9999 ? { score: -v, label: tx('too early', 'trop tôt') } : { score: -v, label: `${v} ms` }
  if (g === 'axe') return { score: v, label: `${v}/100` }
  // Numbers cracked, then the time left when the last one gave.
  if (g === 'safe') return { score: v, label: v >= 4e5 ? `${((GAME_MS.safe - (v % 1e5)) / 1000).toFixed(1)} s` : `${Math.floor(v / 1e5)}/4` }
  return { score: v, label: String(v) }
}

/**
 * Runs a minigame on every listed phone at the same time. The screen shows the live race, then the
 * results. Returns each player's score (higher is better), in the order given.
 */
export async function play(players: Player[], g: Minigame, title = tr(C.MINIGAMES[g].title)) {
  await flush()
  const info = C.MINIGAMES[g]
  const duration = GAME_MS[g]
  const wait = countdown(g)
  ui.panel = {
    kind: 'live', title, icon: tr(info.icon), text: tr(info.text), start: performance.now() + wait, done: false,
    rows: players.map((p): LiveRow => ({ pid: p.id, progress: 0, label: '', done: false })),
  }
  const panel = ui.panel as Extract<NonNullable<typeof ui.panel>, { kind: 'live' }>
  const row = (pid: string) => panel.rows.find((r) => r.pid === pid)!
  setTension(true, 120)
  const ticker = setTimeout(() => sfx.gong(), wait)
  const seed = Math.random()
  const answers = await Promise.all(
    players.map((p) =>
      ask(p.id, { kind: 'game', game: g, title, text: tr(info.text), icon: tr(info.icon), duration, seed, wait }, wait + duration + 6000, (v, label) => {
        const r = row(p.id)
        r.progress = v
        r.label = label ?? String(v)
      }).then((v) => {
        const r = row(p.id)
        const s = scoreOf(g, v as number | null)
        Object.assign(r, { done: true, label: s.label })
        sfx.tick()
        return s.score
      }),
    ),
  )
  clearTimeout(ticker)
  calm()
  const order = [...answers].sort((a, b) => b - a)
  panel.rows.forEach((r, i) => (r.rank = order.indexOf(answers[i]) + 1))
  panel.done = true
  sfx.boom()
  await sleep(1200)
  await nextButtonOr(2600)
  ui.panel = null
  await sleep(200)
  return answers
}
