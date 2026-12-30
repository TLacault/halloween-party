// The game, written as one long async script: show a panel, ask the right phone, apply the answer.
// Each crew (1 to 4 players) rides its own vehicle. The driver picks a randomizer on their phone, the
// vehicle moves, the driver collects what lies on the road and gets the tile's effect. Every round ends
// with a group game (games.ts). Panels, drinks and gifts go through stage.ts.
import {
  BOARD, LAP_BONUS, LOOP, MAX_ITEMS, NEXT, PREV, QUEST_AT, RNGS, STAR_PRICE, SUITS, TILE_INFO, WHEEL, ZONES, cardLabel, cardOutcome, coinOutcome, d20Outcome, doubleOutcome,
  moveStar as moveStarRule, nextStar, offer, placeStars, questTiles, ranking, scatterPiles, stealStar, tickRound, crew, teamRanking,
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
import { G, announce, choose, coin, confirm, d20, drink, face, flush, gifts, give, menu, nat, pick, pickFrom, play, queue, scare, segText, showRng, sleep, star, steal, throwDice, tileName, timer } from './stage'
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
  let lapped = false
  const passed = new Set<Team>()
  for (let i = 0; i < Math.abs(steps); i++) {
    const roads = NEXT[v.pos]
    const quest = QUEST_AT[v.pos]
    v.pos = steps < 0 ? PREV[v.pos] : roads.length > 1 ? await chooseRoad(driver, roads) : roads[0]
    if (steps > 0 && v.pos === 0) lapped = true
    sfx.hop(i)
    await sleep(380)
    if (steps < 0) continue
    if (quest && !QUEST_AT[v.pos]) await questExit(driver, quest)
    // Jumping onto someone to pass them: their crew drinks 3, shown right away.
    for (const t of game.teams.filter((t) => t !== v && t.pos === v.pos && !passed.has(t))) {
      passed.add(t)
      sfx.whoosh()
      drink(crew(game, t), 3, '💨')
      await flush(`${v.name} ${tx('overtakes', 'double')} ${t.name}`, I.ride)
    }
    const pile = game.mood === 'evil' ? -Math.abs(game.piles[v.pos]) : game.piles[v.pos]
    if (pile > 0) {
      game.piles[v.pos] = 0
      gifts(driver, pile) // the scoreboard counts up on the spot; one card sums it up at the end of the move
      sfx.good()
    } else if (pile < 0) {
      game.piles[v.pos] = 0
      gifts(driver, Math.min(-2, pile))
      drink(driver, 2, '🪨')
      await flush(tx('Coal!', 'Du charbon !'), '🪨')
    }
    if (game.stars.includes(v.pos)) await starStop(driver)
  }
  await flush()
  if (lapped) gifts(driver, LAP_BONUS), await flush(tx('North Pole lap', 'Tour du Pôle Nord'), '🏠')
  if (steps > 0) await bump(driver, v)
  await sleep(250)
}

/** A fork: the driver picks the main road or the side quest on their phone. */
async function chooseRoad(p: Player, roads: number[]) {
  const q = QUEST_AT[roads[1]]!
  const title = tx('Which way?', 'Par où ?')
  const options = [
    { icon: '🛣️', label: tx('Main road', 'Route principale'), sub: tx('The long way round, no surprises.', 'Le grand tour, sans surprise.') },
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
    mine: [`A star for 15 🎁 instead of ${STAR_PRICE}`, `Une étoile à 15 🎁 au lieu de ${STAR_PRICE}`], theirs: ['The others each pay 3 🎁', 'Les autres paient 3 🎁 chacun'],
    gain: (p) => (p.gifts >= 15 ? (gifts(p, -15), star(p)) : gifts(p, 5)), malus: (who) => gifts(who, -3),
  },
  backstage: {
    mine: ['A random item', 'Un objet au hasard'], theirs: ['The others go back 4 tiles', 'Les autres reculent de 4 cases'],
    gain: (p) => give(p, C.rand(LOOT)), malus: (who) => pushBack(who, 4),
  },
  secret: {
    mine: ['Flip a coin: a star or 6 🎁', 'Pile ou face : une étoile ou 6 🎁'], theirs: ['The others drink 3', 'Les autres boivent 3'],
    gain: async (p) => ((await coin(tr(TILE_INFO.jackpot.name))) ? star(p) : gifts(p, 6)), malus: (who) => drink(who, 3),
  },
  alley: {
    mine: ['Double or nothing: heads = a star, tails = half your 🎁', 'Quitte ou double : face = une étoile, pile = la moitié de tes 🎁'], theirs: ['The others take a shot', 'Les autres prennent un shot'],
    gain: async (p) => ((await coin(tx('Double or nothing', 'Quitte ou double'))) ? star(p) : gifts(p, -Math.ceil(p.gifts / 2))), malus: (who) => drink(who, 'shot'),
  },
  express: {
    mine: ['+6 🎁', '+6 🎁'], theirs: ['The others drink 2', 'Les autres boivent 2'],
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
  const exit = `${tx('**At the exit:**', '**À la sortie :**')} ${tr(EXITS[q.id].mine)}`
  const o = { title: tr(q.name), icon: q.icon, tone: 'party' as const, sub: tx('Side quest', 'Quête annexe'), who: p }
  if (q.id === 'vip') {
    const tip = await choose({ ...o, body: `${ahead}\n${exit}\n${tx('The bouncer holds out a hand.', 'Le videur tend la main.')}`, a: tx('Tip 3 🎁', '3 🎁 de pourboire'), b: tx('Drink 2', 'Boire 2') })
    if (tip === 'A' && p.gifts >= 3) gifts(p, -3)
    else drink(p, 2)
    return flush(tx('The toll', 'Le péage'), q.icon)
  }
  const toll = q.id === 'alley' ? `\n${tx('To get in: **everyone on board drinks 2.**', 'Pour entrer : **tout le monde à bord boit 2.**')}` : ''
  await announce({ ...o, body: `${ahead}\n${exit}${toll}` })
  if (!toll) return
  drink(crew(game, vehicle(p)), 2)
  await flush(tx('The toll', 'Le péage'), q.icon)
}

/** At the far end: a prize for you, or something nasty for everyone else. A crew of two or more gets both. */
async function questExit(p: Player, q: Quest) {
  const e = EXITS[q.id]
  const rest = others(p)
  const both = vehicle(p).members.length > 1
  const o = { title: tr(q.name), icon: q.icon, tone: 'good' as const, sub: tx('You made it out', 'Sortie de quête'), who: p }
  let mine = true
  if (both || !rest.length) await announce({ ...o, body: `**${tr(e.mine)}**${rest.length ? `\n${tr(e.theirs)}` : ''}` })
  else mine = (await choose({ ...o, body: tx('Something for you, or something for them?', 'Un cadeau pour toi, ou une vacherie pour les autres ?'), a: tr(e.mine), b: tr(e.theirs) })) === 'A'
  if (mine) await e.gain(p)
  if (!mine || both) e.malus(rest)
  await flush(tr(q.name), q.icon)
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
    icon: '🌟', tone: 'party', who: p,
  })
  drink(game.players.filter((x) => !mates.includes(x)), 2)
  await moveStar(vehicle(p).pos)
}

/** The star on `from` (the one just bought, or any) turns up somewhere else. */
async function moveStar(from = C.rand(game.stars)) {
  await flush()
  moveStarRule(game, from)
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

/** Rolls the chosen randomizer and applies its side effects. Returns how far the sleigh goes. */
async function roll(p: Player, rng: Rng, twice = false): Promise<number> {
  let seg: Segment & { others?: Drink }
  let label: string | undefined
  if (rng === 'die') {
    // You pick how far you go; the die picks what it costs: 2–6 sips, a 1 is a shot.
    const max = twice ? 12 : 6
    const steps = 1 + (await menu(tx('How far?', 'Combien de cases ?'), tx('Then the die decides your sips. **A 1 is a shot.**', 'Puis le dé décide tes gorgées. **Un 1, c\'est un shot.**'), '🎯', Array.from({ length: max }, (_, k) => ({ label: String(k + 1) })), p, true))
    const [d] = await throwDice(1)
    seg = { steps, drink: d === 1 ? 'shot' : d }
    label = `🎲 ${d} · ${d === 1 ? tx('shot!', 'shot !') : tx(`${d} sips`, `${d} gorgées`)}`
  } else if (rng === 'double') {
    const [a, b] = await throwDice(2)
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
  await flush(label)
  return seg.steps
}

// ─── Moods ────────────────────────────────────────────────────────────────
const MOOD_TITLE: Record<Mood, [string, string]> = {
  mulled: ['MULLED WINE FEVER', 'FIÈVRE DU VIN CHAUD'], blizzard: ['BLIZZARD', 'BLIZZARD'], aurora: ['NORTHERN LIGHTS', 'AURORE BORÉALE'],
  fever: ['LAST ROUND', 'DERNIER TOUR'], evil: ['CURSED PRESENTS!', 'CADEAUX MAUDITS !'], blackout: ['BLACKOUT', 'PANNE DE COURANT'],
  rush: ['RUSH HOUR', 'HEURE DE POINTE'], night: ['Night', 'Nuit'],
}

const MOOD_ICON: Record<Mood, string> = { mulled: '🍷', blizzard: '🌨️', aurora: '🌌', fever: '🔥', evil: '😈', blackout: '🔦', rush: '⚡', night: '🌙' }

async function mood(m: Mood, rounds: number) {
  game.mood = m
  game.moodRounds = rounds
  const icon = MOOD_ICON[m]
  if (m === 'blizzard') {
    await sleep(1600)
    scare()
    await sleep(500)
  }
  const intro = tr(C.EVENT_INTRO[m])
  await announce({ title: tr(MOOD_TITLE[m]), body: intro, icon, tone: m === 'aurora' ? 'party' : 'scary' })
  if (m === 'aurora') gifts(game.players, 3), drink(game.players, 2)
  if (m === 'blizzard') await groupGame(GAMES.snowball, undefined, tr(MOOD_TITLE.blizzard))
}

function ctx(me: Player): Ctx {
  return {
    me, game, others: others(me),
    announce: (o) => announce({ ...o, who: me }),
    choose: (o) => choose({ ...o, who: me }),
    confirm: (t, b, i, y, n) => confirm(t, b, i, y, n, me),
    pick: (t, b, i, ex) => pick(t, b, i, ex, me),
    drink, gifts, steal, give,
    effect: (p, e) => p.effects.push(e),
    handOut: (n) => ((me.given += n), queue(me, '🍺', tx(`hands out ${n} sips`, `distribue ${n} gorgées`), 'item')),
    move: (n) => move(n, me), teleport: (pos) => teleport(pos, vehicle(me)), moveStar, coin, d20, timer, mood, scare,
  }
}

async function playCard(card: Card, me: Player, kind: string, flavor?: string) {
  const body = tr(card.text).replace('{rule}', C.ruleIdea())
  const title = tr(card.title)
  const c = ctx(me)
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
    star(winner)
    drink(loser, 3)
    return
  }
  const done = await confirm(title, body, ch.icon, tx('Done', 'Fait'), tx('We refuse 🐔', 'On refuse 🐔'))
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
    await roulette(rival, tx('Snowball Duel', 'Duel de boules de neige'), tx(`The spirits pick ${p.name}'s rival…`, `Les esprits choisissent l'adversaire de ${p.name}…`), [p.id])
  } else rival = await pick(tx('Snowball Duel', 'Duel de boules de neige'), tx('Who gets the snowball?', 'Qui se prend la boule de neige ?'), '❄️', [p.id], p)
  const high = (await choose({
    title: tx('The stakes', 'La mise'),
    body: tx(`**${p.name}** vs **${rival.name}** (${G(rival.gifts)}). The loser pays the winner, **who also gets a ⭐**.`, `**${p.name}** contre **${rival.name}** (${G(rival.gifts)}). Qui perd paie, **qui gagne prend aussi une ⭐**.`),
    icon: '💰', a: tx('3 🎁 + 3 sips', '3 🎁 + 3 gorgées'), b: tx('8 🎁 + a shot', '8 🎁 + un shot'), tone: 'scary',
  })) === 'B'
  const kind = C.rand(['axe', 'snowball', 'mash', 'physical', 'physical'] as const)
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
  const stake = high ? 8 : 3
  await announce({
    title: tx(`${winner.name} wins`, `${winner.name} gagne`),
    body: tx(`**${winner.name}** gets **1 ⭐** and takes ${G(stake)} from ${loser.name}.\n**${loser.name}** drinks ${high ? 'a shot' : '3'}.`, `**${winner.name}** gagne **1 ⭐** et prend ${G(stake)} à ${loser.name}.\n**${loser.name}** boit ${high ? 'un shot' : '3'}.`),
    icon: '🏆', tone: 'good',
  })
  star(winner)
  steal(loser, winner, stake)
  drink(loser, high ? 'shot' : 3)
}

async function giftTile(p: Player) {
  if (Math.random() < 0.75) {
    let n = C.randInt(3, 6)
    const double = p.effects.find((e) => e.kind === 'double')
    if (double) (n *= 2), (double.rounds = Math.min(double.rounds, 1))
    await announce({
      title: tx('A gift!', 'Un cadeau !'),
      body: tx(`**+${n} gifts.**${double ? ' Doubled by your magnet 🧲.' : ''}`, `**+${n} cadeaux.**${double ? ' Doublé par ton aimant 🧲.' : ''}`),
      icon: '🎁', tone: 'good', sub: tileName('gift'),
    })
    gifts(p, n)
    return
  }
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

async function naughty(p: Player) {
  scene.shake++
  sfx.thunder()
  await announce({
    title: tx('The Naughty List', 'La liste des vilains'),
    body: tx(
      'Kramptus found your name. **Saving throw** on the d20.\n**11+**: you talk your way out (+3 🎁). **10 or less**: lose 3 🎁 and take **a shot**.\n**20**: steal 5 🎁 from the leader. **1**: Kramptus takes one of your stars.',
      'Kramptus a trouvé ton nom. **Jet de sauvegarde** au d20.\n**11+** : tu t\'en sors (+3 🎁). **10 ou moins** : tu perds 3 🎁 et tu prends **un shot**.\n**20** : vole 5 🎁 au premier. **1** : Kramptus te prend une étoile.',
    ),
    icon: '📜', tone: 'scary', sub: tileName('naughty'),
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

/** Two items, two tickets for dice you weren't offered this turn, or the door. */
async function shop(p: Player) {
  const some = (l: Item[]) => C.shuffle([...l]).slice(0, 2)
  const stock = [...some([...LOOT, 'velvet']), ...some(RNGS.filter((r) => !offered.includes(r)))]
  const full = p.items.length >= MAX_ITEMS
  const opts = stock.map((k) => {
    const it = C.ITEMS[k]
    return { icon: it.icon, label: `${tr(it.name)} · ${G(it.price)}`, sub: tr(it.text), off: it.price > p.gifts || (full && k !== 'stocking') }
  })
  opts.push({ icon: '👋', label: tx('Leave', 'Partir'), sub: tx('Keep your gifts for the star.', 'Garde tes cadeaux pour l\'étoile.'), off: false })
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
    { icon: '⭐', text: ['The machine spits out **a star!**', 'La machine crache **une étoile !**'], run: () => star(p) },
    { icon: '⭐', text: ['The machine spits out **a star!**', 'La machine crache **une étoile !**'], run: () => star(p) },
    { icon: '🎁', text: ['**+8 gifts and an item.**', '**+8 cadeaux et un objet.**'], run: () => (gifts(p, 8), give(p, C.rand(LOOT))) },
    { icon: '🫳', text: ['**Velvet gloves:** use them to steal a star.', '**Des gants de velours :** de quoi voler une étoile.'], run: () => give(p, 'velvet') },
    { icon: '💰', text: ['**+6 gifts for you, +2 for everyone else.** The table is lucky tonight.', '**+6 cadeaux pour toi, +2 pour tous les autres.** La table a de la chance ce soir.'], run: () => (gifts(p, 6), gifts(rest, 2)) },
  ])
  scene.celebrate++
  await announce({ title: tileName('jackpot'), body: tr(win.text), icon: win.icon, tone: 'party', sub: tileName('jackpot'), who: p })
  win.run()
}

/** A bad surprise. Backstage it goes off on everybody else. */
async function trap(p: Player) {
  const away = QUEST_AT[vehicle(p).pos]?.id === 'backstage' ? others(p) : []
  const who = away.length ? away : [p]
  const t = C.rand<{ text: Tx; run(): unknown }>([
    { text: ['A hole in the pocket. **−4 gifts.**', 'Une poche trouée. **−4 cadeaux.**'], run: () => gifts(who, -4) },
    { text: ['The floor gives way. **Back 4 tiles.**', 'Le sol se dérobe. **4 cases en arrière.**'], run: () => pushBack(who, 4) },
    { text: ['Bottom of the bottle. **A shot.**', 'Le fond de la bouteille. **Un shot.**'], run: () => drink(who, 'shot') },
    { text: ['Pickpocket! **You lose an item.** Empty bag: drink 3.', 'Pickpocket ! **Tu perds un objet.** Sac vide : bois 3.'], run: () => who.forEach((x) => (x.items.length ? queue(x, C.ITEMS[x.items.pop()!].icon, tx('gone', 'envolé'), 'loss') : drink(x, 3))) },
  ])
  scare()
  await announce({ title: away.length ? tx('Trap sprung on the others!', 'Piège pour les autres !') : tileName('trap'), body: tr(t.text), icon: '💣', tone: 'scary', sub: tileName('trap'), who: p })
  t.run()
  await flush()
}

async function resolveTile(p: Player, depth = 0) {
  const at = vehicle(p).pos
  const kind = (force.tile as TileKind) || (game.mood === 'blackout' ? C.rand(['trap', 'jackpot'] as const) : BOARD[at])
  switch (kind) {
    case 'start':
      await announce({ title: tileName('start'), body: tx('Hot chocolate by the fire. **+2 gifts.**', 'Un chocolat chaud au coin du feu. **+2 cadeaux.**'), icon: '🏠', tone: 'good' })
      return gifts(p, 2)
    case 'gift':
      return giftTile(p)
    case 'punch':
      return playCard(nextPunch(), p, tileName('punch'))
    case 'krampus':
      return playCard(nextKrampus(), p, tileName('krampus'))
    case 'duel':
      return duel(p)
    case 'chimney':
      await flush(crews() ? tx('Down the chimney! The sleigh pops out somewhere else', 'Par la cheminée ! Le traîneau ressort ailleurs') : tx(`Down the chimney! ${p.name} pops out somewhere else`, `Par la cheminée ! ${p.name} ressort ailleurs`), '🧱')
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
/** Who `p` could take a star from. */
const starred = (p: Player) => others(p).filter((x) => x.stars > 0)
/** This turn's two randomizers. */
let offered: Rng[] = []

/** Uses the item at `i` in the bag. Returns a fixed roll when the item replaces it. */
async function useItem(p: Player, i: number): Promise<{ steps?: number; twice?: boolean }> {
  const [item] = p.items.splice(i, 1)
  sfx.gong()
  if (item === 'glove') steal(await pick(tr(C.ITEMS.glove.name), tx('Who do you rob? 5 gifts', 'Tu dépouilles qui ? 5 cadeaux'), '🧤', [p.id], p), p, 5)
  if (item === 'cracker') drink(await pick(tr(C.ITEMS.cracker.name), tx('Who takes the shot?', 'Qui prend le shot ?'), '🧨', [p.id], p), 'shot', '🧨'), sfx.boom()
  if (RNGS.includes(item as Rng)) return { steps: await roll(p, item as Rng) }
  if (item === 'velvet') {
    const v = await pickFrom(tr(C.ITEMS.velvet.name), tx('Whose star?', 'L\'étoile de qui ?'), '🫳', starred(p).map((x) => x.id), p)
    sfx.whoosh()
    stealStar(v, p) ? queue(p, '⭐', tx(`steals a star from ${v.name}`, `vole une étoile à ${v.name}`), 'gain') : queue(v, '🧦', tx('theft blocked', 'vol bloqué'), 'block')
  }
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
  const two = (offered = offer())
  while (steps === undefined) {
    await flush()
    ui.panel = { kind: 'banner', player: p, index: -1 }
    const rolls = tx('Roll', 'Lancer')
    const bag = tx('Use an item first', 'Utiliser un objet avant')
    const options: Opt[] = [
      ...two.map((r) => ({ icon: C.RNG_INFO[r].icon, label: tr(C.RNG_INFO[r].name), sub: tr(C.RNG_INFO[r].text), group: rolls })),
      ...p.items.map((k) => ({ icon: C.ITEMS[k].icon, label: tr(C.ITEMS[k].name), sub: tr(C.ITEMS[k].text), group: bag, off: k === 'velvet' && !starred(p).length })),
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
  if (steps === 0) {
    await announce({ title: tx('The reindeer refuse', 'Les rennes refusent'), body: crews() ? tx('**0.** The sleigh doesn\'t move.', '**0.** Le traîneau ne bouge pas.') : tx(`**0.** ${p.name} doesn't move.`, `**0.** ${p.name} ne bouge pas.`), icon: '🦌', tone: 'bad', who: p })
    return
  }
  await flush(crews() ? tx(`The sleigh moves ${steps}`, `Le traîneau avance de ${steps}`) : tx(`${p.name} moves ${steps}`, `${p.name} avance de ${steps}`), crews() ? '🛷' : '👣')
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
  golden: () => groupGame(pickGame(), undefined, tx('Golden round', 'Manche en or'), 2),
  frozen: () => groupGame(GAMES.freeze, undefined, tx('Frozen dance', 'Danse gelée')),
  never: () => groupGame(GAMES.never, undefined, tx('Confession time', 'L\'heure des aveux')),
  avalanche: {
    icon: '🏔️', title: ['Avalanche', 'Avalanche'], text: ['**Everyone is thrown somewhere else** on the board.', '**Tout le monde est projeté ailleurs** sur le plateau.'], tone: 'scary',
    run: () => (scene.shake++, game.teams.forEach((t) => (t.pos = C.randInt(1, LOOP - 1)))),
  },
  tax: {
    icon: '😈', title: ['Kramptus\' Tax', 'L\'impôt de Kramptus'], text: ['Whoever is **in first place** gives 5 gifts to the **last** and takes a shot.', 'La personne **en tête** donne 5 cadeaux à la **dernière** et prend un shot.'], tone: 'scary',
    run: () => ((r) => (steal(r[0], r.at(-1)!, 5), drink(r[0], 'shot')))(ranking(game.players)),
  },
  santa: {
    icon: '🎅', title: ['Secret Santa', 'Père Noël secret'], text: ['**Everyone gives 3 gifts** to the next player.', '**Chacun donne 3 cadeaux** au joueur suivant.'],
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
  conga: {
    icon: '💃', title: ['Conga Line', 'La chenille'], text: ['**Everyone on the same tile**, 3 steps before a star. Drink 2 for the road.', '**Tout le monde sur la même case**, à 3 pas d\'une étoile. 2 gorgées pour la route.'],
    run() {
      const at = [1, 2, 3].reduce((i) => PREV[i], C.rand(game.stars))
      game.teams.forEach((t) => (t.pos = at))
      drink(game.players, 2)
    },
  },
  swap: {
    icon: '🔁', title: ['Swap Places', 'Chaises musicales'], text: ['**Everyone takes the place** of the next one on the board.', '**Chacun prend la place** du suivant sur le plateau.'],
    run() {
      const at = game.teams.map((t) => t.pos)
      game.teams.forEach((t, i) => (t.pos = at[(i + 1) % at.length]))
    },
  },
  rain: {
    icon: '🎁', title: ['Gift Rain', 'Pluie de cadeaux'], text: ['**Gifts all over the road**, and 2 each to start with.', '**Des cadeaux partout sur la route**, et 2 chacun pour commencer.'], tone: 'good',
    run: () => (scatterPiles(game, Math.round(BOARD.length / 2)), gifts(game.players, 2)),
  },
  thief: {
    icon: '🫳', title: ['Thief in the Club', 'Un voleur dans la boîte'], text: ['**3 gifts gone from every bag.** The loot is hidden on one tile of the road: first there takes it all.', '**3 cadeaux en moins dans chaque sac.** Le butin est caché sur une case de la route : premier arrivé, premier servi.'], tone: 'scary',
    run() {
      const loot = game.players.reduce((a, p) => a + Math.min(3, p.gifts), 0)
      gifts(game.players, -3)
      const free = game.piles.flatMap((v, i) => (v > 0 ? [i] : []))
      game.piles[free.length ? C.rand(free) : C.randInt(1, LOOP - 1)] += loot
    },
  },
  karaoke,
  cannon: {
    icon: '🎉', title: ['Confetti Cannon', 'Canon à confettis'], text: ['Whoever is **last** gets fired **right in front of a star**, with 5 gifts.', 'La personne **dernière** est propulsée **juste devant une étoile**, avec 5 cadeaux.'],
    run() {
      const last = ranking(game.players).at(-1)!
      vehicle(last).pos = PREV[nextStar(game, vehicle(last).pos)]
      scene.celebrate++
      gifts(last, 5)
    },
  },
  shower,
  cloakroom: {
    icon: '🧥', title: ['Cloakroom Mix-up', 'Erreur de vestiaire'], text: ['**The bags go round:** you get the next player\'s items. Empty bag: a free one.', '**Les sacs tournent :** tu récupères les objets du joueur suivant. Sac vide : un objet offert.'],
    run() {
      const bags = game.players.map((p) => p.items)
      game.players.forEach((p, i) => (p.items = bags[(i + 1) % bags.length]))
      for (const p of game.players) if (!p.items.length) give(p, C.rand(LOOT))
    },
  },
  round: {
    icon: '🍻', title: ['On the House', 'Tournée générale'], text: ['**Everyone drinks 2 and gets 3 gifts.** The leader pours.', '**Tout le monde boit 2 et reçoit 3 cadeaux.** La personne en tête sert.'],
    run: () => (drink(game.players, 2), gifts(game.players, 3)),
  },
}
const nextEvent = C.deck(Object.keys(EVENTS))

/** One singer, twenty seconds, and the room decides. */
async function karaoke() {
  const singer = C.rand(game.players)
  const title = tx('Karaoke', 'Karaoké')
  await roulette(singer, title, tx('The microphone goes round…', 'Le micro tourne…'))
  await announce({ title, body: tx(`**${singer.name}**, a chorus, any chorus. 20 seconds. The room votes.`, `**${singer.name}**, un refrain, n'importe lequel. 20 secondes. La salle vote.`), icon: '🎤', tone: 'party', who: singer })
  await timer(title, singer.name, '🎤', 20)
  const picks = await poll({ title, body: `**${singer.name}**`, icon: '🎤', options: [{ icon: '👏', label: tx('Encore!', 'Une autre !') }, { icon: '🍅', label: tx('Boo!', 'Remboursez !') }] }, game.players.filter((p) => p !== singer), [singer.id])
  const votes = Object.values(picks)
  const good = votes.filter((v) => v === 0).length * 2 >= votes.length
  await reveal([good ? 0 : 1])
  ui.panel = null
  good ? star(singer) : drink(singer, 3)
  await flush(title, '🎤')
}

/** The table votes for who gets the bottle. */
async function shower() {
  const ps = game.players
  const title = tx('Champagne Shower', 'Douche au champagne')
  const picks = await poll({ title, body: tx('**Who gets the shower?** A shot for the most voted, and 6 🎁 to dry off.', '**Qui passe à la douche ?** Un shot pour qui a le plus de voix, et 6 🎁 pour se sécher.'), icon: '🍾', options: ps.map((p) => ({ label: p.name, pid: p.id })), ms: 12000 }, ps)
  const votes = ps.map((_, i) => ps.filter((p) => picks[p.id] === i).length)
  const wet = C.rand(ps.filter((_, i) => votes[i] === Math.max(...votes)))
  await reveal([ps.indexOf(wet)])
  ui.panel = null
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
    await announce({ title: a.title, body: `**${winners.map((w) => w.name).join(', ')}** ${a.text}. **+1 ⭐**`, icon: a.icon, tone: 'good' })
    for (const w of winners) w.stars++
    scene.celebrate++
  }
}

/** Events run by a function have no card to read a name from. */
const EVENT_NAME: Record<string, { icon: string; title: Tx }> = { shower: { icon: '🍾', title: ['Champagne Shower', 'Douche de champagne'] }, naughty: { icon: '😈', title: ['Cursed Presents', 'Cadeaux maudits'] } }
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
    icon: '🪨', tone: 'bad', who: losers[0],
  })
  drink(losers, 'bottoms')
  await flush()
  scene.celebrate++
  sfx.good()
  const champ = crews() ? teamRanking(game)[0].name : r[0].name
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
        `Grab the 🎁 on the road. **${STAR_PRICE} 🎁 = 1 ⭐.** Most ⭐ at the end wins, last one goes **bottoms up**.\nOn your turn, your phone buzzes: pick how to roll.${crews() ? `\n**Crews:** ${game.teams.map((t) => t.name).join(' · ')}. A crew shares its sleigh and its score, and pays for stars together.` : ''}`,
        `Ramasse les 🎁 sur la route. **${STAR_PRICE} 🎁 = 1 ⭐.** Le plus de ⭐ à la fin gagne, le dernier boit **cul sec**.\nÀ ton tour, ton téléphone vibre : choisis comment lancer.${crews() ? `\n**Équipages :** ${game.teams.map((t) => t.name).join(' · ')}. Un équipage partage son traîneau et son score, et paie les étoiles ensemble.` : ''}`,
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
