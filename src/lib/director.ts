// The game, written as one long async script: show a panel, ask the right phone, apply the answer.
// Each crew (1 to 4 players) rides its own vehicle. The driver picks a randomizer on their phone, the
// vehicle moves, the driver collects what lies on the road and gets the tile's effect. Every round ends
// with a group game (games.ts). Panels, drinks and gifts go through stage.ts.
import {
  ALLEY_MAX, BOARD, LAP_BONUS, LOOP, MAX_ITEMS, NEXT, PREV, QUEST_AT, RNGS, STAR_PRICE, SUITS, TILE_INFO, VIP_PRICE, WHEEL, ZONES, cardLabel, cardOutcome, coinOutcome, d20Outcome, doubleOutcome,
  moveStar as moveStarRule, nextStar, offer, placeStars, questTiles, ranking, scatterPiles, tickRound, crew, teamRanking,
  type Drink, type Item, type Mood, type Player, type Quest, type Rng, type Segment, type Team, type TileKind,
} from './rules'
import { game, ui, scene, toast, byId, current, vehicle, crews, save, clearSave } from './state.svelte'
import { nextButton } from './input'
import { ask } from './phones.svelte'
import type { Opt } from './protocol'
import { I } from './theme'
import { sfx } from './audio'
import { tr, tx, type Tx } from './settings.svelte'
import * as C from './content'
import type { Ctx, Card } from './content'
import { admin } from './admin.svelte'
import { catalog } from './phones.svelte'
import { G, announce, choose, coin, confirm, d20, drink, face, flush, gifts, give, menu, nat, pick, pickFrom, play, pop, queue, scare, segText, showRng, sleep, steal, throwDice, tileName, timer } from './stage'
import { GAMES, force, gameById, gameIds, groupGame, pickGame, poll, reveal } from './games'
import { activePairs, partnersOf } from './secret.svelte'

const nextPunch = C.deck(C.PUNCH)
const nextKrampus = C.deck(C.KRAMPUS)
const nextPair = C.deck(C.PAIR_CHALLENGES)
let lastPairRound = -9
/** Everyone who doesn't ride with `p`. */
const others = (p: Player) => game.players.filter((x) => !vehicle(p).members.includes(x.id))

// ─── The vehicles ─────────────────────────────────────────────────────────
/**
 * Moves the driver's vehicle (the whole crew rides along). Forward, the driver grabs every gift pile
 * and lump of coal on the way and may buy the star; passing other vehicles is an overtake, landing on
 * one is a bump that steals from it.
 */
async function move(steps: number, driver = current()) {
  const v = vehicle(driver)
  scene.focus = driver.id
  const passed = new Set<Team>()
  for (let i = 0; i < Math.abs(steps); i++) {
    const roads = NEXT[v.pos]
    const quest = QUEST_AT[v.pos]
    v.pos = steps < 0 ? PREV[v.pos] : roads.length > 1 ? await chooseRoad(driver, roads) : roads[0]
    sfx.hop(i)
    await sleep(320)
    if (steps < 0) continue
    if (v.pos === 0) gifts(driver, LAP_BONUS), pop(tx('North Pole lap', 'Tour du Pôle Nord'), I.ride)
    if (quest && !QUEST_AT[v.pos]) await questExit(driver, quest)
    // Jumping onto someone to pass them: their crew drinks 2.
    for (const t of game.teams.filter((t) => t !== v && t.pos === v.pos && !passed.has(t))) {
      passed.add(t)
      if (i < steps - 1) sfx.whoosh(), drink(crew(game, t), 2, '💨'), pop() // the last tile is a bump, not an overtake
    }
    const pile = game.mood === 'evil' ? -Math.abs(game.piles[v.pos]) : game.piles[v.pos]
    if (pile > 0) {
      game.piles[v.pos] = 0
      gifts(driver, pile) // the scoreboard counts up on the spot
      sfx.good()
      pop()
    } else if (pile < 0) {
      game.piles[v.pos] = 0
      gifts(driver, Math.min(-2, pile))
      drink(driver, 2, '🪨')
      sfx.bad()
      pop()
    }
    if (game.stars.includes(v.pos)) game.mood === 'evil' ? evilStar(driver) : await starStop(driver)
  }
  if (steps > 0 && bump(driver, v)) pop(tx('Bump!', 'Carambolage !'), I.ride)
  if (ui.pops.length) await sleep(700) // time to read the last one before the tile speaks
}

/** A fork: the driver picks the main road or the side quest on their phone. */
async function chooseRoad(p: Player, roads: number[]) {
  const q = QUEST_AT[roads[1]]!
  const title = tx('Which way?', 'Par où ?')
  const options = [
    { icon: '🛣️', label: tx('Main road', 'Route principale'), sub: tx('Longer, but no nasty surprises.', 'Plus long, mais sans mauvaise surprise.') },
    { icon: q.icon, label: tr(q.name), sub: tr(q.text) },
  ]
  scene.fork = roads
  ui.panel = { kind: 'fork', title, who: p.id, options, index: -1 }
  sfx.gong()
  const i = (await ask(p.id, { kind: 'choice', title, icon: '🔀', options })) as number
  ;(ui.panel as { index: number }).index = i
  sfx.tick(true)
  await sleep(500)
  scene.fork = null
  ui.panel = null
  if (i === 1) await questEnter(p, q)
  return roads[i]
}

// ─── Side quests: what's ahead at the gate, a toll, and a prize at the far end ─────────────────
const EXITS: Record<Quest['id'], { mine: Tx; theirs: Tx; gain(p: Player): unknown; malus(who: Player[]): unknown }> = {
  vip: {
    mine: [`A star for ${VIP_PRICE} 🎁 instead of ${STAR_PRICE} (can't afford it? +5 🎁)`, `Une étoile à ${VIP_PRICE} 🎁 au lieu de ${STAR_PRICE} (pas les moyens ? +5 🎁)`], theirs: ['The others pay 3 🎁 each', 'Les autres perdent 3 🎁 chacun'],
    gain: (p) => (p.gifts >= VIP_PRICE ? (gifts(p, -VIP_PRICE), p.stars++, scene.celebrate++, queue(p, '⭐', '+1', 'gain')) : gifts(p, 5)), malus: (who) => gifts(who, -3),
  },
  backstage: {
    mine: ['A random item', 'Un objet au hasard'], theirs: ['The others go back 4 tiles', 'Les autres reculent de 4 cases'],
    gain: (p) => give(p, C.rand(LOOT)), malus: (who) => pushBack(who, 4),
  },
  secret: {
    mine: ['Flip a coin: 10 🎁 or an item', 'Pile ou face : 10 🎁 ou un objet'], theirs: ['The others drink 2 sips', 'Les autres boivent 2 gorgées'],
    gain: async (p) => ((await coin(tx('Heads: 10 🎁, tails: an item', 'Face : 10 🎁, pile : un objet'))) ? gifts(p, 10) : give(p, C.rand(LOOT))), malus: (who) => drink(who, 2),
  },
  alley: {
    mine: [`Double or nothing: heads doubles your 🎁 (+${ALLEY_MAX} at most), tails halves them`, `Quitte ou double : face, tes 🎁 doublent (+${ALLEY_MAX} max). Pile, tu en perds la moitié`], theirs: ['The others drink 3 sips', 'Les autres boivent 3 gorgées'],
    gain: async (p) => gifts(p, (await coin(tx('Double or nothing', 'Quitte ou double'))) ? Math.min(ALLEY_MAX, p.gifts) : -Math.ceil(p.gifts / 2)), malus: (who) => drink(who, 3),
  },
  express: {
    mine: ['+6 🎁', '+6 🎁'], theirs: ['The others drink 2 sips', 'Les autres boivent 2 gorgées'],
    gain: (p) => gifts(p, 6), malus: (who) => drink(who, 2),
  },
}
const LOOT: Item[] = ['glove', 'bell', 'compass', 'stocking', 'cracker', 'key']

function pushBack(who: Player[], n: number) {
  for (const t of new Set(who.map(vehicle))) for (let i = 0; i < n; i++) t.pos = PREV[t.pos]
  sfx.whoosh()
}

/** At the gate: what lies on the way, then the toll. */
async function questEnter(p: Player, q: Quest) {
  const count = new Map<TileKind, number>()
  for (const i of questTiles(q)) count.set(BOARD[i], (count.get(BOARD[i]) ?? 0) + 1)
  const ahead = [...count].map(([k, n]) => `${TILE_INFO[k].icon} ${tileName(k)}${n > 1 ? ` ×${n}` : ''}`).join(' · ')
  const exit = `${tx('**At the exit:**', '**Au bout :**')} ${tr(EXITS[q.id].mine)}`
  const o = { title: tr(q.name), icon: q.icon, tone: 'party' as const, sub: tx('Side road', 'Détour'), who: p }
  if (q.id === 'vip') {
    const tip = await choose({ ...o, body: `${ahead}\n${exit}\n${tx('The bouncer holds out a hand.', 'Le videur tend la main.')}`, a: tx('Tip 3 🎁', 'Donner 3 🎁'), b: tx('Drink 2 sips', 'Boire 2 gorgées') })
    if (tip === 'A' && p.gifts >= 3) gifts(p, -3)
    else drink(p, 2)
    return flush(tx('Entry fee', 'Droit d\'entrée'), q.icon)
  }
  const toll = q.id === 'alley' ? `\n${crews() ? tx('To get in: **everyone on board drinks 2 sips.**', 'Pour entrer : **2 gorgées pour toute l\'équipe.**') : tx('To get in: **2 sips.**', 'Pour entrer : **2 gorgées.**')}` : ''
  await announce({ ...o, body: `${ahead}\n${exit}${toll}` })
  if (!toll) return
  drink(crew(game, vehicle(p)), 2)
  await flush(tx('Entry fee', 'Droit d\'entrée'), q.icon)
}

/** At the far end: a prize for you, or something nasty for everyone else. A crew of two or more gets both. */
async function questExit(p: Player, q: Quest) {
  const e = EXITS[q.id]
  const rest = others(p)
  const both = vehicle(p).members.length > 1
  const o = { title: tr(q.name), icon: q.icon, tone: 'good' as const, sub: tx('End of the side road', 'Fin du détour'), who: p }
  let mine = true
  if (both || !rest.length) await announce({ ...o, body: `**${tr(e.mine)}**${rest.length ? `\n${tr(e.theirs)}` : ''}` })
  else mine = (await choose({ ...o, body: tx('Something nice for you, or something nasty for them?', 'Un truc sympa pour toi, ou une crasse pour les autres ?'), a: tr(e.mine), b: tr(e.theirs) })) === 'A'
  if (mine) await e.gain(p)
  if (!mine || both) e.malus(rest)
  await flush(tr(q.name), q.icon)
}

/** Landing on another vehicle: the driver snatches 2 gifts from its richest rider. */
function bump(driver: Player, v: Team) {
  const hit = game.teams.filter((t) => t !== v && t.pos === v.pos)
  if (!hit.length) return false
  scene.shake++
  sfx.boom()
  for (const t of hit) steal(crew(game, t).sort((a, b) => b.gifts - a.gifts)[0], driver, 2)
  return true
}

/** Cursed presents: the stars turn too. Whoever drives by one loses a star (a mate's, when the driver has none). */
function evilStar(p: Player) {
  const loser = crew(game, vehicle(p)).sort((a, b) => (a === p ? -1 : b === p ? 1 : b.stars - a.stars)).find((m) => m.stars)
  if (loser) loser.stars--, queue(loser, '⭐', '−1', 'loss')
  else drink(p, 2, tx('no star to lose', 'pas d\'étoile à perdre'))
  scene.shake++
  sfx.thunder()
  pop(tx('Cursed star!', 'Étoile maudite !'), '😈')
}

/** A crew pays for the star together: the driver first, then the others. */
async function starStop(p: Player) {
  sfx.bell()
  const mates = crew(game, vehicle(p)).sort((a, b) => (a === p ? -1 : b === p ? 1 : 0))
  const purse = mates.reduce((a, m) => a + m.gifts, 0)
  const team = mates.length > 1
  const have = team ? tx(`Your crew has ${G(purse)}.`, `Ton équipe a ${G(purse)}.`) : tx(`You have ${G(purse)}.`, `Tu as ${G(purse)}.`)
  // Too poor: no card to tap away, the popup says it.
  if (purse < STAR_PRICE) return drink(p, 1), flush(tx(`A star costs ${G(STAR_PRICE)}. ${have}`, `Une étoile coûte ${G(STAR_PRICE)}. ${have}`), '⭐')
  const buy = await choose({
    title: tx('The Star', 'L\'Étoile'),
    body: tx(`**${p.name}**, buy the star for **${G(STAR_PRICE)}**? ${have}`, `**${p.name}**, tu achètes l'étoile à **${G(STAR_PRICE)}** ? ${have}`),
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
  // Bought and toasted in one popup: the others drink 1 out of jealousy.
  drink(game.players.filter((x) => !mates.includes(x)), 1)
  await flush(tx(`${p.name} buys a star!`, `${p.name} s'offre une étoile !`), '🌟')
  await moveStar(vehicle(p).pos)
}

/** The star on `from` (the one just bought, or any) turns up somewhere else. */
async function moveStar(from = C.rand(game.stars)) {
  await flush()
  moveStarRule(game, from)
  sfx.whoosh()
  toast(`⭐ ${tx('the star has moved', 'l\'étoile a changé de place')}`, '#ffd23f')
  await sleep(900)
}

async function teleport(pos: number, v = vehicle()) {
  await flush()
  sfx.whoosh()
  v.pos = pos
  await sleep(1100)
}

/** What the last physical dice showed, said again in the popup of the move. */
let rolled = ''
/** Rolls the chosen randomizer and applies its side effects. Returns how far the sleigh goes. */
async function roll(p: Player, rng: Rng, twice = false): Promise<number> {
  let seg: Segment & { others?: Drink }
  if (rng === 'die') {
    // You pick how far you go; the die picks what it costs: 2–6 sips, a 1 is a shot.
    const max = twice ? 12 : 6
    const steps = 1 + (await menu(tx('How far?', 'Combien de cases ?'), tx('Then the die decides your sips. **A 1 is a shot.**', 'Ensuite, le dé décide de tes gorgées. **Un 1, c\'est un shot.**'), '🎯', Array.from({ length: max }, (_, k) => ({ label: String(k + 1) })), p, true))
    const [d] = await throwDice(1)
    seg = { steps, drink: d === 1 ? 'shot' : d }
    rolled = `${d} · `
  } else if (rng === 'double') {
    const [a, b] = await throwDice(2)
    seg = doubleOutcome(a, b)
    rolled = `${a} + ${b} · `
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
    const n = await showRng('d20', 0, (v) => `${nat(v)} · ${segText(d20Outcome(v))}`, p.name)
    seg = d20Outcome(n)
    if (n === 1) scare()
  }
  if (seg.gifts) gifts(p, seg.gifts), sfx.good()
  if (seg.drink) drink(p, seg.drink, C.RNG_INFO[rng].icon)
  if (seg.others) drink(game.players.filter((x) => x !== p), seg.others, '🎲 20')
  if (seg.steps === 6) {
    const cursed = game.players.filter((x) => x.effects.some((e) => e.kind === 'six'))
    if (cursed.length) drink(cursed, 2, '6️⃣')
  }
  return seg.steps
}

// ─── Moods ────────────────────────────────────────────────────────────────
const MOOD_TITLE: Record<Mood, [string, string]> = {
  mulled: ['MULLED WINE FEVER', 'FIÈVRE DU VIN CHAUD'], blizzard: ['BLIZZARD', 'TEMPÊTE DE NEIGE'], aurora: ['NORTHERN LIGHTS', 'AURORE BORÉALE'],
  fever: ['LAST ROUND', 'DERNIER TOUR'], evil: ['CURSED PRESENTS!', 'CADEAUX MAUDITS !'], blackout: ['BLACKOUT', 'PANNE DE COURANT'],
  rush: ['RUSH HOUR', 'HEURE DE POINTE'], night: ['Night', 'Nuit'],
}

const MOOD_ICON: Record<Mood, string> = { mulled: '🍷', blizzard: '🌨️', aurora: '🌌', fever: '🔥', evil: '😈', blackout: '🔦', rush: '⚡', night: '🌙' }

/** `say`: false when the card that starts it has already explained it. */
async function mood(m: Mood, rounds: number, say = true) {
  game.mood = m
  game.moodRounds = rounds
  const title = tr(MOOD_TITLE[m])
  if (m === 'blizzard') return scare(), groupGame(GAMES.snowball, undefined, title)
  if (say) await announce({ title, body: tr(C.EVENT_INTRO[m]), icon: MOOD_ICON[m], tone: m === 'aurora' ? 'party' : 'scary' })
  if (m === 'aurora') gifts(game.players, 3), await flush(), drink(game.players, 2) // two short lists: 26 lines don't fit
}

/** Everyone votes for someone (never for themselves). Resolves with the most voted; ties are drawn. */
async function vote(title: string, body: string, icon: string) {
  const ps = game.players
  const picks = await poll({ title, body, icon, options: ps.map((p) => ({ label: p.name, pid: p.id })), ms: 12000 }, ps)
  const votes = ps.map((x, i) => ps.filter((p) => p !== x && picks[p.id] === i).length)
  const top = C.rand(ps.filter((_, i) => votes[i] === Math.max(...votes)))
  await reveal([ps.indexOf(top)])
  ui.panel = null
  return top
}
/** Everyone picks one of two sides. Resolves with who chose each. */
async function sides(title: string, body: string, icon: string, a: string, b: string): Promise<[Player[], Player[]]> {
  const picks = await poll({ title, body, icon, options: [{ label: a }, { label: b }] }, game.players)
  const camp = (i: number) => game.players.filter((p) => picks[p.id] === i)
  await sleep(1200)
  ui.panel = null
  return [camp(0), camp(1)]
}

function ctx(me: Player): Ctx {
  return {
    me, game, others: others(me),
    announce: (o) => announce({ ...o, who: me }),
    choose: (o) => choose({ who: me, ...o }),
    pick: (t, b, i, ex) => (ex ? pick(t, b, i, ex, me) : pickFrom(t, b, i, game.players.map((p) => p.id), me)),
    vote, sides,
    versus: async (rival, g) => ((s) => s[0] >= s[1])(await play([me, rival], g)),
    drink, gifts, steal, give,
    effect: (p, e) => p.effects.push(e),
    handOut: (n) => ((me.given += n), queue(me, '🍺', tx(`hands out ${n} sips`, `distribue ${n} gorgées`), 'item')),
    move: (n) => move(n, me), teleport: (pos) => teleport(pos, vehicle(me)), moveStar, coin, d20, timer, scare,
    mood: (m, rounds) => mood(m, rounds, false),
  }
}

async function playCard(card: Card, me: Player, kind: string) {
  const body = tr(card.text).replace('{rule}', C.ruleIdea())
  const title = tr(card.title)
  const c = ctx(me)
  if (card.direct) return card.run(c)
  const b = card.choice
    ? await choose({ title, body, icon: card.icon, a: tr(card.choice[0]), b: tr(card.choice[1]), tone: card.tone, sub: kind, who: me })
    : (await announce({ title, body, icon: card.icon, tone: card.tone, sub: kind, who: me }), undefined)
  await card.run(c, b)
}

// ─── Secret pairs ─────────────────────────────────────────────────────────
/** Looks like a random draw: the highlight spins around the players and slows down onto `target`. */
async function roulette(target: Player, title: string, body: string, exclude: string[] = []) {
  const ids = game.players.filter((p) => !exclude.includes(p.id)).map((p) => p.id)
  const panel = { kind: 'pick' as const, title, body, icon: '✨', ids, index: 0, auto: true }
  ui.panel = panel
  const steps = ids.length + ids.indexOf(target.id) + 1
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
  await roulette(a, tx('The spirit of Christmas chooses…', 'Le hasard choisit…'), tx('A first player…', 'Une première personne…'))
  await roulette(b, tx('The spirit of Christmas chooses…', 'Le hasard choisit…'), tx(`…and a second one, to go with ${a.name}.`, `…et une deuxième, pour aller avec ${a.name}.`), [a.id])
  const ch = nextPair()
  const title = tr(ch.title)
  const body = tr(ch.text).replaceAll('{a}', a.name).replaceAll('{b}', b.name)
  if (ch.kind === 'duel') {
    await announce({ title, body, icon: ch.icon, tone: 'party', sub: tx('Head to head', 'Face-à-face') })
    const winner = await pickFrom(tx('Who won?', 'Qui a gagné ?'), title, '🏆', [a.id, b.id])
    const loser = winner === a ? b : a
    gifts(winner, 5)
    drink(loser, 3)
    return
  }
  const done = await confirm(title, body, ch.icon, tx('Done', 'C\'est fait'), tx('No thanks: 3 sips each', 'On passe : 3 gorgées chacun'))
  if (!done) return drink([a, b], 3)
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
    await roulette(rival, tx('Snowball Duel', 'Duel de boules de neige'), tx(`Who will face ${p.name}?`, `Qui va affronter ${p.name} ?`), [p.id])
  } else rival = await pick(tx('Snowball Duel', 'Duel de boules de neige'), tx('Who do you challenge?', 'Tu défies qui ?'), '❄️', [p.id], p)
  const high = (await choose({
    title: tx('The stakes', 'La mise'),
    body: tx(`**${p.name}** vs **${rival.name}** (${G(rival.gifts)}). The loser pays the winner and drinks.`, `**${p.name}** contre **${rival.name}** (${G(rival.gifts)}). Qui perd paie, et boit.`),
    icon: '💰', a: tx('3 🎁 + 3 sips', '3 🎁 + 3 gorgées'), b: tx('8 🎁 + a shot', '8 🎁 + un shot'), tone: 'scary',
  })) === 'B'
  const kind = C.rand(['snowball', 'mash', 'dots', 'slice', 'physical'] as const)
  let winner: Player
  if (kind === 'physical') {
    const d = C.rand(C.PHYSICAL_DUELS)
    const t = tr(d.title)
    await announce({ title: t, body: `**${p.name}** vs **${rival.name}**\n${tr(d.text)}`, icon: d.icon, tone: 'party' })
    winner = await pickFrom(tx('Who won?', 'Qui a gagné ?'), t, '🏆', [p.id, rival.id])
  } else {
    const s = await play([p, rival], kind)
    winner = s[0] >= s[1] ? p : rival
  }
  const loser = winner === p ? rival : p
  sfx.good()
  scene.celebrate++
  steal(loser, winner, high ? 8 : 3)
  drink(loser, high ? 'shot' : 3)
  await flush(tx(`${winner.name} wins the duel`, `${winner.name} gagne le duel`), '🏆')
}

async function giftTile(p: Player) {
  if (Math.random() < 0.75) {
    let n = C.randInt(3, 6)
    const double = p.effects.find((e) => e.kind === 'double')
    if (double) (n *= 2), (double.rounds = Math.min(double.rounds, 1))
    gifts(p, n)
    return flush(double ? tx('A gift, doubled by your magnet!', 'Un cadeau, doublé par ton aimant !') : tx('A gift!', 'Un cadeau !'), '🎁')
  }
  const title = tx('All on the D20', 'Tout sur le D20')
  await announce({
    title,
    body: tx('The present is locked: the d20 opens it.\n**20**: +12 gifts, and the others drink 3. **11-19**: +6 gifts. **2-10**: 3 sips. **1**: bottoms up.', 'Le cadeau est fermé à clé : c\'est le d20 qui l\'ouvre.\n**20** : +12 cadeaux, et les autres boivent 3. **11-19** : +6 cadeaux. **2-10** : 3 gorgées. **1** : cul sec.'),
    icon: '🐉', tone: 'scary',
  })
  const n = await d20(title)
  if (n === 20) gifts(p, 12), drink(game.players.filter((x) => x !== p), 3)
  else if (n >= 11) gifts(p, 6)
  else if (n === 1) scare(), drink(p, 'bottoms')
  else drink(p, 3)
}

async function naughty(p: Player) {
  scene.shake++
  sfx.thunder()
  await announce({
    title: tx('The Naughty List', 'La liste des vilains'),
    body: tx(
      'Kramptus found your name. Try to talk your way out with the d20.\n**11 or more**: it works, +3 🎁. **10 or less**: −3 🎁 and **a shot**.\n**20**: you also steal 5 🎁 from the leader. **1**: you lose half your 🎁.',
      'Kramptus a trouvé ton nom. Essaie de négocier avec le d20.\n**11 ou plus** : ça passe, +3 🎁. **10 ou moins** : −3 🎁 et **un shot**.\n**20** : tu voles en plus 5 🎁 à la personne en tête. **1** : tu perds la moitié de tes 🎁.',
    ),
    icon: '📜', tone: 'scary', sub: tileName('naughty'),
  })
  const n = await d20(tx('Talk your way out', 'Négociation'))
  if (n >= 11) {
    gifts(p, 3)
    const top = ranking(game.players).find((x) => x !== p)
    if (n === 20 && top) steal(top, p, 5)
    return sfx.good()
  }
  scare()
  gifts(p, n === 1 ? -Math.ceil(p.gifts / 2) : -3)
  drink(p, 'shot')
}

/** Two items, two tickets for dice you weren't offered this turn, or the door. */
async function shop(p: Player) {
  const some = (l: Item[]) => C.shuffle([...l]).slice(0, 2)
  const stock = [...some([...LOOT, 'velvet']), ...some(RNGS.filter((r) => !offered.includes(r)))]
  const full = p.items.length >= MAX_ITEMS
  const opts = stock.map((k) => {
    const it = C.ITEMS[k]
    return { icon: it.icon, label: `${tr(it.name)} · ${G(it.price)}`, sub: tr(it.text), off: it.price > p.gifts || (full && k !== 'stocking') }
  })
  opts.push({ icon: '👋', label: tx('Leave', 'Ne rien prendre'), sub: tx('Save your gifts for a star.', 'Garder tes cadeaux pour une étoile.'), off: false })
  const i = await menu(tileName('shop'), tx(`You have **${G(p.gifts)}**.`, `Tu as **${G(p.gifts)}**.`), '🛍️', opts, p)
  if (i >= stock.length) return
  gifts(p, -C.ITEMS[stock[i]].price)
  sfx.good()
  give(p, stock[i])
}

async function party(p: Player) {
  const pairs = activePairs(game.players)
  if (pairs.length && game.round > lastPairRound && Math.random() < 0.25) {
    const mine = pairs.filter((pr) => pr.includes(p))
    return pairMoment(...C.rand(mine.length ? mine : pairs))
  }
  return groupGame(pickGame('bar'), p, tileName('party'))
}

/** A good surprise. */
async function jackpot(p: Player) {
  const rest = others(p)
  const win = C.rand<{ icon: string; text: Tx; run(): unknown }>([
    { icon: '🎁', text: ['**+12 gifts.** The machine is broken, don\'t tell anyone.', '**+12 cadeaux.** La machine est cassée, ne dis rien.'], run: () => gifts(p, 12) },
    { icon: '🎁', text: ['**+8 gifts and an item.**', '**+8 cadeaux et un objet.**'], run: () => (gifts(p, 8), give(p, C.rand(LOOT))) },
    { icon: '🫳', text: ['**Velvet gloves:** use them to steal 10 gifts from anyone.', '**Des gants de velours :** de quoi voler 10 cadeaux à qui tu veux.'], run: () => give(p, 'velvet') },
    { icon: '⭐', text: ['**+5 gifts and a lift:** you wait right in front of the next star.', '**+5 cadeaux et on te dépose** juste devant la prochaine étoile.'], run: () => (gifts(p, 5), teleport(PREV[nextStar(game, vehicle(p).pos)], vehicle(p))) },
    { icon: '💰', text: ['**+8 gifts for you, +2 for everyone else.** They can thank you.', '**+8 cadeaux pour toi, +2 pour tous les autres.** Ils peuvent te remercier.'], run: () => (gifts(p, 8), gifts(rest, 2)) },
  ])
  scene.celebrate++
  await announce({ title: tileName('jackpot'), body: tr(win.text), icon: win.icon, tone: 'party', sub: tileName('jackpot'), who: p })
  await win.run()
}

/** A bad surprise. Backstage it goes off on everybody else. */
async function trap(p: Player) {
  const away = QUEST_AT[vehicle(p).pos]?.id === 'backstage' ? others(p) : []
  const who = away.length ? away : [p]
  const t = C.rand<{ text: Tx; run(): unknown }>([
    { text: ['A hole in the pocket. **−4 gifts.**', 'Poche trouée. **−4 cadeaux.**'], run: () => gifts(who, -4) },
    { text: ['Wrong way. **Back 4 tiles.**', 'Mauvais chemin. **Retour 4 cases en arrière.**'], run: () => pushBack(who, 4) },
    { text: ['The bottom of the bottle. **4 sips.**', 'Le fond de la bouteille. **4 gorgées.**'], run: () => drink(who, 4) },
    { text: ['Pickpocket! **One item gone.** Empty bag: 3 sips.', 'Pickpocket ! **Un objet en moins.** Sac vide : 3 gorgées.'], run: () => who.forEach((x) => (x.items.length ? queue(x, C.ITEMS[x.items.pop()!].icon, tx('gone', 'envolé'), 'loss') : drink(x, 3))) },
  ])
  scare()
  await announce({ title: away.length ? tx('A trap for everyone else!', 'Piège pour tous les autres !') : tileName('trap'), body: tr(t.text), icon: '💣', tone: 'scary', sub: tileName('trap'), who: p })
  t.run()
  await flush()
}

async function resolveTile(p: Player, depth = 0) {
  const at = vehicle(p).pos
  const kind = (force.tile as TileKind) || (game.mood === 'blackout' ? C.rand(['trap', 'jackpot'] as const) : BOARD[at])
  switch (kind) {
    case 'start':
      gifts(p, 2)
      return flush(tx('Hot chocolate by the fire.', 'Un chocolat chaud au coin du feu.'), '🏠')
    case 'gift':
      return giftTile(p)
    case 'punch':
      return playCard(nextPunch(), p, tileName('punch'))
    case 'krampus':
      return playCard(nextKrampus(), p, tileName('krampus'))
    case 'duel':
      return duel(p)
    case 'chimney':
      await flush(crews() ? tx('Down the chimney! The sleigh comes out somewhere else', 'Par la cheminée ! Le traîneau ressort ailleurs') : tx(`Down the chimney! ${p.name} comes out somewhere else`, `Par la cheminée ! ${p.name} ressort ailleurs`), '🧱')
      await teleport(C.randInt(1, LOOP - 1))
      if (depth < 1) return resolveTile(p, depth + 1)
      return
    case 'naughty':
      return naughty(p)
    case 'party':
      return party(p)
    case 'shop':
      return shop(p)
    case 'jackpot':
      return jackpot(p)
    case 'trap':
      return trap(p)
    case 'game': {
      const winner = await groupGame(pickGame(ZONES[at]), p)
      if (winner && QUEST_AT[at]?.id === 'secret') gifts(winner, 3)
    }
  }
}

// ─── Turns, rounds, the end ───────────────────────────────────────────────
/** This turn's two randomizers. */
let offered: Rng[] = []

/** Uses the item at `i` in the bag. Returns a fixed roll when the item replaces it. */
async function useItem(p: Player, i: number): Promise<{ steps?: number; twice?: boolean }> {
  const [item] = p.items.splice(i, 1)
  sfx.gong()
  if (item === 'glove' || item === 'velvet') {
    const n = item === 'glove' ? 5 : 10
    steal(await pick(tr(C.ITEMS[item].name), tx(`Who do you rob? ${n} gifts`, `Tu voles ${n} cadeaux à qui ?`), C.ITEMS[item].icon, [p.id], p), p, n)
  }
  if (item === 'cracker') drink(await pick(tr(C.ITEMS.cracker.name), tx('Who takes the shot?', 'Qui prend le shot ?'), '🧨', [p.id], p), 'shot', '🧨'), sfx.boom()
  if (RNGS.includes(item as Rng)) return { steps: await roll(p, item as Rng) }
  if (item === 'bell') return { twice: true }
  if (item === 'key') await teleport(PREV[nextStar(game, vehicle(p).pos)], vehicle(p))
  if (item === 'compass') {
    const n = await menu(tr(C.ITEMS.compass.name), tx('How far?', 'Combien de cases ?'), '🧭', Array.from({ length: 10 }, (_, k) => ({ icon: '🛷', label: String(k + 1) })), p, true)
    return { steps: n + 1 }
  }
  return {}
}

/** The driver's phone: two random randomizers, and the bag. An item can be used before rolling. */
async function takeTurn(p: Player) {
  scene.focus = p.id
  let steps: number | undefined
  rolled = ''
  const two = (offered = offer())
  while (steps === undefined) {
    await flush()
    ui.panel = { kind: 'banner', player: p, index: -1 }
    const rolls = tx('Roll', 'Lance')
    const bag = tx('Use an item first', 'Ou joue un objet d\'abord')
    const options: Opt[] = [
      ...two.map((r) => ({ icon: C.RNG_INFO[r].icon, label: tr(C.RNG_INFO[r].name), sub: tr(C.RNG_INFO[r].text), group: rolls })),
      ...p.items.map((k) => ({ icon: C.ITEMS[k].icon, label: tr(C.ITEMS[k].name), sub: tr(C.ITEMS[k].text), group: bag })),
    ]
    const i = (await ask(p.id, { kind: 'choice', title: tx(`${p.name}, your turn`, `${p.name}, à toi`), icon: I.ride, options, grid: true })) as number
    if (i < two.length) {
      ;(ui.panel as { index: number }).index = i
      sfx.tick(true)
      await sleep(600)
      ui.panel = null
      steps = await roll(p, two[i])
      break
    }
    ui.panel = null
    const item = await useItem(p, i - two.length)
    if (item.steps !== undefined) steps = item.steps
    else if (item.twice) steps = await roll(p, 'die', true)
  }
  if (steps && game.mood === 'rush') steps += 3
  if (steps === 0) return flush(crews() ? tx('0: the reindeer refuse', '0 : les rennes refusent') : tx(`0: ${p.name} doesn't move`, `0 : ${p.name} reste sur place`), '🦌')
  const n = tx(`${steps} tile${steps > 1 ? 's' : ''}`, `${steps} case${steps > 1 ? 's' : ''}`)
  await flush(rolled + (crews() ? tx(`the sleigh moves ${n}`, `le traîneau avance de ${n}`) : tx(`${p.name} moves ${n}`, `${p.name} avance de ${n}`)), crews() ? '🛷' : '👣')
  await move(steps, p)
  await resolveTile(p)
  await flush()
}

/** One surprise between two rounds, dealt like a deck. A function runs on its own; the others are announced first. */
type Event = { icon: string; title: Tx; text: Tx; tone?: 'good' | 'scary' | 'party'; run(): unknown }
const EVENTS: Record<string, Event | (() => Promise<unknown>)> = {
  mulled: () => mood('mulled', 2),
  blizzard: () => mood('blizzard', 1),
  aurora: () => mood('aurora', 1),
  evil: () => mood('evil', 1),
  blackout: () => mood('blackout', 1),
  rush: () => mood('rush', 1),
  golden: () => groupGame(pickGame(), undefined, tx('Golden game: double prizes', 'Jeu en or : gains doublés'), 2),
  never: () => groupGame(GAMES.never, undefined, tx('Confession time', 'L\'heure des aveux')),
  avalanche: {
    icon: '🏔️', title: ['Avalanche', 'Avalanche'], text: ['**Everyone is thrown somewhere else** on the board.', '**Tout le monde atterrit ailleurs** sur le plateau.'], tone: 'scary',
    run: () => (scene.shake++, game.teams.forEach((t) => (t.pos = C.randInt(1, LOOP - 1)))),
  },
  tax: {
    icon: '😈', title: ['Kramptus\' Tax', 'La taxe de Kramptus'], text: ['The player **in first place** gives 5 gifts to the **last** and takes a shot.', 'La personne **en tête** donne 5 cadeaux à la **dernière** et prend un shot.'], tone: 'scary',
    run: () => ((r) => (steal(r[0], r.at(-1)!, 5), drink(r[0], 'shot')))(ranking(game.players)),
  },
  santa: {
    icon: '🎅', title: ['Secret Santa', 'Père Noël secret'], text: ['**Everyone gives 3 gifts** to the next player.', '**Chacun donne 3 cadeaux** à la personne qui joue après.'],
    run() {
      const out = game.players.map((p) => Math.min(3, p.gifts))
      game.players.forEach((p, i) => gifts(p, out.at(i - 1)! - out[i]))
    },
  },
  tour: {
    icon: '💫', title: ['Stars on Tour', 'Les étoiles en tournée'], text: ['**Every star moves** to another tile. Plan again.', '**Toutes les étoiles changent de case.** Revoyez vos plans.'], tone: 'scary',
    async run() {
      for (const i of [...game.stars]) moveStarRule(game, i)
      await sleep(900)
    },
  },
  crush: {
    icon: '🌪️', title: ['The Crush', 'La bousculade'], text: ['**Everyone on the same tile**, 3 steps before a star. And 2 sips each.', '**Tout le monde sur la même case**, à 3 pas d\'une étoile. Et 2 gorgées chacun.'],
    run() {
      const at = [1, 2, 3].reduce((i) => PREV[i], C.rand(game.stars))
      game.teams.forEach((t) => (t.pos = at))
      drink(game.players, 2)
    },
  },
  swap: {
    icon: '🔁', title: ['Swap Places', 'Chaises musicales'], text: ['**Everyone takes the place** of the player after them.', '**Chacun prend la place** de la personne qui joue après.'],
    run() {
      const at = game.teams.map((t) => t.pos)
      game.teams.forEach((t, i) => (t.pos = at[(i + 1) % at.length]))
    },
  },
  rain: {
    icon: '🎁', title: ['Gift Rain', 'Pluie de cadeaux'], text: ['**Gifts all over the road**, and 2 each right away.', '**Des cadeaux partout sur la route**, et déjà 2 pour chacun.'], tone: 'good',
    run: () => (scatterPiles(game, Math.round(BOARD.length / 2)), gifts(game.players, 2)),
  },
  thief: {
    icon: '🫳', title: ['There Is a Thief', 'Il y a un voleur'], text: ['**3 gifts gone from every bag.** The loot is somewhere on the road: whoever drives over it takes it all.', '**3 cadeaux en moins pour tout le monde.** Le butin est quelque part sur la route : qui passe dessus rafle tout.'], tone: 'scary',
    run() {
      const loot = game.players.reduce((a, p) => a + Math.min(3, p.gifts), 0)
      gifts(game.players, -3)
      const free = game.piles.flatMap((v, i) => (v > 0 ? [i] : []))
      game.piles[free.length ? C.rand(free) : C.randInt(1, LOOP - 1)] += loot
    },
  },
  dilemma,
  raffle,
  cannon: {
    icon: '🎉', title: ['Confetti Cannon', 'Canon à confettis'], text: ['The player in **last place** lands **right in front of a star**, with 5 gifts.', 'La **dernière personne** du classement atterrit **juste devant une étoile**, avec 5 cadeaux.'],
    run() {
      const last = ranking(game.players).at(-1)!
      vehicle(last).pos = PREV[nextStar(game, vehicle(last).pos)]
      scene.celebrate++
      gifts(last, 5)
    },
  },
  shower,
  cloakroom: {
    icon: '🧥', title: ['Cloakroom Mix-up', 'Erreur de vestiaire'], text: ['**The bags got mixed up:** you get the items of the player after you. Empty bag? One item on the house.', '**Les sacs sont mélangés :** tu récupères les objets de la personne qui joue après toi. Sac vide ? Un objet offert.'],
    run() {
      const bags = game.players.map((p) => p.items)
      game.players.forEach((p, i) => (p.items = bags[(i + 1) % bags.length]))
      for (const p of game.players) if (!p.items.length) give(p, C.rand(LOOT))
    },
  },
  round: {
    icon: '🍻', title: ['On the House', 'Tournée générale'], text: ['**2 sips and 3 gifts for everyone.** The player in first place pours.', '**2 gorgées et 3 cadeaux pour tout le monde.** La personne en tête sert.'],
    run: async () => (drink(game.players, 2), await flush(), gifts(game.players, 3)),
  },
}
const nextEvent = C.deck(Object.keys(EVENTS))

/** Share or steal: thieves only win when they are few. */
async function dilemma() {
  const title = tx('Share or Steal', 'Partager ou voler')
  const max = Math.max(1, Math.floor(game.players.length / 4))
  const [share, thieves] = await sides(
    title,
    tx(`Nobody steals: **5 🎁 each**. Up to ${max} thie${max > 1 ? 'ves' : 'f'}: **10 🎁 for them, nothing for the others**. More than that: **the thieves drink 4**.`, `Personne ne vole : **5 🎁 chacun**. Jusqu'à ${max} voleur${max > 1 ? 's' : ''} : **10 🎁 pour eux, rien pour les autres**. Au-delà : **les voleurs boivent 4**, les autres gagnent 5 🎁.`),
    '🤝', tx('Share', 'Partager'), tx('Steal', 'Voler'),
  )
  if (thieves.length && thieves.length <= max) gifts(thieves, 10)
  else drink(thieves, 4), gifts(share, 5)
  await flush(!thieves.length ? tx('Nobody stole. Beautiful.', 'Personne n\'a volé. C\'est beau.') : thieves.length <= max ? tx('Well stolen', 'Bien volé') : tx('Too many thieves', 'Trop de voleurs'), '🤝')
}

async function raffle() {
  const title = tx('Raffle', 'Tombola')
  const who = C.rand(game.players)
  await roulette(who, title, tx('One ticket wins **10 🎁**. The neighbours drink 2 sips.', 'Un seul ticket gagne **10 🎁**. Ses voisins boivent 2 gorgées.'))
  const ps = game.players
  const i = ps.indexOf(who)
  gifts(who, 10)
  drink([...new Set([ps.at(i - 1)!, ps[(i + 1) % ps.length]])].filter((p) => p !== who), 2)
  await flush(title, '🎟️')
}

/** The table votes for who gets the bottle. */
async function shower() {
  const title = tx('Champagne Shower', 'Douche au champagne')
  const wet = await vote(title, tx('**Who gets the shower?** A shot for the most voted, and 6 🎁 to dry off.', '**Qui passe à la douche ?** La personne la plus citée prend un shot, et 6 🎁 pour se sécher.'), '🍾')
  drink(wet, 'shot')
  gifts(wet, 6)
  await flush(title, '🍾')
}

async function roundEvent() {
  const pairs = activePairs(game.players)
  if (!force.events.length && pairs.length && game.round - lastPairRound >= 2 && Math.random() < 0.35) return pairMoment(...C.rand(pairs))
  let id = force.events.shift() ?? nextEvent()
  // Another mood would cancel the last round's "everything pays double".
  while (id === game.lastEvent || (game.mood === 'fever' && id in MOOD_TITLE)) id = nextEvent()
  return playEvent(id)
}

async function playEvent(id: string) {
  game.lastEvent = id
  const e = EVENTS[id]
  sfx.gong()
  if (typeof e === 'function') return e()
  await announce({ title: tr(e.title), body: tr(e.text), icon: e.icon, tone: e.tone ?? 'party', sub: tx('Special event', 'Événement') })
  sfx.whoosh()
  await e.run()
  await flush(tr(e.title), e.icon)
}

async function endRound() {
  const before = game.mood
  await groupGame(pickGame(), undefined, tx('End of the round', 'Fin du tour'))
  await flush()
  tickRound(game)
  game.round++
  scatterPiles(game)
  if (game.round > game.rounds) return void (game.over = true)
  sfx.bell()
  toast(`${tx('Round', 'Tour')} ${game.round}/${game.rounds}`, '#ffd27a')
  if (game.round === game.rounds) return mood('fever', 1)
  if (force.events.length || Math.random() < 0.6) await roundEvent()
  await flush()
}

/** Three titles before the count, for the glory: stars are only bought. */
async function awards() {
  const best = ([icon, title, score]: [string, string, (p: Player) => number]) => {
    const max = Math.max(...game.players.map(score))
    return max > 0 ? [`${icon} ${title} **${game.players.filter((p) => score(p) === max).map((p) => p.name).join(', ')}**`] : []
  }
  const list = [
    best(['🫳', tx('Stickiest fingers:', 'Les doigts les plus collants :'), (p) => p.stolen]),
    best(['🏆', tx('Most games won:', 'Le plus de jeux gagnés :'), (p) => p.wins]),
    best(['🍻', tx('Biggest thirst:', 'La plus grosse soif :'), (p) => p.sips + p.shots * 3 + p.bottoms * 6]),
  ].flat()
  if (list.length) await announce({ title: tx('Before the Results', 'Avant les résultats'), body: list.join('\n'), icon: '🎉', tone: 'party' })
}

/** Events run by a function have no card to read a name from. */
const EVENT_NAME: Record<string, { icon: string; title: Tx }> = {
  shower: { icon: '🍾', title: ['Champagne Shower', 'Douche au champagne'] }, golden: { icon: '🏆', title: ['Golden Game', 'Jeu en or'] }, never: { icon: '🙊', title: ['Confession Time', 'L\'heure des aveux'] },
  dilemma: { icon: '🤝', title: ['Share or Steal', 'Partager ou voler'] }, raffle: { icon: '🎟️', title: ['Raffle', 'Tombola'] },
}
catalog.list = () => ({
  games: gameIds().map((id) => ({ id, g: gameById(id)! })).filter(({ g }) => game.players.length >= (g.min ?? 2)).map(({ id, g }) => ({ id, icon: tr(g.icon), name: tr(g.title) })),
  events: Object.entries(EVENTS).map(([id, e]) => {
    const { icon, title } = typeof e === 'function' ? (EVENT_NAME[id] ?? { icon: MOOD_ICON[id as Mood] ?? '🎉', title: MOOD_TITLE[id as Mood] ?? id }) : e
    return { id, icon: tr(icon), name: tr(title) }
  }),
})

/** What the admin queued from their phone, played between two turns. */
async function launched() {
  for (let q; (q = admin.queue.shift()); ) {
    if (q.kind === 'event' && EVENTS[q.id]) await playEvent(q.id)
    else {
      const g = q.kind === 'game' && gameById(q.id)
      if (g) await groupGame(g, undefined, tx('Bonus game', 'Jeu bonus'))
    }
    await flush()
  }
}

async function finale() {
  scene.focus = null
  sfx.bell()
  await awards()
  const r = ranking(game.players)
  // With crews, the whole last crew goes in the sack.
  const lastTeam = teamRanking(game).at(-1)!
  const losers = crews() ? crew(game, lastTeam) : [r[r.length - 1]]
  const names = losers.map((p) => p.name).join(', ')
  const stars = losers.reduce((a, p) => a + p.stars, 0)
  const purse = losers.reduce((a, p) => a + p.gifts, 0)
  await announce({
    title: tx(`Last place: ${names}`, `Dernière place : ${names}`),
    body: tx(`With **${stars} ⭐ and ${G(purse)}**, ${names} go${losers.length > 1 ? '' : 'es'} in Kramptus' sack. **BOTTOMS UP.**`, `Avec **${stars} ⭐ et ${G(purse)}**, ${names} ${losers.length > 1 ? 'finissent' : 'finit'} dans le sac de Kramptus. **CUL SEC.**`),
    icon: '🪨', tone: 'bad', who: losers[0],
  })
  drink(losers, 'bottoms')
  await flush()
  scene.celebrate++
  sfx.good()
  ui.panel = { kind: 'final', ranking: r }
  clearSave()
  await sleep(1500)
  await nextButton()
  await nextButton()
  location.reload()
}

export async function runGame() {
  if (game.round === 1 && game.turn === 0 && !game.piles.some((v) => v !== 0)) {
    placeStars(game)
    scatterPiles(game)
    await announce({
      title: tx('Kramptus Stole the Sleigh', 'Kramptus a volé le traîneau'),
      body: tx(
        `Grab the 🎁 on the road. **${STAR_PRICE} 🎁 = 1 ⭐.** Most ⭐ at the end wins, last place goes **bottoms up**.\nWhen it's your turn, your phone buzzes.${crews() ? `\n**Crews:** ${game.teams.map((t) => t.name).join(' · ')}. A crew shares its sleigh and its score, and pays for stars together.` : ''}`,
        `Ramasse les 🎁 sur la route. **${STAR_PRICE} 🎁 = 1 ⭐.** À la fin, le plus de ⭐ gagne et la dernière place boit **cul sec**.\nQuand c'est à toi, ton téléphone vibre.${crews() ? `\n**Équipes :** ${game.teams.map((t) => t.name).join(' · ')}. Une équipe partage son traîneau, son score et le prix des étoiles.` : ''}`,
      ),
      icon: '🛷', tone: 'party',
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
    if (!game.over) await launched()
  }
  await finale()
}
