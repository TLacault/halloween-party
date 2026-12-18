// The game, written as one long async script: show a panel, ask the right phone, apply the answer.
// Each crew (1 to 4 players) rides its own vehicle. The driver picks a randomizer on their phone, the
// vehicle moves, the driver collects what lies on the road and gets the tile's effect. Every round ends
// with a minigame everyone plays at once on their phone.
import {
  BOARD, LAP_BONUS, MAX_ITEMS, STAR_PRICE, SUITS, TILE_INFO, WHEEL, cardLabel, cardOutcome, clockTime, coinOutcome, d20Outcome, doubleOutcome,
  drinkLabel, placeStar, ranking, resolveDrink, scatterPiles, steal as stealRule, tickRound, walk, crew, teamRanking,
  type Drink, type Item, type Mood, type Player, type Rng, type Segment, type Team,
} from './rules'
import { game, ui, scene, toast, byId, current, vehicle, crews, save, clearSave, rollDice, tossCoin, dice, rng3d, type Tone, type LiveRow, type Hit } from './state.svelte'
import { nextButton, nextButtonOr, type Btn } from './input'
import { ask } from './phones.svelte'
import type { Ask, Opt } from './protocol'
import { I } from './theme'
import { sfx, setMood as audioMood, setTension } from './audio'
import { say, speakable } from './voice.svelte'
import { playMood } from './spotify.svelte'
import { settings, tr, tx } from './settings.svelte'
import * as C from './content'
import type { Ctx, Card, Minigame } from './content'
import { activePairs, partnersOf } from './secret.svelte'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const nextPunch = C.deck(C.PUNCH)
const nextKrampus = C.deck(C.KRAMPUS)
const nextTruth = C.deck(C.TRUTHS)
const nextDare = C.deck(C.DARES)
const nextNever = C.deck(C.NEVER)
const nextCategory = C.deck(C.CATEGORIES)
const nextVote = C.deck(C.VOTES)
const nextPair = C.deck(C.PAIR_CHALLENGES)
const nextClose = C.deck(C.CLOSE_TRUTHS)
/** Every randomizer is on offer every turn. */
export const RNGS: Rng[] = ['die', 'double', 'coin', 'wheel', 'card', 'd20']
const nextMinigame = C.deck<Minigame>(['mash', 'alt', 'blind', 'axe', 'snowball', 'bells', 'guess'])
let lastPairRound = -9

const SOUND: Record<Tone, () => void> = { good: sfx.good, bad: sfx.bad, scary: sfx.thunder, party: sfx.gong, neutral: () => {} }
const fr = () => settings.lang === 'fr'
const tileName = (k: keyof typeof TILE_INFO) => tr(TILE_INFO[k].name)
const G = (n: number) => `${n} 🎁`

// ─── Primitives ───────────────────────────────────────────────────────────
/**
 * The narrator reads what's on screen: title, the action, and the two options. A flavour line
 * goes in front. Reading cuts off whatever was still playing.
 */
function readAloud(title: string, body: string, flavor?: string | false, options?: [string, string]) {
  if (!settings.readCards) return flavor ? say(flavor) : undefined
  const t = title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title
  let text = speakable(`${t}. ${body}`)
  if (flavor && !body.includes(flavor)) text = `${flavor} ${text}`
  if (options) text += ' ' + speakable(`${options[0]}, ${tx('or', 'ou')} ${options[1]} ?`)
  say(text, { interrupt: true, subtitle: false })
}

const phoneHint = (who: Player, verb: [string, string]) => `📱 ${who.name} ${tx(verb[0], verb[1])}`

/** A beat so a double-tap doesn't skip what just appeared, then `who` taps "continue" on their phone. */
async function tapOn(who: Player, title: string, icon: string, label = tx('Continue', 'Continuer')) {
  await sleep(450)
  await ask(who.id, { kind: 'ok', title, icon, label })
}

// ─── What just happened: every drink, gift, theft and item lands in a queue, shown big on screen ──
let pending: Hit[] = []
const queue = (p: Player, icon: string, text: string, tone: Hit['tone']) => pending.push({ pid: p.id, icon: tr(icon), text, tone })

/** Shows everything queued since the last popup, then moves on (or on a button press). */
async function flush(title?: string, icon?: string) {
  if (!pending.length && !title) return
  const items = pending
  pending = []
  ui.panel = { kind: 'hits', title, icon: icon && tr(icon), items }
  if (items.some((h) => h.tone === 'drink')) sfx.bad()
  else if (items.some((h) => h.tone === 'gain' || h.tone === 'item')) sfx.good()
  const drinks = items.filter((h) => h.tone === 'drink').map((h) => `${byId(h.pid).name} : ${h.text}`)
  if (drinks.length && settings.readCards) say(speakable(drinks.join('. ')), { interrupt: true, subtitle: false })
  await sleep(350)
  await nextButtonOr(1600 + items.length * 650)
  ui.panel = null
  await sleep(150)
}

type Say = { title: string; body: string; icon: string; tone?: Tone; speak?: string | false; sub?: string; who?: Player }

/** A card on screen; `who` (the driver by default) taps on to move on. */
async function announce(o: Say) {
  await flush()
  const who = o.who ?? current()
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: tr(o.icon), tone: o.tone ?? 'neutral', sub: o.sub, flip: Math.random(), hint: phoneHint(who, ['taps to continue', 'continue sur son téléphone']) }
  SOUND[o.tone ?? 'neutral']()
  readAloud(o.title, o.body, o.speak)
  await tapOn(who, o.title, tr(o.icon))
  ui.panel = null
}

/** A two-way card: `who` picks on their phone. Returns A for the first option, B for the second. */
async function choose(o: Say & { a: string; b: string }): Promise<Btn> {
  await flush()
  const who = o.who ?? current()
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: tr(o.icon), tone: o.tone ?? 'neutral', sub: o.sub, a: o.a, b: o.b, flip: Math.random(), hint: phoneHint(who, ['chooses on their phone', 'choisit sur son téléphone']) }
  SOUND[o.tone ?? 'neutral']()
  readAloud(o.title, o.body, o.speak, [o.a, o.b])
  await sleep(450)
  const i = await ask(who.id, { kind: 'choice', title: o.title, body: o.body, icon: tr(o.icon), options: [{ label: o.a }, { label: o.b }] })
  ui.panel = null
  return i === 1 ? 'B' : 'A'
}

const confirm = async (title: string, body: string, icon: string, yes = tx('Yes', 'Oui'), no = tx('No', 'Non'), who?: Player) =>
  (await choose({ title, body, icon, a: yes, b: no, who })) === 'A'

/** `who` picks a player on their phone; the screen lights the chosen one. */
async function pickFrom(title: string, body: string, icon: string, ids: string[], who = current()): Promise<Player> {
  await flush()
  ui.panel = { kind: 'pick', title, body: `${body}\n${phoneHint(who, ['chooses', 'choisit'])}`, icon, ids, index: -1 }
  readAloud(title, body)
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
function pick(title: string, body: string, icon: string, exclude: string[] = [], who = current()) {
  const mates = vehicle(who).members
  let ids = game.players.filter((p) => !exclude.includes(p.id) && !mates.includes(p.id)).map((p) => p.id)
  if (!ids.length) ids = game.players.filter((p) => !exclude.includes(p.id)).map((p) => p.id)
  return pickFrom(title, body, icon, ids, who)
}

/** A list on screen and on `who`'s phone. Options marked `off` can't be taken. Returns the index. */
async function menu(title: string, body: string, icon: string, options: Opt[], who = current(), grid = false) {
  await flush()
  ui.panel = { kind: 'menu', title, body: `${body}\n${phoneHint(who, ['chooses', 'choisit'])}`, icon, options, index: -1 }
  readAloud(title, body)
  await sleep(350)
  const i = (await ask(who.id, { kind: 'choice', title, body, icon, options, grid })) as number
  const p = ui.panel as { index: number } | null
  if (p) p.index = i
  sfx.tick(true)
  await sleep(500)
  ui.panel = null
  return i
}

function drink(who: Player | Player[], d: Drink, why?: string) {
  for (const p of [who].flat()) {
    for (const h of resolveDrink(game, p.id, d, why)) {
      const q = byId(h.id)
      const what = h.drink === 0 ? tx('blocked by the stocking', 'bloqué par la chaussette') : drinkLabel(h.drink, fr())
      const icon = h.drink === 0 ? '🧦' : h.drink === 'shot' ? '🥃' : h.drink === 'bottoms' ? '🍻' : '🍺'
      queue(q, icon, `${what}${h.why ? ` · ${h.why}` : ''}`, h.drink === 0 ? 'block' : 'drink')
    }
  }
}

function gifts(who: Player | Player[], n: number) {
  const amount = n > 0 && game.mood === 'midnight' ? n * 2 : n
  // The leaderboard animates the change itself (floating +/− on the player's tag).
  for (const p of [who].flat()) {
    const before = p.gifts
    p.gifts = Math.max(0, p.gifts + amount)
    const d = p.gifts - before
    if (d) queue(p, '🎁', `${d > 0 ? '+' : '−'}${Math.abs(d)}`, d > 0 ? 'gain' : 'loss')
  }
}

function steal(from: Player, to: Player, n: number) {
  const k = stealRule(from, to, n)
  if (k) sfx.whoosh(), queue(to, '🫳', tx(`steals ${G(k)} from ${from.name}`, `vole ${G(k)} à ${from.name}`), 'gain')
  else if (n > 0) queue(from, '🧦', tx('theft blocked', 'vol bloqué'), 'block')
  return k
}

function give(p: Player, item: Item) {
  if (item === 'stocking') {
    p.effects.push({ kind: 'shield', rounds: 99, label: tx('🧦 Stocking', '🧦 Chaussette') })
    return queue(p, '🧦', tx('Armoured stocking: next drink or theft blocked', 'Chaussette blindée : prochaine boisson ou vol bloqué'), 'item')
  }
  if (p.items.length >= MAX_ITEMS) return gifts(p, 3)
  p.items.push(item)
  queue(p, C.ITEMS[item].icon, tr(C.ITEMS[item].name), 'item')
}

function scare() {
  scene.scare++
  scene.shake++
  sfx.scream()
}

async function timer(title: string, body: string, icon: string, seconds: number) {
  ui.panel = { kind: 'timer', title, body, icon, seconds, start: performance.now() }
  readAloud(title, body)
  setTension(true, 120)
  await sleep(seconds * 1000)
  setTension(game.mood === 'blizzard' || game.mood === 'midnight')
  sfx.boom()
  ui.panel = null
}

// ─── The vehicles ─────────────────────────────────────────────────────────
/**
 * Moves the driver's vehicle (the whole crew rides along). Forward, the driver grabs every gift pile
 * and lump of coal on the way and may buy the star; passing other vehicles is an overtake, landing on
 * one is a bump that steals from it.
 */
async function move(steps: number, driver = current()) {
  const v = vehicle(driver)
  scene.focus = driver.id
  const { path, lapped } = walk(v.pos, steps)
  const passed = new Set<Team>()
  for (let i = 0; i < path.length; i++) {
    v.pos = path[i]
    sfx.hop(i)
    await sleep(380)
    if (steps < 0) continue
    // Jumping onto someone to pass them: their crew drinks 3, shown right away.
    for (const t of game.teams.filter((t) => t !== v && t.pos === v.pos && !passed.has(t))) {
      passed.add(t)
      sfx.whoosh()
      drink(crew(game, t), 3, '💨')
      await flush(`${v.name} ${tx('overtakes', 'double')} ${t.name}`, I.ride)
    }
    const pile = game.piles[v.pos]
    if (pile > 0) {
      game.piles[v.pos] = 0
      gifts(driver, pile)
      await flush(tx('Gifts on the road!', 'Des cadeaux sur la route !'), '🎁')
    } else if (pile < 0) {
      game.piles[v.pos] = 0
      gifts(driver, -2)
      drink(driver, 2, '🪨')
      say(C.say.coal(driver.name))
      await flush(tx('Coal!', 'Du charbon !'), '🪨')
    }
    if (v.pos === game.star) await starStop(driver)
  }
  if (lapped) say(C.say.lap(driver.name)), gifts(driver, LAP_BONUS), await flush(tx('North Pole lap', 'Tour du Pôle Nord'), '🏠')
  if (steps > 0) await bump(driver, v)
  await sleep(250)
}

/** Landing on another vehicle: the driver snatches 2 gifts from its richest rider. */
async function bump(driver: Player, v: Team) {
  const hit = game.teams.filter((t) => t !== v && t.pos === v.pos)
  if (!hit.length) return
  scene.shake++
  sfx.boom()
  for (const t of hit) {
    const rich = crew(game, t).sort((a, b) => b.gifts - a.gifts)[0]
    if (rich) steal(rich, driver, 2)
  }
  await flush(tx('Bump!', 'Carambolage !'), '💥')
}

/** A crew pays for the star together: the driver first, then the others. */
async function starStop(p: Player) {
  sfx.bell()
  say(C.say.star(p.name))
  const mates = crew(game, vehicle(p)).sort((a, b) => (a === p ? -1 : b === p ? 1 : 0))
  const purse = mates.reduce((a, m) => a + m.gifts, 0)
  const team = mates.length > 1
  const have = team ? tx(`Your crew has ${G(purse)}.`, `Ton équipage a ${G(purse)}.`) : tx(`You have ${G(purse)}.`, `Tu as ${G(purse)}.`)
  if (purse < STAR_PRICE) {
    await announce({
      title: tx('The Star', 'L\'Étoile'),
      body: tx(`A star costs **${G(STAR_PRICE)}**. ${have} **Drink 1** while you watch it shine.`, `Une étoile coûte **${G(STAR_PRICE)}**. ${have} **Bois 1** en la regardant briller.`),
      icon: '⭐', tone: 'bad', who: p,
    })
    return drink(p, 1)
  }
  const buy = await choose({
    title: tx('The Star', 'L\'Étoile'),
    body: tx(`**${p.name}**, buy the star for **${G(STAR_PRICE)}**? ${have}`, `**${p.name}**, tu achètes l'étoile pour **${G(STAR_PRICE)}** ? ${have}`),
    icon: '⭐', a: tx('Buy it', 'L\'acheter'), b: tx('Keep the gifts', 'Garder les cadeaux'), tone: 'good', who: p,
  })
  if (buy === 'B') return
  let due = STAR_PRICE
  for (const m of mates) {
    const k = Math.min(due, m.gifts)
    m.gifts -= k
    due -= k
  }
  p.stars++
  scene.celebrate++
  sfx.good()
  await announce({
    title: tx(`${p.name} gets a star!`, `${p.name} décroche une étoile !`),
    body: tx('Everyone else drinks **2 sips** out of jealousy. The star flies away…', 'Tous les autres boivent **2 gorgées** de jalousie. L\'étoile s\'envole…'),
    icon: '🌟', tone: 'party', speak: tx(`${p.name} gets the star.`, `${p.name} décroche l'étoile.`), who: p,
  })
  drink(game.players.filter((x) => !mates.includes(x)), 2)
  await moveStar()
}

async function moveStar() {
  await flush()
  placeStar(game)
  sfx.whoosh()
  toast(`⭐ ${tx('the star moved', 'l\'étoile a bougé')}`, '#ffd23f')
  await sleep(900)
}

async function teleport(pos: number, v = vehicle()) {
  await flush()
  sfx.whoosh()
  v.pos = pos
  await sleep(1100)
}

// ─── On-screen randomizers ─────────────────────────────────────────────────
const SPIN_MS = { wheel: 4200, card: 2600, d20: 2600 }

/** The 3D coin, roulette, card or d20 on the altar. The camera zooms in, the result shows underneath.
 *  The coin is real physics: `value` is ignored and the face it lands on is returned (1 = heads). */
async function showRng(type: 'coin' | 'wheel' | 'card' | 'd20', value: number, outcome: string | ((v: number) => string), who = current().name, title = '', suit?: (typeof SUITS)[number]) {
  await flush()
  scene.diceZoom = true
  await sleep(600)
  ui.panel = { kind: 'rng', title, who, done: false, outcome: '' }
  sfx.dice()
  if (type === 'coin') value = (await Promise.race([tossCoin(), sleep(9000).then(() => Math.random() < 0.5)])) ? 1 : 0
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

const face = (v: number) => (v ? tx('Heads', 'Face') : tx('Tails', 'Pile'))
const coin = async (title: string) => (await showRng('coin', 0, face, current().name, title)) === 1
async function d20(title: string) {
  const n = C.randInt(1, 20)
  await showRng('d20', n, n === 20 ? tx('NATURAL 20', '20 NATUREL') : n === 1 ? tx('NATURAL 1', '1 NATUREL') : String(n), current().name, title)
  return n
}

const segText = (s: Segment) =>
  [s.steps === 1 ? tx('1 tile', '1 case') : tx(`${s.steps} tiles`, `${s.steps} cases`), s.gifts ? `+${G(s.gifts)}` : '', s.drink ? `🍺 ${drinkLabel(s.drink, fr())}` : ''].filter(Boolean).join(' · ')

/** Rolls the chosen randomizer and applies its side effects. Returns how far the sleigh goes. */
async function roll(p: Player, rng: Rng, twice = false): Promise<number> {
  let seg: Segment & { others?: Drink }
  let label: string | undefined
  if (rng === 'die') {
    // You pick how far you go; the die picks what it costs: 2–6 sips, a 1 is a shot.
    const max = twice ? 12 : 6
    const steps = 1 + (await menu(tx('How far?', 'Combien de cases ?'), tx('Then the die decides your sips. **A 1 is a shot.**', 'Puis le dé décide tes gorgées. **Un 1, c\'est un shot.**'), '🎯', Array.from({ length: max }, (_, k) => ({ label: String(k + 1) })), p, true))
    scene.diceZoom = true
    sfx.dice()
    const [d] = await Promise.race([rollDice(1), sleep(7000).then(() => [C.randInt(1, 6)])])
    await sleep(900)
    scene.diceZoom = false
    dice.shown = false
    seg = { steps, drink: d === 1 ? 'shot' : d }
    label = `🎲 ${d} · ${d === 1 ? tx('shot!', 'shot !') : tx(`${d} sips`, `${d} gorgées`)}`
  } else if (rng === 'double') {
    scene.diceZoom = true
    sfx.dice()
    const [a, b] = await Promise.race([rollDice(2), sleep(7000).then(() => [C.randInt(1, 6), C.randInt(1, 6)])])
    await sleep(900)
    scene.diceZoom = false
    dice.shown = false
    seg = doubleOutcome(a, b)
    label = `🎲 ${a} + ${b} = ${a + b}`
  } else if (rng === 'coin') {
    const heads = (await showRng('coin', 0, (v) => `${face(v)} · ${segText(coinOutcome(!!v))}`, p.name)) === 1
    seg = coinOutcome(heads)
  } else if (rng === 'wheel') {
    const i = C.randInt(0, WHEEL.length - 1)
    seg = WHEEL[i]
    await showRng('wheel', i, segText(seg), p.name)
  } else if (rng === 'card') {
    const rank = C.randInt(1, 13)
    const suit = C.rand(SUITS)
    seg = cardOutcome(rank, suit)
    await showRng('card', rank, `${cardLabel(rank)}${suit} · ${segText(seg)}`, p.name, '', suit)
  } else {
    const n = C.randInt(1, 20)
    seg = d20Outcome(n)
    await showRng('d20', n, `${n === 20 ? tx('NAT 20!', '20 NATUREL !') : n === 1 ? tx('NAT 1…', '1 NATUREL…') : n} · ${segText(seg)}`, p.name)
    if (n === 1) scare()
  }
  if (seg.gifts) gifts(p, seg.gifts), sfx.good()
  if (seg.drink) drink(p, seg.drink, RNG_INFO[rng].icon)
  if (seg.others) drink(game.players.filter((x) => x !== p), seg.others, '🎲 20')
  if (seg.steps === 6) {
    const cursed = game.players.filter((x) => x.effects.some((e) => e.kind === 'six'))
    if (cursed.length) say(C.say.six()), drink(cursed, 2, '6️⃣')
  }
  await flush(label)
  return seg.steps
}

/** What each randomizer is, for the banner. */
export const RNG_INFO: Record<Rng, { icon: string; name: [string, string]; text: [string, string] }> = {
  die: { icon: '🎯', name: ['Pick 1 to 6', 'Choisis 1 à 6'], text: ['then a die sets your sips · 1 = shot', 'puis un dé fixe tes gorgées · 1 = shot'] },
  double: { icon: '🎲', name: ['Two dice', 'Deux dés'], text: ['2–12 · a 1 = shot · a double = +5 🎁', '2–12 · un 1 = shot · un double = +5 🎁'] },
  coin: { icon: '🪙', name: ['Coin flip', 'Pile ou face'], text: ['Heads 8 · Tails 1 and 2 sips', 'Face 8 · Pile 1 et 2 gorgées'] },
  wheel: { icon: '🎡', name: ['Roulette', 'Roulette'], text: ['0 to 12 · gifts or shots', '0 à 12 · cadeaux ou shots'] },
  card: { icon: '🃏', name: ['Draw a card', 'Tirer une carte'], text: ['A–10, faces 10 · ♥ +2 🎁 · ♠ 2 sips', 'A–10, figures 10 · ♥ +2 🎁 · ♠ 2 gorgées'] },
  d20: { icon: '🐉', name: ['D20', 'D20'], text: ['half the roll · 20 = everyone drinks · 1 = shot', 'la moitié · 20 = tout le monde boit · 1 = shot'] },
}

// ─── Moods ────────────────────────────────────────────────────────────────
const MOOD_TITLE: Record<Mood, [string, string]> = {
  mulled: ['MULLED WINE FEVER', 'FIÈVRE DU VIN CHAUD'], blizzard: ['BLIZZARD', 'BLIZZARD'], aurora: ['NORTHERN LIGHTS', 'AURORE BORÉALE'],
  midnight: ['ONE HOUR TO MIDNIGHT', 'UNE HEURE AVANT MINUIT'], night: ['Night', 'Nuit'],
}

async function mood(m: Mood, rounds: number) {
  game.mood = m
  game.moodRounds = rounds
  audioMood(m)
  playMood(m)
  const icon = { mulled: '🍷', blizzard: '🌨️', aurora: '🌌', midnight: '🕛', night: '🌙' }[m]
  if (m === 'blizzard') {
    await sleep(1600)
    scare()
    await sleep(500)
  }
  const intro = tr(C.EVENT_INTRO[m])
  await announce({ title: tr(MOOD_TITLE[m]), body: intro, icon, tone: m === 'aurora' ? 'party' : 'scary', speak: intro })
  if (m === 'aurora') gifts(game.players, 3), drink(game.players, 2)
  if (m === 'blizzard') await reactionRound(game.players)
}

function ctx(me: Player): Ctx {
  const mates = vehicle(me).members
  return {
    me, game, others: game.players.filter((p) => !mates.includes(p.id)),
    announce: (o) => announce({ ...o, who: me }),
    choose: (o) => choose({ ...o, who: me }),
    confirm: (t, b, i, y, n) => confirm(t, b, i, y, n, me),
    pick: (t, b, i, ex) => pick(t, b, i, ex, me),
    drink, gifts, steal, give,
    effect: (p, e) => p.effects.push(e),
    handOut: (n) => ((me.given += n), queue(me, '🍺', tx(`hands out ${n} sips`, `distribue ${n} gorgées`), 'item')),
    move: (n) => move(n, me), teleport: (pos) => teleport(pos, vehicle(me)), moveStar, coin, d20, timer, mood, scare, say,
  }
}

async function playCard(card: Card, me: Player, kind: string, flavor?: string) {
  const body = tr(card.text).replace('{rule}', C.ruleIdea())
  const title = tr(card.title)
  const c = ctx(me)
  const b = card.choice
    ? await choose({ title, body, icon: card.icon, a: tr(card.choice[0]), b: tr(card.choice[1]), tone: card.tone, sub: kind, speak: flavor, who: me })
    : (await announce({ title, body, icon: card.icon, tone: card.tone, sub: kind, speak: flavor, who: me }), undefined)
  await card.run(c, b)
}

// ─── Mini-games: everyone at once, each on their own phone ────────────────
const GAME_MS: Record<Minigame, number> = { mash: 5000, alt: 6000, blind: 20000, axe: 15000, snowball: 9000, bells: 25000, guess: 30000 }
const COUNTDOWN = 3000

/** How a phone's raw result ranks (higher is better) and reads on screen. */
function scoreOf(g: Minigame, v: number | null): { score: number; label: string } {
  if (v === null) return { score: -1e9, label: '📵' }
  if (g === 'blind') return { score: -Math.abs(v - 10000), label: `${(v / 1000).toFixed(2)} s` }
  if (g === 'snowball') return v >= 9999 ? { score: -v, label: tx('too early', 'trop tôt') } : { score: -v, label: `${v} ms` }
  return { score: v, label: String(v) }
}

/**
 * Runs a minigame on every listed phone at the same time. The screen shows the live race, then the
 * results. Returns each player's score (higher is better), in the order given.
 */
async function play(players: Player[], g: Minigame, title = tr(C.MINIGAMES[g].title)) {
  await flush()
  const info = C.MINIGAMES[g]
  const duration = GAME_MS[g]
  ui.panel = {
    kind: 'live', title, icon: tr(info.icon), text: tr(info.text), start: performance.now() + COUNTDOWN, done: false,
    rows: players.map((p): LiveRow => ({ pid: p.id, progress: 0, label: '', done: false })),
  }
  const panel = ui.panel as Extract<NonNullable<typeof ui.panel>, { kind: 'live' }>
  const row = (pid: string) => panel.rows.find((r) => r.pid === pid)!
  readAloud(title, tr(info.text))
  setTension(true, 120)
  const ticker = setTimeout(() => sfx.gong(), COUNTDOWN)
  const seed = Math.random()
  const answers = await Promise.all(
    players.map((p) =>
      ask(p.id, { kind: 'game', game: g, title, text: tr(info.text), icon: tr(info.icon), duration, seed }, COUNTDOWN + duration + 6000, (v, label) => {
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
  setTension(game.mood === 'blizzard' || game.mood === 'midnight')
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

/** End of every round: everyone plays the same minigame at once. */
async function roundMinigame() {
  const g = nextMinigame()
  const info = C.MINIGAMES[g]
  scene.focus = null
  await announce({
    title: tr(info.title),
    body: tx(
      `**Minigame for everyone, on your phones.**\n${tr(info.text)}\n🥇 +6 🎁 · 🥈 +3 🎁 · last one drinks 3 and gives 2 🎁 to the winner.`,
      `**Mini-jeu pour tout le monde, sur vos téléphones.**\n${tr(info.text)}\n🥇 +6 🎁 · 🥈 +3 🎁 · le dernier boit 3 et donne 2 🎁 au gagnant.`,
    ),
    icon: info.icon, tone: 'party', sub: tx('End of the round', 'Fin du tour'), speak: tx(`Minigame. ${tr(info.title)}.`, `Mini-jeu. ${tr(info.title)}.`),
  })
  const order = [...game.players]
  const scores = await play(order, g)
  const ranked = order.map((p, i) => ({ p, s: scores[i] })).sort((a, b) => b.s - a.s)
  const first = ranked[0].p
  const last = ranked[ranked.length - 1].p
  const medals = ['🥇', '🥈', '🥉']
  scene.celebrate++
  await announce({
    title: tx(`${first.name} wins`, `${first.name} gagne`),
    body: ranked.map((r, i) => `${medals[i] ?? `${i + 1}.`} **${r.p.name}**`).join(' · ') +
      tx(`\n**${last.name}** drinks 3 and gives 2 🎁 to ${first.name}.`, `\n**${last.name}** boit 3 et donne 2 🎁 à ${first.name}.`),
    icon: '🏆', tone: 'good', speak: C.say.win(first.name), who: first,
  })
  first.wins++
  gifts(first, 6)
  if (ranked.length > 2) gifts(ranked[1].p, 3)
  if (ranked.length > 3) gifts(ranked[2].p, 1)
  drink(last, 3)
  steal(last, first, 2)
}

/** Blizzard: everyone draws, slowest takes a shot. */
async function reactionRound(players: Player[]) {
  const scores = await play(players, 'snowball', tx('Who Flinches?', 'Qui sursaute ?'))
  const res = players.map((p, i) => ({ p, s: scores[i] })).sort((a, b) => b.s - a.s)
  const best = res[0].p
  const worst = res[res.length - 1].p
  await announce({
    title: tx('Results', 'Résultats'),
    body: tx(`**${best.name}** is the fastest: +5 gifts.\n**${worst.name}** is the slowest: **a shot**.`, `**${best.name}** est le plus rapide : +5 cadeaux.\n**${worst.name}** est le plus lent : **un shot**.`),
    icon: '⏱️', tone: 'party', speak: C.say.lose(worst.name), who: best,
  })
  gifts(best, 5)
  drink(worst, 'shot')
}

/** The bauble goes round the table phone to phone: whoever holds it says one and taps "pass". */
async function hotOrnament(startWith: Player) {
  const category = tr(nextCategory())
  const title = tx('The Trapped Bauble', 'La boule piégée')
  await announce({
    title,
    body: tx(
      `Category: **${category}**\nWhen the bauble lands on your phone, say one and **tap Pass**. Whoever holds it when it explodes takes **a shot**.`,
      `Catégorie : **${category}**\nQuand la boule arrive sur ton téléphone, dis-en un et **tape Passe**. Celui qui la tient quand ça explose prend **un shot**.`,
    ),
    icon: '💣', tone: 'party', speak: tx(`Trapped bauble. ${category}.`, `La boule piégée. ${category}.`), who: startWith,
  })
  const ps = game.players
  let holder = ps.indexOf(startWith)
  const fuse = 14000 + Math.random() * 16000
  const start = performance.now()
  ui.panel = { kind: 'hotskull', title, category, holder: ps[holder].id, start, fuse, boom: false }
  const panel = ui.panel as { holder: string; boom: boolean }
  scene.focus = ps[holder].id
  let tickT = 0
  const tick = setInterval(() => {
    const left = fuse - (performance.now() - start)
    tickT += 100
    if (tickT >= Math.max(120, left / 12)) (tickT = 0), sfx.tick(left < 4000)
  }, 100)
  for (;;) {
    const left = fuse - (performance.now() - start)
    if (left <= 0) break
    const passed = await ask(ps[holder].id, { kind: 'ok', title: `💣 ${category}`, body: tx('Say one, then pass it on!', 'Dis-en un, puis passe-la !'), icon: '💣', label: tx('Pass →', 'Passe →'), urgent: true }, left)
    if (passed === null) break
    holder = (holder + 1) % ps.length
    panel.holder = ps[holder].id
    scene.focus = ps[holder].id
    sfx.whoosh()
  }
  clearInterval(tick)
  panel.boom = true
  sfx.boom()
  scene.shake++
  await sleep(1500)
  const loser = ps[holder]
  await announce({ title: 'BOOM', body: tx(`**${loser.name}** was holding the bauble. **Shot.**`, `**${loser.name}** tenait la boule. **Shot.**`), icon: '💥', tone: 'bad', speak: C.say.lose(loser.name), who: loser })
  drink(loser, 'shot')
}

/** A card on screen while every phone answers something, with who has answered so far. */
function asking(title: string, body: string, icon: string) {
  ui.panel = {
    kind: 'card', title, body, icon: tr(icon), tone: 'party', flip: Math.random(), hint: tx('📱 Everyone answers on their phone', '📱 Tout le monde répond sur son téléphone'),
    who: game.players.map((p) => ({ pid: p.id, mark: '' })),
  }
}
/** askAll, ticking each player off on the screen's card as their answer lands. */
async function askEveryone(a: Ask | ((pid: string) => Ask), timeout: number) {
  const ids = game.players.map((p) => p.id)
  const answers = await Promise.all(
    ids.map((pid) =>
      ask(pid, typeof a === 'function' ? a(pid) : a, timeout).then((v) => {
        mark(pid, '✓')
        sfx.tick()
        return v
      }),
    ),
  )
  return new Map(ids.map((pid, i) => [pid, answers[i]]))
}
/** Sets what the screen shows under a player's face on the current card. */
function mark(pid: string, m: string) {
  const w = ui.panel?.kind === 'card' ? ui.panel.who?.find((x) => x.pid === pid) : undefined
  if (w) w.mark = m
}

async function countReindeer() {
  const title = tx('Count the Reindeer', 'Compte les rennes')
  await announce({ title, body: tx('Reindeer are coming. **Count them.** Then type your number on your phone.', 'Les rennes arrivent. **Comptez-les.** Puis tapez votre nombre sur votre téléphone.'), icon: '🦌', tone: 'party', speak: tx('Count the reindeer. Silently.', 'Comptez les rennes. En silence.') })
  const count = C.randInt(9, 26)
  const duration = 7000
  ui.panel = { kind: 'bats', title, count, start: performance.now(), duration, reveal: false, seed: Math.random() }
  await sleep(duration + 800)
  asking(tx('How many?', 'Combien ?'), tx('Type how many you counted.', 'Tapez combien vous en avez compté.'), '🦌')
  const guesses = await askEveryone({ kind: 'number', title: tx('How many?', 'Combien ?'), icon: '🦌', min: 0, max: 60 }, 30000)
  for (const [pid, g] of guesses) mark(pid, g === null ? '—' : String(g))
  await sleep(2200)
  ui.panel = { kind: 'bats', title, count, start: 0, duration, reveal: true, seed: 0 }
  sfx.gong()
  await sleep(1800)
  const off = game.players.filter((p) => guesses.get(p.id) !== null).map((p) => ({ p, g: guesses.get(p.id) as number, d: Math.abs((guesses.get(p.id) as number) - count) }))
  if (!off.length) return
  const lo = Math.min(...off.map((o) => o.d))
  const hi = Math.max(...off.map((o) => o.d))
  const best = off.filter((o) => o.d === lo).map((o) => o.p)
  const worst = hi > lo ? off.filter((o) => o.d === hi).map((o) => o.p) : []
  await announce({
    title: tx(`There were ${count}`, `Il y en avait ${count}`),
    body: off.map((o) => `${o.p.name} **${o.g}**`).join(' · ') + tx(`\nClosest: **+5 gifts**. Furthest: **4 sips**.`, `\nLe plus proche : **+5 cadeaux**. Le plus loin : **4 gorgées**.`),
    icon: '🦌', tone: 'party', who: best[0],
  })
  gifts(best, 5)
  if (worst.length) drink(worst, 4)
}

/** Everyone votes on their phone, secretly. One sip per vote, two more for the most voted. */
async function vote() {
  const q = tr(nextVote())
  const title = tx('Kramptus\' Vote', 'Le vote de Kramptus')
  readAloud(title, q)
  asking(title, `**${q}**\n${tx('Secret vote. One sip per vote against you.', 'Vote secret. Une gorgée par vote contre toi.')}`, '😈')
  sfx.gong()
  const votes = await askEveryone(
    (pid) => ({ kind: 'player', title: q, icon: '😈', ids: game.players.filter((p) => p.id !== pid).map((p) => p.id) }),
    40000,
  )
  const tally = new Map<string, number>()
  for (const v of votes.values()) if (typeof v === 'string') tally.set(v, (tally.get(v) ?? 0) + 1)
  if (!tally.size) return
  const top = Math.max(...tally.values())
  const most = game.players.filter((p) => tally.get(p.id) === top)
  await announce({
    title: tx('The verdict', 'Le verdict'),
    body: `**${q}**\n` + [...tally].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${byId(id).name} ×${n}`).join(' · ') + tx(`\n**${most.map((p) => p.name).join(', ')}**: 2 more sips.`, `\n**${most.map((p) => p.name).join(', ')}** : 2 gorgées de plus.`),
    icon: '😈', tone: 'party', speak: tx(`${most[0].name}.`, `${most[0].name}.`), who: most[0],
  })
  for (const [id, n] of tally) drink(byId(id), n + (most.some((p) => p.id === id) ? 2 : 0), '😈')
}

/** Each phone answers honestly; whoever has done it drinks. */
async function neverHave() {
  for (let i = 0; i < 3; i++) {
    const n = tr(nextNever())
    const title = tx(`Never Have I Ever ${i + 1}/3`, `Je n'ai jamais ${i + 1}/3`)
    readAloud(title, n)
    asking(title, `**${n}**\n${tx('If you have: **drink 2 sips.**', 'Si tu l\'as fait : **bois 2 gorgées.**')}`, '🙊')
    const did = await askEveryone({ kind: 'choice', title: n, icon: '🙊', options: [{ icon: '🍺', label: tx('I have', 'Je l\'ai déjà fait') }, { icon: '😇', label: tx('Never', 'Jamais') }] }, 30000)
    const guilty = game.players.filter((p) => did.get(p.id) === 0)
    for (const [pid, v] of did) mark(pid, v === 0 ? '🍺' : v === 1 ? '😇' : '—')
    sfx.boom()
    await sleep(2600)
    ui.panel = null
    drink(guilty, 2, '🙊')
    await flush(guilty.length ? n : tx('Nobody? Really?', 'Personne ? Vraiment ?'), '🙊')
  }
}

/** Ride the sleigh: four on-screen cards, guess each. Wrong = sips equal to the stage. */
async function crazySleigh(p: Player) {
  const title = tx('The Crazy Sleigh', 'Le traîneau fou')
  await announce({
    title,
    body: tx('Four cards, four guesses. **Each wrong guess = sips equal to the stage.** All 4 right: +10 gifts and you hand out a shot.', 'Quatre cartes, quatre paris. **Chaque erreur = autant de gorgées que le numéro de l\'étape.** Les 4 justes : +10 cadeaux et tu donnes un shot.'),
    icon: '🛷', tone: 'scary',
  })
  const drawn: { rank: number; suit: (typeof SUITS)[number] }[] = []
  const red = (s: string) => s === '♥' || s === '♦'
  let right = 0
  for (let i = 0; i < 4; i++) {
    const st = tx(`Stage ${i + 1}`, `Étape ${i + 1}`)
    const stage: [string, string, string] = [
      [tx('Red or black?', 'Rouge ou noire ?'), tx('Red', 'Rouge'), tx('Black', 'Noire')],
      [tx(`Higher or lower than ${cardLabel(drawn[0]?.rank ?? 0)}?`, `Plus haute ou plus basse que ${cardLabel(drawn[0]?.rank ?? 0)} ?`), tx('Higher', 'Plus haute'), tx('Lower', 'Plus basse')],
      [tx('Inside or outside the first two?', 'Entre les deux premières ou à l\'extérieur ?'), tx('Inside', 'Entre'), tx('Outside', 'À l\'extérieur')],
      [tx('Even or odd? (J 11, Q 12, K 13)', 'Pair ou impair ? (V 11, D 12, R 13)'), tx('Even', 'Pair'), tx('Odd', 'Impair')],
    ][i] as [string, string, string]
    const b = await choose({ title: st, body: `**${stage[0]}**`, icon: '🃏', a: stage[1], b: stage[2] })
    const card = { rank: C.randInt(1, 13), suit: C.rand(SUITS) }
    let ok: boolean
    if (i === 0) ok = red(card.suit) === (b === 'A')
    else if (i === 3) ok = (card.rank % 2 === 0) === (b === 'A')
    else if (i === 1) ok = card.rank === drawn[0].rank ? false : (card.rank > drawn[0].rank) === (b === 'A')
    else {
      const lo = Math.min(drawn[0].rank, drawn[1].rank)
      const hi = Math.max(drawn[0].rank, drawn[1].rank)
      ok = (card.rank > lo && card.rank < hi) === (b === 'A')
    }
    drawn.push(card)
    await showRng('card', card.rank, ok ? tx('Right!', 'Juste !') : tx(`Wrong · ${i + 1} sips`, `Faux · ${i + 1} gorgées`), p.name, st, card.suit)
    if (ok) right++, gifts(p, 2)
    else drink(p, i + 1)
  }
  if (right === 4) {
    gifts(p, 10)
    await announce({ title: tx('You tamed the sleigh', 'Tu as dompté le traîneau'), body: tx('+10 gifts. **Give someone a shot.**', '+10 cadeaux. **Donne un shot à quelqu\'un.**'), icon: '🏆', tone: 'good' })
    drink(await pick(tx('Pick a victim', 'Choisis une victime'), tx('Who takes the shot?', 'Qui prend le shot ?'), '🎯', [p.id]), 'shot')
  }
}

async function quarters(p: Player) {
  const title = tx('Coin in the Stocking', 'La pièce dans la chaussette')
  await announce({ title, body: tx('Grab a **coin** and a glass. Bounce the coin off the table into the glass. **3 tries.**', 'Prends une **pièce** et un verre. Fais rebondir la pièce sur la table jusque dans le verre. **3 essais.**'), icon: '🪙', tone: 'party' })
  if (await confirm(title, tx('Did you land it?', 'Tu l\'as mise ?'), '🪙', tx('Landed it', 'Dedans !'), tx('Missed all 3', 'Raté 3 fois'))) {
    gifts(p, 6)
    drink(await pick(tx('Pick a victim', 'Choisis une victime'), tx('Who takes the shot?', 'Qui prend le shot ?'), '🎯', [p.id]), 'shot')
  } else drink(p, 3)
}

// ─── Secret pairs ─────────────────────────────────────────────────────────
/** Looks like a random draw: the highlight spins around the players and slows down onto `target`. */
async function roulette(target: Player, title: string, body: string, exclude: string[] = []) {
  const ids = game.players.filter((p) => !exclude.includes(p.id)).map((p) => p.id)
  const panel = { kind: 'pick' as const, title, body, icon: '✨', ids, index: 0, auto: true }
  ui.panel = panel
  readAloud(title, body)
  const steps = ids.length * 2 + ids.indexOf(target.id) + 1
  for (let i = 1; i <= steps; i++) {
    await sleep(60 + Math.pow(i / steps, 3) * 420)
    ;(ui.panel as typeof panel).index = i % ids.length
    scene.focus = ids[i % ids.length]
    sfx.tick(i > steps - 3)
  }
  sfx.gong()
  await sleep(900)
  ui.panel = null
}

export async function pairMoment(x: Player, y: Player) {
  lastPairRound = game.round
  const [a, b] = Math.random() < 0.5 ? [x, y] : [y, x]
  await roulette(a, tx('The spirit of Christmas chooses…', 'L\'esprit de Noël choisit…'), tx('A first elf…', 'Un premier lutin…'))
  await roulette(b, tx('The spirit of Christmas chooses…', 'L\'esprit de Noël choisit…'), tx(`…and a second one, to go with ${a.name}.`, `…et un deuxième, pour aller avec ${a.name}.`), [a.id])
  const ch = nextPair()
  const title = tr(ch.title)
  const body = tr(ch.text).replaceAll('{a}', a.name).replaceAll('{b}', b.name)
  if (ch.kind === 'duel') {
    await announce({ title, body, icon: ch.icon, tone: 'party', sub: tx('Two elves', 'Deux lutins') })
    const winner = await pickFrom(tx('Who won?', 'Qui a gagné ?'), title, '🏆', [a.id, b.id])
    const loser = winner === a ? b : a
    gifts(winner, 4)
    drink(loser, 3)
    return
  }
  const done = await confirm(title, body, ch.icon, tx('Done', 'Fait'), tx('We refuse 🐔', 'On refuse 🐔'))
  if (!done) return say(C.say.chicken(`${a.name}, ${b.name}`)), drink([a, b], 3)
  gifts([a, b], 3)
  if (ch.icon === '🥂') drink([a, b], 3)
  if (ch.icon === '🔗') {
    a.effects.push({ kind: 'buddy', rounds: 1, target: b.id, label: `🔗 ${b.name}` })
    b.effects.push({ kind: 'buddy', rounds: 1, target: a.id, label: `🔗 ${a.name}` })
  }
}

// ─── Tiles ────────────────────────────────────────────────────────────────
async function duel(p: Player) {
  const partners = partnersOf(p, game.players)
  let rival: Player
  if (partners.length && Math.random() < 0.4) {
    rival = C.rand(partners)
    await roulette(rival, tx('Snowball Duel', 'Duel de boules de neige'), tx(`The spirits pick ${p.name}'s rival…`, `Les esprits choisissent l'adversaire de ${p.name}…`), [p.id])
  } else rival = await pick(tx('Snowball Duel', 'Duel de boules de neige'), tx('Who gets the snowball?', 'Qui se prend la boule de neige ?'), '❄️', [p.id], p)
  const high = (await choose({
    title: tx('The stakes', 'La mise'),
    body: tx(`**${p.name}** vs **${rival.name}** (${G(rival.gifts)}). The loser pays the winner.`, `**${p.name}** contre **${rival.name}** (${G(rival.gifts)}). Le perdant paie le gagnant.`),
    icon: '💰', a: tx('3 🎁 + 3 sips', '3 🎁 + 3 gorgées'), b: tx('8 🎁 + a shot', '8 🎁 + un shot'), tone: 'scary',
  })) === 'B'
  const kind = C.rand(['axe', 'snowball', 'mash', 'physical', 'physical'] as const)
  let winner: Player
  if (kind === 'physical') {
    const d = C.rand(C.PHYSICAL_DUELS)
    const t = tr(d.title)
    await announce({ title: t, body: `**${p.name}** vs **${rival.name}**\n${tr(d.text)}`, icon: d.icon, tone: 'party', speak: `${p.name} ${tx('versus', 'contre')} ${rival.name}. ${t}.` })
    winner = await pickFrom(tx('Who won?', 'Qui a gagné ?'), t, '🏆', [p.id, rival.id])
  } else {
    const s = await play([p, rival], kind)
    winner = s[0] >= s[1] ? p : rival
  }
  const loser = winner === p ? rival : p
  sfx.good()
  scene.celebrate++
  const stake = high ? 8 : 3
  await announce({
    title: tx(`${winner.name} wins`, `${winner.name} gagne`),
    body: tx(`**${winner.name}** takes ${G(stake)} from ${loser.name}.\n**${loser.name}** drinks ${high ? 'a shot' : '3'}.`, `**${winner.name}** prend ${G(stake)} à ${loser.name}.\n**${loser.name}** boit ${high ? 'un shot' : '3'}.`),
    icon: '🏆', tone: 'good', speak: C.say.win(winner.name),
  })
  steal(loser, winner, stake)
  drink(loser, high ? 'shot' : 3)
}

async function giftTile(p: Player) {
  if (Math.random() < 0.5) {
    let n = C.randInt(3, 6)
    const double = p.effects.find((e) => e.kind === 'double')
    if (double) (n *= 2), (double.rounds = Math.min(double.rounds, 1))
    await announce({
      title: tx('A gift!', 'Un cadeau !'),
      body: tx(`**+${n} gifts.**${double ? ' Doubled by your magnet 🧲.' : ''}`, `**+${n} cadeaux.**${double ? ' Doublé par ton aimant 🧲.' : ''}`),
      icon: '🎁', tone: 'good', speak: C.say.gift(p.name), sub: tileName('gift'),
    })
    gifts(p, n)
    return
  }
  const trial = C.rand(['bells', 'guess', 'sleigh', 'quarters', 'critical'])
  if (trial === 'bells') {
    await announce({ title: tr(C.MINIGAMES.bells.title), body: tr(C.MINIGAMES.bells.text), icon: '🔔', sub: tileName('gift') })
    const r = Math.max(0, (await play([p], 'bells'))[0])
    await announce({
      title: tx('The bells have spoken', 'Les grelots ont parlé'),
      body: r >= 5
        ? tx(`You remembered **${r}**. +${r} gifts.`, `Tu en as retenu **${r}**. +${r} cadeaux.`)
        : tx(`You remembered **${r}**. +${r} gifts, and **3 sips** for the weak memory.`, `Tu en as retenu **${r}**. +${r} cadeaux, et **3 gorgées** pour la mémoire de poisson rouge.`),
      icon: '🔔', tone: r >= 5 ? 'good' : 'bad',
    })
    gifts(p, r)
    if (r < 5) drink(p, 3)
  } else if (trial === 'guess') {
    await announce({ title: tr(C.MINIGAMES.guess.title), body: tx(`Get **5 in a row** to win big. Every miss costs sips.\n${tr(C.MINIGAMES.guess.text)}`, `Enchaîne **5 bonnes réponses** pour gagner gros. Chaque erreur coûte des gorgées.\n${tr(C.MINIGAMES.guess.text)}`), icon: '🎁', sub: tileName('gift') })
    const [s] = await play([p], 'guess')
    if (s >= 5) {
      await announce({ title: tx('Perfect streak', 'Série parfaite'), body: tx('**+12 gifts**, and everyone else drinks 2.', '**+12 cadeaux**, et tous les autres boivent 2.'), icon: '🏆', tone: 'good' })
      gifts(p, 12), drink(game.players.filter((x) => x !== p), 2)
    } else {
      const k = Math.max(0, s)
      await announce({ title: tx('Wrong guess', 'Raté'), body: tx(`Streak of **${k}**: +${k * 2} gifts, and **${5 - k} sips**.`, `Série de **${k}** : +${k * 2} cadeaux, et **${5 - k} gorgées**.`), icon: '🎁', tone: 'bad' })
      gifts(p, k * 2), drink(p, 5 - k)
    }
  } else if (trial === 'sleigh') await crazySleigh(p)
  else if (trial === 'quarters') await quarters(p)
  else {
    const title = tx('Critical Roll', 'Jet critique')
    await announce({
      title,
      body: tx('The d20 decides.\n**20**: everyone else takes a shot. **15-19**: +6 gifts. **6-14**: nothing. **2-5**: 3 sips. **1**: bottoms up.', 'Le d20 décide.\n**20** : tous les autres prennent un shot. **15-19** : +6 cadeaux. **6-14** : rien. **2-5** : 3 gorgées. **1** : cul sec.'),
      icon: '🐉', tone: 'scary',
    })
    const n = await d20(title)
    if (n === 20) sfx.good(), drink(game.players.filter((x) => x !== p), 'shot')
    else if (n >= 15) gifts(p, 6)
    else if (n === 1) scare(), drink(p, 'bottoms')
    else if (n <= 5) drink(p, 3)
  }
}

async function naughty(p: Player) {
  scene.shake++
  sfx.thunder()
  await announce({
    title: tx('The Naughty List', 'La liste des vilains'),
    body: tx(
      'Kramptus found your name. **Saving throw** on the d20.\n**11+**: you talk your way out (+3 🎁). **10 or less**: lose 3 🎁 and take **a shot**.\n**20**: steal 5 🎁 from the leader. **1**: Kramptus takes one of your stars.',
      'Kramptus a trouvé ton nom. **Jet de sauvegarde** au d20.\n**11+** : tu t\'en sors (+3 🎁). **10 ou moins** : tu perds 3 🎁 et tu prends **un shot**.\n**20** : vole 5 🎁 au premier. **1** : Kramptus te prend une étoile.',
    ),
    icon: '📜', tone: 'scary', speak: C.say.naughty(p.name), sub: tileName('naughty'),
  })
  const n = await d20(tx('Saving Throw', 'Jet de sauvegarde'))
  if (n === 20) {
    const top = ranking(game.players).find((x) => x !== p)
    if (top) steal(top, p, 5)
    sfx.good()
  } else if (n >= 11) gifts(p, 3), sfx.good()
  else {
    scare()
    gifts(p, -3)
    drink(p, 'shot')
    if (n === 1 && p.stars > 0) p.stars--, queue(p, '⭐', tx('Kramptus takes a star', 'Kramptus prend une étoile'), 'loss')
  }
}

async function mistletoe(p: Player) {
  const b = await choose({
    title: tx('Under the Mistletoe', 'Sous le gui'),
    body: tx(`**${p.name}**, truth or dare?\nRefuse and you take **a shot**.`, `**${p.name}**, action ou vérité ?\nSi tu refuses, tu prends **un shot**.`),
    icon: '🌿', a: tx('Truth', 'Vérité'), b: tx('Dare', 'Action'), tone: 'party', speak: C.say.mistletoe(p.name), sub: tileName('mistletoe'),
  })
  const close = b === 'A' && partnersOf(p, game.players).length && Math.random() < 0.45
  const text = tr(b === 'A' ? (close ? nextClose() : nextTruth()) : nextDare())
  const done = await confirm(b === 'A' ? tx('Truth', 'Vérité') : tx('Dare', 'Action'), text, b === 'A' ? '🤫' : '😈', b === 'A' ? tx('Answered', 'Répondu') : tx('Done', 'Fait'), tx('Chicken out 🐔', 'Je me dégonfle 🐔'))
  if (done) gifts(p, b === 'A' ? 4 : 6), sfx.good()
  else say(C.say.chicken(p.name)), drink(p, 'shot'), sfx.bad()
}

async function shop(p: Player) {
  say(C.say.shop(p.name))
  const stock = C.shuffle(Object.keys(C.ITEMS) as Item[]).slice(0, 3)
  const full = p.items.length >= MAX_ITEMS
  const opts = stock.map((k) => {
    const it = C.ITEMS[k]
    const off = it.price > p.gifts || (full && k !== 'stocking')
    return { icon: it.icon, label: `${tr(it.name)} · ${G(it.price)}`, sub: tr(it.text), off }
  })
  opts.push({ icon: '👋', label: tx('Leave', 'Partir'), sub: tx('Keep your gifts for the star.', 'Garde tes cadeaux pour l\'étoile.'), off: false })
  const i = await menu(tileName('shop'), tx(`You have **${G(p.gifts)}**. B: next · A: buy`, `Tu as **${G(p.gifts)}**. B : suivant · A : acheter`), '🛍️', opts)
  if (i >= stock.length) return
  const k = stock[i]
  p.gifts -= C.ITEMS[k].price
  sfx.good()
  give(p, k)
}

async function party(p: Player) {
  const pairs = activePairs(game.players)
  if (pairs.length && game.round > lastPairRound && Math.random() < 0.25) {
    const mine = pairs.filter((pr) => pr.includes(p))
    return pairMoment(...C.rand(mine.length ? mine : pairs))
  }
  say(C.say.party())
  const g = C.rand(['bauble', 'reindeer', 'vote', 'never', 'bauble'])
  if (g === 'bauble') await hotOrnament(p)
  else if (g === 'reindeer') await countReindeer()
  else if (g === 'vote') await vote()
  else await neverHave()
}

async function resolveTile(p: Player, depth = 0) {
  const kind = BOARD[vehicle(p).pos]
  switch (kind) {
    case 'start':
      await announce({ title: tileName('start'), body: tx('Hot chocolate by the fire. **+2 gifts.**', 'Un chocolat chaud au coin du feu. **+2 cadeaux.**'), icon: '🏠', tone: 'good' })
      return gifts(p, 2)
    case 'gift':
      return giftTile(p)
    case 'punch':
      return playCard(nextPunch(), p, tileName('punch'), C.say.punch(p.name))
    case 'krampus':
      return playCard(nextKrampus(), p, tileName('krampus'), C.say.krampus(p.name))
    case 'duel':
      return duel(p)
    case 'chimney':
      say(C.say.chimney(p.name))
      await flush(crews() ? tx('Down the chimney! The sleigh pops out somewhere else', 'Par la cheminée ! Le traîneau ressort ailleurs') : tx(`Down the chimney! ${p.name} pops out somewhere else`, `Par la cheminée ! ${p.name} ressort ailleurs`), '🧱')
      await teleport(C.randInt(1, BOARD.length - 1))
      if (depth < 1) return resolveTile(p, depth + 1)
      return
    case 'naughty':
      return naughty(p)
    case 'party':
      return party(p)
    case 'mistletoe':
      return mistletoe(p)
    case 'shop':
      return shop(p)
  }
}

// ─── Turns, rounds, the end ───────────────────────────────────────────────
/** Uses the item at `i` in the bag. Returns a fixed roll when the item replaces it. */
async function useItem(p: Player, i: number): Promise<{ steps?: number; twice?: boolean }> {
  const [item] = p.items.splice(i, 1)
  sfx.gong()
  if (item === 'glove') steal(await pick(tr(C.ITEMS.glove.name), tx('Who do you rob? 5 gifts', 'Tu dépouilles qui ? 5 cadeaux'), '🧤', [p.id], p), p, 5), say(C.say.steal())
  if (item === 'cracker') drink(await pick(tr(C.ITEMS.cracker.name), tx('Who takes the shot?', 'Qui prend le shot ?'), '🧨', [p.id], p), 'shot', '🧨'), sfx.boom()
  if (item === 'bell') return { twice: true }
  if (item === 'key') await teleport((game.star - 1 + BOARD.length) % BOARD.length, vehicle(p))
  if (item === 'compass') {
    const n = await menu(tr(C.ITEMS.compass.name), tx('How far?', 'Combien de cases ?'), '🧭', Array.from({ length: 10 }, (_, k) => ({ icon: '🛷', label: String(k + 1) })), p, true)
    return { steps: n + 1 }
  }
  return {}
}

/** The driver's phone: the six randomizers, and the bag. An item can be used before rolling. */
async function takeTurn(p: Player) {
  scene.focus = p.id
  say(C.say.turn(p.name))
  let steps: number | undefined
  while (steps === undefined) {
    await flush()
    ui.panel = { kind: 'banner', player: p, index: -1 }
    const rolls = tx('Roll', 'Lancer')
    const bag = tx('Use an item first', 'Utiliser un objet avant')
    const options: Opt[] = [
      ...RNGS.map((r) => ({ icon: RNG_INFO[r].icon, label: tr(RNG_INFO[r].name), sub: tr(RNG_INFO[r].text), group: rolls })),
      ...p.items.map((k) => ({ icon: C.ITEMS[k].icon, label: tr(C.ITEMS[k].name), sub: tr(C.ITEMS[k].text), group: bag })),
    ]
    const i = (await ask(p.id, { kind: 'choice', title: tx(`${p.name}, your turn`, `${p.name}, à toi`), icon: I.ride, options, grid: true })) as number
    if (i < RNGS.length) {
      ;(ui.panel as { index: number }).index = i
      sfx.tick(true)
      await sleep(600)
      ui.panel = null
      steps = await roll(p, RNGS[i])
      break
    }
    ui.panel = null
    const item = await useItem(p, i - RNGS.length)
    if (item.steps !== undefined) steps = item.steps
    else if (item.twice) steps = await roll(p, 'die', true)
  }
  if (steps === 0) {
    await announce({ title: tx('The reindeer refuse', 'Les rennes refusent'), body: crews() ? tx('**0.** The sleigh doesn\'t move.', '**0.** Le traîneau ne bouge pas.') : tx(`**0.** ${p.name} doesn't move.`, `**0.** ${p.name} ne bouge pas.`), icon: '🦌', tone: 'bad', who: p })
    return
  }
  await flush(crews() ? tx(`The sleigh moves ${steps}`, `Le traîneau avance de ${steps}`) : tx(`${p.name} moves ${steps}`, `${p.name} avance de ${steps}`), crews() ? '🛷' : '👣')
  await move(steps, p)
  await resolveTile(p)
  await flush()
}

const EVENTS = ['mulled', 'blizzard', 'aurora', 'avalanche', 'tax', 'santa', 'never', 'bauble', 'vote', 'star']

async function roundEvent() {
  const pairs = activePairs(game.players)
  if (pairs.length && game.round - lastPairRound >= 2 && Math.random() < 0.45) return pairMoment(...C.rand(pairs))
  const e = C.rand(EVENTS.filter((x) => x !== game.lastEvent))
  game.lastEvent = e
  sfx.gong()
  if (e === 'mulled') return mood('mulled', 2)
  if (e === 'blizzard') return mood('blizzard', 1)
  if (e === 'aurora') return mood('aurora', 1)
  if (e === 'avalanche') {
    const intro = tr(C.EVENT_INTRO.avalanche)
    await announce({ title: tx('Avalanche', 'Avalanche'), body: crews() ? tx('**Every sleigh is thrown somewhere else.**', '**Tous les traîneaux sont projetés ailleurs.**') : tx('**Everyone is thrown somewhere else.**', '**Tout le monde est projeté ailleurs.**'), icon: '🏔️', tone: 'scary', speak: intro })
    scene.shake++
    sfx.whoosh()
    for (const t of game.teams) t.pos = C.randInt(1, BOARD.length - 1)
    return sleep(1400)
  }
  if (e === 'tax') {
    const r = ranking(game.players)
    const top = r[0]
    const last = r[r.length - 1]
    await announce({
      title: tx('Kramptus\' Tax', 'L\'impôt de Kramptus'),
      body: tx(`**${top.name}**, you're too rich. Give **5 🎁 to ${last.name}** and take **a shot**.`, `**${top.name}**, t'es trop riche. Donne **5 🎁 à ${last.name}** et prends **un shot**.`),
      icon: '😈', tone: 'scary', speak: tr(C.EVENT_INTRO.tax),
    })
    steal(top, last, 5)
    drink(top, 'shot')
    return
  }
  if (e === 'santa') {
    await announce({ title: tx('Secret Santa', 'Père Noël secret'), body: tr(C.EVENT_INTRO.santa) + tx(' **3 gifts each.**', ' **3 cadeaux chacun.**'), icon: '🎅', tone: 'party', speak: tr(C.EVENT_INTRO.santa) })
    const out = game.players.map((p) => Math.min(3, p.gifts))
    game.players.forEach((p, i) => {
      p.gifts -= out[i]
      game.players[(i + 1) % game.players.length].gifts += out[i]
    })
    return sfx.whoosh()
  }
  if (e === 'star') {
    await announce({ title: tx('Shooting Star', 'Étoile filante'), body: tx('The star **flies somewhere else.** Plan again.', 'L\'étoile **file ailleurs.** Revoyez vos plans.'), icon: '💫', tone: 'scary' })
    return moveStar()
  }
  if (e === 'never') {
    say(tr(C.EVENT_INTRO.never))
    return neverHave()
  }
  if (e === 'bauble') return hotOrnament(game.players[0])
  return vote()
}

async function endRound() {
  const before = game.mood
  await roundMinigame()
  await flush()
  tickRound(game)
  if (before !== 'night' && game.mood === 'night') audioMood('night'), playMood('night')
  game.round++
  scatterPiles(game)
  if (game.round > game.rounds) return void (game.over = true)
  sfx.bell()
  const t = clockTime(game.round, game.rounds)
  toast(`🕰️ ${String(t.h).padStart(2, '0')}:${String(t.m).padStart(2, '0')} · ${tx('round', 'tour')} ${game.round}/${game.rounds}`, '#ffd27a')
  if (game.round === game.rounds) return mood('midnight', 1)
  if (game.round > 1 && Math.random() < 0.35) await roundEvent()
  await flush()
}

/** Mario Party style: three bonus stars handed out before the count. Ties all get it. */
async function bonusStars() {
  const awards: { icon: string; title: string; text: string; score: (p: Player) => number }[] = [
    { icon: '🫳', title: tx('Biggest Thief', 'Plus gros voleur'), text: tx('stole the most gifts', 'a volé le plus de cadeaux'), score: (p) => p.stolen },
    { icon: '🏆', title: tx('Minigame Champion', 'Champion des mini-jeux'), text: tx('won the most minigames', 'a gagné le plus de mini-jeux'), score: (p) => p.wins },
    { icon: '🍻', title: tx('Bottomless Throat', 'Gosier sans fond'), text: tx('drank the most', 'a le plus bu'), score: (p) => p.sips + p.shots * 3 + p.bottoms * 6 },
  ]
  await announce({ title: tx('Bonus Stars', 'Étoiles bonus'), body: tx('Before the count, Kramptus hands out **3 bonus stars**…', 'Avant le décompte, Kramptus distribue **3 étoiles bonus**…'), icon: '🌟', tone: 'party' })
  for (const a of awards) {
    const best = Math.max(...game.players.map(a.score))
    if (best <= 0) continue
    const winners = game.players.filter((p) => a.score(p) === best)
    await sleep(600)
    sfx.bell()
    await announce({ title: a.title, body: `**${winners.map((w) => w.name).join(', ')}** ${a.text}. **+1 ⭐**`, icon: a.icon, tone: 'good', speak: `${a.title}. ${winners.map((w) => w.name).join(', ')}.` })
    for (const w of winners) w.stars++
    scene.celebrate++
  }
}

async function finale() {
  scene.focus = null
  for (let i = 0; i < 3; i++) sfx.bell(), await sleep(900)
  await announce({ title: tx('MIDNIGHT', 'MINUIT'), body: tx('The clock strikes twelve. Kramptus counts the stars…', 'L\'horloge sonne les douze coups. Kramptus compte les étoiles…'), icon: '🕛', tone: 'scary', speak: tx('Midnight. Kramptus counts the stars.', 'Minuit. Kramptus compte les étoiles.') })
  await bonusStars()
  const r = ranking(game.players)
  // With crews, the whole last crew goes in the sack.
  const lastTeam = teamRanking(game).at(-1)!
  const losers = crews() ? crew(game, lastTeam) : [r[r.length - 1]]
  const names = losers.map((p) => p.name).join(', ')
  const stars = losers.reduce((a, p) => a + p.stars, 0)
  const purse = losers.reduce((a, p) => a + p.gifts, 0)
  await announce({
    title: tx(`${names} get${losers.length > 1 ? '' : 's'} the coal`, `${names} ${losers.length > 1 ? 'reçoivent' : 'reçoit'} le charbon`),
    body: tx(`With **${stars} ⭐ and ${G(purse)}**, ${names} go${losers.length > 1 ? '' : 'es'} in Kramptus' sack. **BOTTOMS UP.**`, `Avec **${stars} ⭐ et ${G(purse)}**, ${names} ${losers.length > 1 ? 'finissent' : 'finit'} dans le sac de Kramptus. **CUL SEC.**`),
    icon: '🪨', tone: 'bad', speak: tx(`${names}. Into the sack. Bottoms up.`, `${names}. Dans le sac. Cul sec.`), who: losers[0],
  })
  drink(losers, 'bottoms')
  await flush()
  scene.celebrate++
  sfx.good()
  const champ = crews() ? teamRanking(game)[0].name : r[0].name
  say(tx(`${champ} rule${crews() ? '' : 's'} the sleigh.`, `${champ} ${crews() ? 'règnent' : 'règne'} sur le traîneau.`))
  ui.panel = { kind: 'final', ranking: r }
  clearSave()
  await sleep(1500)
  await nextButton()
  await nextButton()
  location.reload()
}

export async function runGame() {
  audioMood(game.mood)
  playMood(game.mood)
  if (game.round === 1 && game.turn === 0 && !game.piles.some((v) => v !== 0)) {
    placeStar(game)
    scatterPiles(game)
    await announce({
      title: tx('Kramptus Stole the Sleigh', 'Kramptus a volé le traîneau'),
      body: tx(
        `Grab the 🎁 on the road. **${STAR_PRICE} 🎁 = 1 ⭐.** Most ⭐ at midnight wins, last one goes **bottoms up**.\nOn your turn, your phone buzzes: pick how to roll.${crews() ? `\n**Crews:** ${game.teams.map((t) => t.name).join(' · ')}. A crew shares its sleigh and its score, and pays for stars together.` : ''}`,
        `Ramasse les 🎁 sur la route. **${STAR_PRICE} 🎁 = 1 ⭐.** Le plus de ⭐ à minuit gagne, le dernier boit **cul sec**.\nÀ ton tour, ton téléphone vibre : choisis comment lancer.${crews() ? `\n**Équipages :** ${game.teams.map((t) => t.name).join(' · ')}. Un équipage partage son traîneau et son score, et paie les étoiles ensemble.` : ''}`,
      ),
      icon: '🛷', tone: 'party',
      speak: tx('Welcome aboard, little elves. At midnight, I count the stars. The poorest one goes in my sack.', 'Bienvenue à bord, petits lutins. À minuit, je compte les étoiles. Le plus pauvre finit dans mon sac.'),
    })
  }
  while (!game.over) {
    save()
    await takeTurn(current())
    game.teams[game.turn].drives++
    game.turn++
    if (game.turn >= game.teams.length) {
      game.turn = 0
      await endRound()
    }
  }
  await finale()
}
