// The game, written as one long async script: show a panel, wait for a button, apply the result.
import { BOARD, LAP_BONUS, TILE_INFO, drinkLabel, ranking, resolveDrink, tickRound, walk, clockTime, type Drink, type Mood, type Player } from './rules'
import { game, ui, scene, toast, byId, current, save, clearSave, rollDice, type Tone } from './state.svelte'
import { nextButton, nextButtonOr, type Btn } from './input'
import { sfx, setMood as audioMood, setTension } from './audio'
import { say, speakable } from './voice.svelte'
import { playMood } from './spotify.svelte'
import { settings, tr, tx } from './settings.svelte'
import * as C from './content'
import type { Ctx, Card } from './content'
import { activePairs, partnersOf } from './secret.svelte'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const nextBlood = C.deck(C.BLOOD)
const nextHex = C.deck(C.HEX)
const nextTruth = C.deck(C.TRUTHS)
const nextDare = C.deck(C.DARES)
const nextNever = C.deck(C.NEVER)
const nextCategory = C.deck(C.CATEGORIES)
const nextOuija = C.deck(C.OUIJA)
const nextPair = C.deck(C.PAIR_CHALLENGES)
const nextClose = C.deck(C.CLOSE_TRUTHS)
let lastPairRound = -9

const SOUND: Record<Tone, () => void> = { good: sfx.good, bad: sfx.bad, scary: sfx.thunder, party: sfx.gong, neutral: () => {} }
const fr = () => settings.lang === 'fr'
const tileName = (k: keyof typeof TILE_INFO) => tr(TILE_INFO[k].name)

// ─── Primitives ───────────────────────────────────────────────────────────
/**
 * The narrator reads what's on screen: title, the action, and the A/B options. A flavour line
 * ("Drink, Tim. Drink for the dead.") goes in front. Reading cuts off whatever was still playing.
 */
function readAloud(title: string, body: string, flavor?: string | false, options?: [string, string]) {
  if (!settings.readCards) return flavor ? say(flavor) : undefined
  const t = title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title
  let text = speakable(`${t}. ${body}`)
  if (flavor && !body.includes(flavor)) text = `${flavor} ${text}`
  if (options) text += ' ' + speakable(`A : ${options[0]}. B : ${options[1]}.`)
  say(text, { interrupt: true, subtitle: false })
}

/** Ignore presses for a moment so a double-tap doesn't skip what just appeared. */
async function waitButton() {
  await sleep(450)
  return nextButton()
}

async function announce(o: { title: string; body: string; icon: string; tone?: Tone; speak?: string | false; sub?: string }) {
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: o.icon, tone: o.tone ?? 'neutral', sub: o.sub, flip: Math.random() }
  SOUND[o.tone ?? 'neutral']()
  readAloud(o.title, o.body, o.speak)
  await waitButton()
  ui.panel = null
}

async function choose(o: { title: string; body: string; icon: string; a: string; b: string; tone?: Tone; speak?: string | false; sub?: string }): Promise<Btn> {
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: o.icon, tone: o.tone ?? 'neutral', sub: o.sub, a: o.a, b: o.b, flip: Math.random() }
  SOUND[o.tone ?? 'neutral']()
  readAloud(o.title, o.body, o.speak, [o.a, o.b])
  const b = await waitButton()
  ui.panel = null
  return b
}

const confirm = async (title: string, body: string, icon: string, yes = tx('Yes', 'Oui'), no = tx('No', 'Non')) => (await choose({ title, body, icon, a: yes, b: no })) === 'A'

async function pickFrom(title: string, body: string, icon: string, ids: string[]): Promise<Player> {
  const panel = { kind: 'pick' as const, title, body, icon, ids, index: 0 }
  ui.panel = panel
  readAloud(title, body)
  const before = scene.focus
  await sleep(350)
  for (;;) {
    const p = ui.panel as typeof panel
    scene.focus = p.ids[p.index]
    const b = await nextButton()
    if (b === 'A') break
    p.index = (p.index + 1) % p.ids.length
  }
  const chosen = byId((ui.panel as typeof panel).ids[(ui.panel as typeof panel).index])
  ui.panel = null
  scene.focus = before
  return chosen
}
const pick = (title: string, body: string, icon: string, exclude: string[] = []) =>
  pickFrom(title, body, icon, game.players.filter((p) => !exclude.includes(p.id)).map((p) => p.id))

function drink(who: Player | Player[], d: Drink, why?: string) {
  for (const p of [who].flat()) {
    for (const h of resolveDrink(game, p.id, d, why)) {
      const q = byId(h.id)
      const what = h.drink === 0 ? tx('blocked', 'bloqué') : drinkLabel(h.drink, fr())
      const icon = h.drink === 0 ? '🧄' : h.drink === 'shot' ? '🥃' : h.drink === 'bottoms' ? '🍻' : '🍺'
      toast(`${icon} ${what}${h.why ? ` · ${h.why}` : ''}`, q.color, q.id)
    }
  }
}

function souls(who: Player | Player[], n: number) {
  const amount = n > 0 && game.mood === 'witching' ? n * 2 : n
  // The leaderboard animates the change itself (floating +/− on the player's tombstone).
  for (const p of [who].flat()) p.souls = Math.max(0, p.souls + amount)
}

async function move(p: Player, steps: number) {
  scene.focus = p.id
  const { path, lapped } = walk(p.pos, steps)
  for (let i = 0; i < path.length; i++) {
    p.pos = path[i]
    sfx.hop(i)
    await sleep(330)
  }
  if (lapped) say(C.say.lap(p.name)), souls(p, LAP_BONUS)
  await sleep(250)
}

async function teleport(p: Player, pos: number) {
  scene.focus = p.id
  sfx.whoosh()
  p.pos = pos
  await sleep(900)
}

async function swap(a: Player, b: Player) {
  sfx.whoosh()
  ;[a.pos, b.pos] = [b.pos, a.pos]
  await sleep(900)
}

async function timer(title: string, body: string, icon: string, seconds: number) {
  ui.panel = { kind: 'timer', title, body, icon, seconds, start: performance.now() }
  readAloud(title, body)
  setTension(true, 120)
  await sleep(seconds * 1000)
  setTension(game.mood === 'blackout' || game.mood === 'witching')
  sfx.boom()
  ui.panel = null
}

function scare() {
  scene.scare++
  scene.shake++
  sfx.scream()
}

const MOOD_TITLE: Record<Mood, [string, string]> = {
  blood: ['BLOOD MOON', 'LUNE DE SANG'], blackout: ['BLACKOUT', 'COUPURE'], rave: ['GRAVEYARD RAVE', 'RAVE AU CIMETIÈRE'],
  witching: ['THE WITCHING HOUR', 'L\'HEURE DES SORCIÈRES'], night: ['Night', 'Nuit'],
}

async function mood(m: Mood, rounds: number) {
  game.mood = m
  game.moodRounds = rounds
  audioMood(m)
  playMood(m)
  const icon = { blood: '🌕', blackout: '🔦', rave: '🪩', witching: '🕛', night: '🌙' }[m]
  if (m === 'blackout') {
    await sleep(1600)
    scare()
    await sleep(500)
  }
  const intro = tr(C.EVENT_INTRO[m])
  await announce({ title: tr(MOOD_TITLE[m]), body: intro, icon, tone: m === 'rave' ? 'party' : 'scary', speak: intro })
  if (m === 'rave') souls(game.players, 3), drink(game.players, 2)
  if (m === 'blackout') await reactionRound(game.players, true)
}

function ctx(me: Player): Ctx {
  return {
    me, game, others: game.players.filter((p) => p !== me),
    announce, choose, confirm, pick, drink, souls,
    effect: (p, e) => p.effects.push(e),
    handOut: (n) => ((me.given += n), toast(`🎁 ${tx('hand out', 'distribue')} ${n}`, me.color, me.id)),
    move, teleport, swap, timer, mood, scare, say,
  }
}

async function playCard(card: Card, me: Player, kind: string, flavor?: string) {
  const body = tr(card.text).replace('{rule}', C.ruleIdea())
  const title = tr(card.title)
  const c = ctx(me)
  const b = card.choice
    ? await choose({ title, body, icon: card.icon, a: tr(card.choice[0]), b: tr(card.choice[1]), tone: card.tone, sub: kind, speak: flavor })
    : (await announce({ title, body, icon: card.icon, tone: card.tone, sub: kind, speak: flavor }), undefined)
  await card.run(c, b)
}

// ─── Mini-games ───────────────────────────────────────────────────────────
export const pendulumAngle = (start: number, speed: number, t: number) => Math.sin(((t - start) / 1000) * speed) * 1.1

async function pendulum(players: Player[], title = tx('Stop the Blade', 'Arrête la lame')) {
  const results: { name: string; score: number }[] = []
  for (const p of players) {
    scene.focus = p.id
    await announce({
      title,
      body: tx(`**${p.name}**, press any button to stop the blade **dead centre**.`, `**${p.name}**, appuie sur un bouton pour arrêter la lame **pile au centre**.`),
      icon: '🪓', speak: tx(`${p.name}. Stop the blade.`, `${p.name}. Arrête la lame.`),
    })
    const panel = { kind: 'pendulum' as const, title, who: p.name, start: performance.now(), speed: 2.6 + Math.random() * 1.6, results }
    ui.panel = panel
    await sleep(300)
    await nextButton()
    const a = pendulumAngle(panel.start, panel.speed, performance.now())
    const score = Math.max(0, Math.round(100 - Math.abs(a) * 100))
    ;(ui.panel as any).stopped = a
    results.push({ name: p.name, score })
    sfx.tick()
    await sleep(1600)
  }
  ui.panel = null
  return players.map((p, i) => ({ p, score: results[i].score }))
}

async function reaction(players: Player[], title = tx('Quick Draw', 'Dégaine')) {
  const results: { name: string; score: number }[] = []
  for (const p of players) {
    scene.focus = p.id
    await announce({
      title,
      body: tx(`**${p.name}**, take the remote. When the ghost appears, **press as fast as you can.** Too early = penalty.`, `**${p.name}**, prends la télécommande. Quand le fantôme apparaît, **appuie le plus vite possible.** Trop tôt = pénalité.`),
      icon: '👻',
    })
    const panel = { kind: 'reaction' as const, title, who: p.name, phase: 'wait' as 'wait' | 'go' | 'done' | 'early', ms: undefined as number | undefined, results }
    ui.panel = panel
    const early = await nextButtonOr(1500 + Math.random() * 3500)
    let ms = 999
    if (early) {
      ;(ui.panel as any).phase = 'early'
      sfx.bad()
    } else {
      ;(ui.panel as any).phase = 'go'
      sfx.scream()
      const t0 = performance.now()
      const b = await nextButtonOr(1500)
      ms = b ? Math.round(performance.now() - t0) : 999
      ;(ui.panel as any).phase = 'done'
    }
    ;(ui.panel as any).ms = ms
    results.push({ name: p.name, score: ms })
    await sleep(1700)
  }
  ui.panel = null
  return players.map((p, i) => ({ p, score: 1000 - results[i].score }))
}

/** Blackout event: everyone draws, slowest takes a shot. */
async function reactionRound(players: Player[], blackout = false) {
  const res = await reaction(players, blackout ? tx('Who Flinches?', 'Qui sursaute ?') : undefined)
  res.sort((a, b) => b.score - a.score)
  const best = res[0].p
  const worst = res[res.length - 1].p
  await announce({
    title: tx('Results', 'Résultats'),
    body: tx(`**${best.name}** is the fastest: +5 souls.\n**${worst.name}** is the slowest: **a shot**.`, `**${best.name}** est le plus rapide : +5 âmes.\n**${worst.name}** est le plus lent : **un shot**.`),
    icon: '⏱️', tone: 'party', speak: C.say.lose(worst.name),
  })
  souls(best, 5)
  drink(worst, 'shot')
}

async function seance(p: Player) {
  const title = tx('The Séance', 'La Séance')
  await announce({
    title,
    body: tx(`Watch the candles, **${p.name}**. Repeat the order: **A** for the left candle, **B** for the right.`, `Regarde les bougies, **${p.name}**. Répète l'ordre : **A** pour la bougie de gauche, **B** pour celle de droite.`),
    icon: '🕯️', speak: tx('Watch the candles. Repeat after the dead.', 'Regarde les bougies. Répète après les morts.'),
  })
  const seq: ('A' | 'B')[] = Array.from({ length: 2 }, () => (Math.random() < 0.5 ? 'A' : 'B'))
  let reached = 0
  for (;;) {
    seq.push(Math.random() < 0.5 ? 'A' : 'B')
    const panel = { kind: 'seance' as const, title, who: p.name, seq, shown: 0, lit: null as 'A' | 'B' | null, input: 0, phase: 'show' as 'show' | 'input' | 'fail' | 'win' }
    ui.panel = panel
    await sleep(700)
    for (let i = 0; i < seq.length; i++) {
      const pl = ui.panel as typeof panel
      pl.lit = seq[i]
      pl.shown = i + 1
      sfx.note(seq[i] === 'A' ? 0 : 1)
      await sleep(Math.max(300, 620 - seq.length * 30))
      pl.lit = null
      await sleep(180)
    }
    ;(ui.panel as typeof panel).phase = 'input'
    let ok = true
    for (let i = 0; i < seq.length; i++) {
      const b = await nextButton()
      const pl = ui.panel as typeof panel
      pl.lit = b
      pl.input = i + 1
      setTimeout(() => (pl.lit = null), 200)
      if (b !== seq[i]) {
        ok = false
        break
      }
    }
    if (!ok) {
      ;(ui.panel as typeof panel).phase = 'fail'
      sfx.bad()
      await sleep(1200)
      break
    }
    reached = seq.length
    if (seq.length >= 9) break
    sfx.good()
    await sleep(500)
  }
  ui.panel = null
  return reached
}

async function graveGuess(p: Player) {
  const title = tx('Grave Guess', 'Tombe ou pas tombe')
  await announce({
    title,
    body: tx(`Higher or lower, **${p.name}**? Get **5 in a row** to win big. Every miss costs sips.\n**A** = higher · **B** = lower`, `Plus haut ou plus bas, **${p.name}** ? Enchaîne **5 bonnes réponses** pour gagner gros. Chaque erreur coûte des gorgées.\n**A** = plus haut · **B** = plus bas`),
    icon: '🪦',
  })
  let cur = C.randInt(2, 12)
  let streak = 0
  for (; streak < 5; ) {
    const panel = { kind: 'grave' as const, title, who: p.name, current: cur, next: undefined as number | undefined, streak, target: 5, result: undefined as 'right' | 'wrong' | undefined }
    ui.panel = panel
    const b = await waitButton()
    let next = cur
    while (next === cur) next = C.randInt(1, 13)
    const right = b === 'A' ? next > cur : next < cur
    Object.assign(ui.panel as typeof panel, { next, result: right ? 'right' : 'wrong' })
    right ? sfx.good() : sfx.bad()
    await sleep(1300)
    if (!right) break
    streak++
    cur = next
  }
  ui.panel = null
  return streak
}

async function hotSkull(startWith: Player) {
  const category = tr(nextCategory())
  await announce({
    title: tx('Hot Skull', 'Crâne brûlant'),
    body: tx(
      `Category: **${category}**\nSay one, then **press and pass the remote** to the next player. Whoever holds it when it explodes takes **a shot**.`,
      `Catégorie : **${category}**\nDis-en un, puis **appuie et passe la télécommande** au joueur suivant. Celui qui la tient quand ça explose prend **un shot**.`,
    ),
    icon: '💀', tone: 'party', speak: tx(`Hot skull. ${category}.`, `Crâne brûlant. ${category}.`),
  })
  const ps = game.players
  let holder = ps.indexOf(startWith)
  const fuse = 14000 + Math.random() * 16000
  const start = performance.now()
  const panel = { kind: 'hotskull' as const, title: tx('Hot Skull', 'Crâne brûlant'), category, holder: ps[holder].id, start, fuse, boom: false }
  ui.panel = panel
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
    const b = await nextButtonOr(left)
    if (!b) break
    holder = (holder + 1) % ps.length
    ;(ui.panel as typeof panel).holder = ps[holder].id
    scene.focus = ps[holder].id
  }
  clearInterval(tick)
  ;(ui.panel as typeof panel).boom = true
  sfx.boom()
  scene.shake++
  await sleep(1500)
  const loser = ps[holder]
  await announce({ title: 'BOOM', body: tx(`**${loser.name}** was holding the skull. **Shot.**`, `**${loser.name}** tenait le crâne. **Shot.**`), icon: '💥', tone: 'bad', speak: C.say.lose(loser.name) })
  drink(loser, 'shot')
}

async function bats() {
  const title = tx('Count the Bats', 'Compte les chauves-souris')
  await announce({ title, body: tx('Bats are coming. **Count them.** No talking until it ends.', 'Les chauves-souris arrivent. **Comptez-les.** Silence jusqu\'à la fin.'), icon: '🦇', tone: 'party', speak: tx('Count the bats. Silently.', 'Comptez les chauves-souris. En silence.') })
  const count = C.randInt(9, 26)
  const duration = 7000
  ui.panel = { kind: 'bats', title, count, start: performance.now(), duration, reveal: false, seed: Math.random() }
  await sleep(duration + 800)
  await announce({ title: tx('How many?', 'Combien ?'), body: tx('**Everyone shout your number NOW!**', '**Criez tous votre nombre MAINTENANT !**'), icon: '🦇', tone: 'party' })
  ui.panel = { kind: 'bats', title, count, start: 0, duration, reveal: true, seed: 0 }
  sfx.gong()
  await waitButton()
  const best = await pick(tx('Closest guess', 'Le plus proche'), tx('Who was closest? +5 souls', 'Qui était le plus proche ? +5 âmes'), '🎯')
  souls(best, 5)
  const worst = await pick(tx('Furthest guess', 'Le plus loin'), tx('Who was furthest off? 4 sips', 'Qui était le plus loin ? 4 gorgées'), '🤡')
  drink(worst, 4)
}

async function ouija() {
  const q = tr(nextOuija())
  const title = tx('Ouija Vote', 'Vote Ouija')
  await announce({ title, body: tx(`**${q}**\nOn three, everyone points at someone.`, `**${q}**\nÀ trois, tout le monde pointe quelqu'un du doigt.`), icon: '🔮', tone: 'party', speak: q })
  await timer(title, q, '🔮', 3)
  await announce({ title: tx('POINT!', 'POINTEZ !'), body: tx('Count the fingers. **One sip per finger** pointing at you.', 'Comptez les doigts. **Une gorgée par doigt** pointé sur toi.'), icon: '👉', tone: 'party' })
  const p = await pick(tx('Most votes', 'Le plus de votes'), tx(`${q}\nWho got the most fingers? +2 extra sips`, `${q}\nQui a le plus de doigts ? +2 gorgées en plus`), '🔮')
  drink(p, 2)
}

async function neverHave() {
  for (let i = 0; i < 3; i++) {
    const n = tr(nextNever())
    await announce({ title: tx(`Never Have I Ever ${i + 1}/3`, `Je n'ai jamais ${i + 1}/3`), body: tx(`**${n}**\nIf you have: **drink 2 sips.**`, `**${n}**\nSi tu l'as fait : **bois 2 gorgées.**`), icon: '🙊', tone: 'party', speak: i === 0 ? n : false })
  }
}

async function rideTheHearse(p: Player) {
  const title = tx('Ride the Hearse', 'Le corbillard')
  await announce({
    title,
    body: tx(
      'Grab the **deck of cards**. The player on your left deals you 4 cards, one at a time. **Each wrong guess = sips equal to the stage.** Get all 4 right: +10 souls and hand out a shot.',
      'Prends le **jeu de cartes**. Le joueur à ta gauche te donne 4 cartes, une par une. **Chaque erreur = autant de gorgées que le numéro de l\'étape.** Les 4 justes : +10 âmes et tu donnes un shot.',
    ),
    icon: '🚐', tone: 'scary',
  })
  const stages: [string, string, string][] = [
    [tx('Red or black?', 'Rouge ou noire ?'), tx('Red', 'Rouge'), tx('Black', 'Noire')],
    [tx('Higher or lower than the first card?', 'Plus haute ou plus basse que la première ?'), tx('Higher', 'Plus haute'), tx('Lower', 'Plus basse')],
    [tx('Inside or outside the first two?', 'Entre les deux premières ou à l\'extérieur ?'), tx('Inside', 'Entre'), tx('Outside', 'À l\'extérieur')],
    [tx('Say a suit out loud, then flip.', 'Annonce une couleur à voix haute, puis retourne.'), '', ''],
  ]
  let right = 0
  for (let i = 0; i < stages.length; i++) {
    const [q, a, b] = stages[i]
    const st = tx(`Stage ${i + 1}`, `Étape ${i + 1}`)
    if (i < 3) await choose({ title: st, body: tx(`**${q}**\nPick, then the dealer flips.`, `**${q}**\nChoisis, puis le donneur retourne.`), icon: '🃏', a, b })
    else await announce({ title: st, body: `**${q}**`, icon: '🃏' })
    if (await confirm(st, tx('Were you right?', 'C\'était juste ?'), '🃏', tx('Right', 'Juste'), tx('Wrong', 'Faux'))) right++, souls(p, 2)
    else drink(p, i + 1)
  }
  if (right === 4) {
    souls(p, 10)
    await announce({ title: tx('You survived the hearse', 'Tu as survécu au corbillard'), body: tx('+10 souls. **Give someone a shot.**', '+10 âmes. **Donne un shot à quelqu\'un.**'), icon: '🏆', tone: 'good' })
    drink(await pick(tx('Pick a victim', 'Choisis une victime'), tx('Who takes the shot?', 'Qui prend le shot ?'), '🎯', [p.id]), 'shot')
  }
}

async function quarters(p: Player) {
  const title = tx('Coin in the Coffin', 'La pièce dans le cercueil')
  await announce({ title, body: tx('Grab a **coin** and a glass. Bounce the coin off the table into the glass. **3 tries.**', 'Prends une **pièce** et un verre. Fais rebondir la pièce sur la table jusque dans le verre. **3 essais.**'), icon: '🪙', tone: 'party' })
  if (await confirm(title, tx('Did you land it?', 'Tu l\'as mise ?'), '🪙', tx('Landed it', 'Dedans !'), tx('Missed all 3', 'Raté 3 fois'))) {
    souls(p, 6)
    drink(await pick(tx('Pick a victim', 'Choisis une victime'), tx('Who takes the shot?', 'Qui prend le shot ?'), '🎯', [p.id]), 'shot')
  } else drink(p, 3)
}

async function criticalRoll(p: Player) {
  const title = tx('Critical Roll', 'Jet critique')
  await announce({
    title,
    body: tx(
      `Roll a **real d20**, ${p.name}.\n**20**: everyone else takes a shot. **15-19**: +6 souls. **6-14**: nothing happens. **2-5**: 3 sips. **1**: bottoms up.`,
      `Lance un **vrai d20**, ${p.name}.\n**20** : tous les autres prennent un shot. **15-19** : +6 âmes. **6-14** : rien. **2-5** : 3 gorgées. **1** : cul sec.`,
    ),
    icon: '🎲', tone: 'scary',
  })
  const q = tx('What did you roll?', 'T\'as fait combien ?')
  const hi = await choose({ title, body: q, icon: '🎲', a: tx('11 or more', '11 ou plus'), b: tx('10 or less', '10 ou moins') })
  if (hi === 'A') {
    if (await confirm(title, tx('Was it a **natural 20**?', 'C\'était un **20 naturel** ?'), '🎲', 'NAT 20 !', tx('No', 'Non'))) return sfx.good(), drink(game.players.filter((x) => x !== p), 'shot')
    if (await confirm(title, tx('**15 or more**?', '**15 ou plus** ?'), '🎲')) souls(p, 6)
  } else {
    if (await confirm(title, tx('Was it a **natural 1**?', 'C\'était un **1 naturel** ?'), '🎲', 'NAT 1…', tx('No', 'Non'))) return scare(), drink(p, 'bottoms')
    if (await confirm(title, tx('**5 or less**?', '**5 ou moins** ?'), '🎲')) drink(p, 3)
  }
}

// ─── Secret pairs ─────────────────────────────────────────────────────────
/** Looks like a random draw: the highlight spins around the players and slows down onto `target`. */
async function roulette(target: Player, title: string, body: string, exclude: string[] = []) {
  const ids = game.players.filter((p) => !exclude.includes(p.id)).map((p) => p.id)
  const panel = { kind: 'pick' as const, title, body, icon: '🔮', ids, index: 0, auto: true }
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
  await roulette(a, tx('The spirits choose…', 'Les esprits choisissent…'), tx('A first soul…', 'Une première âme…'))
  await roulette(b, tx('The spirits choose…', 'Les esprits choisissent…'), tx(`…and a second one, to go with ${a.name}.`, `…et une deuxième, pour aller avec ${a.name}.`), [a.id])
  const ch = nextPair()
  const title = tr(ch.title)
  const body = tr(ch.text).replaceAll('{a}', a.name).replaceAll('{b}', b.name)
  if (ch.kind === 'duel') {
    await announce({ title, body, icon: ch.icon, tone: 'party', sub: tx('Two souls', 'Deux âmes') })
    const winner = await pickFrom(tx('Who won?', 'Qui a gagné ?'), title, '🏆', [a.id, b.id])
    const loser = winner === a ? b : a
    souls(winner, 4)
    drink(loser, 3)
    return
  }
  const done = await confirm(title, body, ch.icon, tx('Done', 'Fait'), tx('We refuse 🐔', 'On refuse 🐔'))
  if (!done) return say(C.say.chicken(`${a.name}, ${b.name}`)), drink([a, b], 3)
  souls([a, b], 3)
  if (ch.icon === '🥂') drink([a, b], 3)
  if (ch.icon === '🪦') {
    a.effects.push({ kind: 'buddy', rounds: 1, target: b.id, label: `🩸 ${b.name}` })
    b.effects.push({ kind: 'buddy', rounds: 1, target: a.id, label: `🩸 ${a.name}` })
  }
}

// ─── Tiles ────────────────────────────────────────────────────────────────
async function duel(p: Player) {
  const partners = partnersOf(p, game.players)
  let rival: Player
  if (partners.length && Math.random() < 0.4) {
    rival = C.rand(partners)
    await roulette(rival, 'Duel', tx(`The spirits pick ${p.name}'s rival…`, `Les esprits choisissent l'adversaire de ${p.name}…`), [p.id])
  } else rival = await pick('Duel', C.say.duel(p.name) + ' ' + tx(`${p.name}, pick your rival. Winner +5 souls, loser drinks 3.`, `${p.name}, choisis ton adversaire. Le gagnant +5 âmes, le perdant boit 3.`), '⚔️', [p.id])
  const kind = C.rand(['pendulum', 'reaction', 'physical', 'physical'])
  let winner: Player
  if (kind === 'physical') {
    const d = C.rand(C.PHYSICAL_DUELS)
    const t = tr(d.title)
    await announce({ title: t, body: `**${p.name}** vs **${rival.name}**\n${tr(d.text)}`, icon: d.icon, tone: 'party', speak: `${p.name} ${tx('versus', 'contre')} ${rival.name}. ${t}.` })
    winner = await pickFrom(tx('Who won?', 'Qui a gagné ?'), t, '🏆', [p.id, rival.id])
  } else {
    const res = kind === 'pendulum' ? await pendulum([p, rival]) : await reaction([p, rival])
    const [a, b] = res
    winner = a.score >= b.score ? a.p : b.p
  }
  const loser = winner === p ? rival : p
  sfx.good()
  scene.celebrate++
  await announce({
    title: tx(`${winner.name} wins`, `${winner.name} gagne`),
    body: tx(`**${winner.name}** takes 3 souls from ${loser.name} and gets +2.\n**${loser.name}** drinks 3.`, `**${winner.name}** prend 3 âmes à ${loser.name} et gagne +2.\n**${loser.name}** boit 3.`),
    icon: '🏆', tone: 'good', speak: C.say.win(winner.name),
  })
  const stolen = Math.min(3, loser.souls)
  souls(loser, -stolen)
  souls(winner, stolen + 2)
  drink(loser, 3)
}

async function candy(p: Player) {
  if (Math.random() < 0.45) {
    let n = C.randInt(3, 6)
    const double = p.effects.find((e) => e.kind === 'double')
    if (double) (n *= 2), (double.rounds = Math.min(double.rounds, 1))
    await announce({
      title: tx('Candy!', 'Bonbons !'),
      body: tx(`**+${n} souls.**${double ? ' Doubled by your magnet 🧲.' : ''}`, `**+${n} âmes.**${double ? ' Doublé par ton aimant 🧲.' : ''}`),
      icon: '🍬', tone: 'good', speak: C.say.candy(p.name), sub: tileName('candy'),
    })
    souls(p, n)
    return
  }
  const trial = C.rand(['seance', 'grave', 'hearse', 'quarters', 'critical'])
  if (trial === 'seance') {
    const r = await seance(p)
    await announce({
      title: tx('The spirits have spoken', 'Les esprits ont parlé'),
      body: r >= 6
        ? tx(`You remembered **${r}**. +${r} souls.`, `Tu en as retenu **${r}**. +${r} âmes.`)
        : tx(`You remembered **${r}**. +${r} souls, and **3 sips** for the weak memory.`, `Tu en as retenu **${r}**. +${r} âmes, et **3 gorgées** pour la mémoire de poisson.`),
      icon: '🕯️', tone: r >= 6 ? 'good' : 'bad',
    })
    souls(p, r)
    if (r < 6) drink(p, 3)
  } else if (trial === 'grave') {
    const s = await graveGuess(p)
    if (s === 5) {
      await announce({ title: tx('Perfect streak', 'Série parfaite'), body: tx('**+12 souls**, and everyone else drinks 2.', '**+12 âmes**, et tous les autres boivent 2.'), icon: '🏆', tone: 'good' })
      souls(p, 12), drink(game.players.filter((x) => x !== p), 2)
    } else {
      await announce({ title: tx('Wrong grave', 'Mauvaise tombe'), body: tx(`Streak of **${s}**: +${s * 2} souls, and **${5 - s} sips**.`, `Série de **${s}** : +${s * 2} âmes, et **${5 - s} gorgées**.`), icon: '🪦', tone: 'bad' })
      souls(p, s * 2), drink(p, 5 - s)
    }
  } else if (trial === 'hearse') await rideTheHearse(p)
  else if (trial === 'quarters') await quarters(p)
  else await criticalRoll(p)
}

async function crypt(p: Player) {
  scene.shake++
  sfx.thunder()
  await announce({
    title: tx('Trapped in the Crypt', 'Enfermé dans la crypte'),
    body: tx(
      'The door slams shut. Make a **saving throw**: roll a **real d20**.\n**11+** you escape (+3 souls). **10 or less**: lose 3 souls and take **a shot**.',
      'La porte claque. Fais un **jet de sauvegarde** : lance un **vrai d20**.\n**11+** tu t\'échappes (+3 âmes). **10 ou moins** : tu perds 3 âmes et tu prends **un shot**.',
    ),
    icon: '⚰️', tone: 'scary', speak: C.say.crypt(p.name), sub: tileName('crypt'),
  })
  const b = await choose({ title: tx('Saving Throw', 'Jet de sauvegarde'), body: tx('What did you roll?', 'T\'as fait combien ?'), icon: '🎲', a: tx('11 or more', '11 ou plus'), b: tx('10 or less', '10 ou moins') })
  if (b === 'A') souls(p, 3), sfx.good()
  else scare(), souls(p, -3), drink(p, 'shot')
}

async function confession(p: Player) {
  const b = await choose({
    title: tx('The Confession Booth', 'Le confessionnal'),
    body: tx(`**${p.name}**, truth or dare?\nRefuse and you take **a shot**.`, `**${p.name}**, action ou vérité ?\nSi tu refuses, tu prends **un shot**.`),
    icon: '🕯️', a: tx('Truth', 'Vérité'), b: tx('Dare', 'Action'), tone: 'party', speak: C.say.confess(p.name), sub: tileName('confess'),
  })
  const close = b === 'A' && partnersOf(p, game.players).length && Math.random() < 0.45
  const text = tr(b === 'A' ? (close ? nextClose() : nextTruth()) : nextDare())
  const done = await confirm(b === 'A' ? tx('Truth', 'Vérité') : tx('Dare', 'Action'), text, b === 'A' ? '🤫' : '😈', b === 'A' ? tx('Answered', 'Répondu') : tx('Done', 'Fait'), tx('Chicken out 🐔', 'Je me dégonfle 🐔'))
  if (done) souls(p, b === 'A' ? 4 : 6), sfx.good()
  else say(C.say.chicken(p.name)), drink(p, 'shot'), sfx.bad()
}

async function party(p: Player) {
  const pairs = activePairs(game.players)
  if (pairs.length && game.round > lastPairRound && Math.random() < 0.25) {
    const mine = pairs.filter((pr) => pr.includes(p))
    return pairMoment(...C.rand(mine.length ? mine : pairs))
  }
  say(C.say.party())
  const g = C.rand(['skull', 'bats', 'ouija', 'never', 'skull'])
  if (g === 'skull') await hotSkull(p)
  else if (g === 'bats') await bats()
  else if (g === 'ouija') await ouija()
  else await neverHave()
}

async function resolveTile(p: Player, depth = 0) {
  const kind = BOARD[p.pos]
  switch (kind) {
    case 'start':
      await announce({ title: tileName('start'), body: tx('A moment of peace. **+2 souls.**', 'Un instant de paix. **+2 âmes.**'), icon: '🏚️', tone: 'good' })
      return souls(p, 2)
    case 'candy':
      return candy(p)
    case 'blood':
      return playCard(nextBlood(), p, tileName('blood'), C.say.blood(p.name))
    case 'hex':
      return playCard(nextHex(), p, tileName('hex'), C.say.hex(p.name))
    case 'duel':
      return duel(p)
    case 'portal':
      say(C.say.portal(p.name))
      await teleport(p, C.randInt(1, BOARD.length - 1))
      if (depth < 1) return resolveTile(p, depth + 1)
      return
    case 'crypt':
      return crypt(p)
    case 'party':
      return party(p)
    case 'confess':
      return confession(p)
  }
}

// ─── Turns, rounds, the end ───────────────────────────────────────────────
async function takeTurn(p: Player) {
  scene.focus = p.id
  say(C.say.turn(p.name))
  ui.panel = { kind: 'banner', player: p, hint: '' }
  const b = await waitButton()
  ui.panel = null
  if (b === 'B') say(C.say.risky(p.name))
  scene.diceZoom = true
  sfx.dice()
  const values = await Promise.race([rollDice(b === 'A' ? 1 : 2), sleep(7000).then(() => Array.from({ length: b === 'A' ? 1 : 2 }, () => C.randInt(1, 6)))])
  await sleep(900)
  scene.diceZoom = false
  if (values.includes(6)) {
    const cursed = game.players.filter((x) => x.effects.some((e) => e.kind === 'six'))
    if (cursed.length) say(C.say.six()), drink(cursed, 2, '6️⃣')
  }
  if (b === 'B' && values.includes(1)) {
    say(C.say.ones(p.name))
    drink(p, 'shot', '🎲 1')
  }
  await move(p, values.reduce((a, v) => a + v, 0))
  await resolveTile(p)
}

const EVENTS = ['blood', 'blackout', 'rave', 'train', 'tax', 'never', 'skull', 'ouija']

async function roundEvent() {
  const pairs = activePairs(game.players)
  if (pairs.length && game.round - lastPairRound >= 2 && Math.random() < 0.45) return pairMoment(...C.rand(pairs))
  const e = C.rand(EVENTS.filter((x) => x !== game.lastEvent))
  game.lastEvent = e
  sfx.gong()
  if (e === 'blood') return mood('blood', 2)
  if (e === 'blackout') return mood('blackout', 1)
  if (e === 'rave') return mood('rave', 1)
  if (e === 'train') {
    const intro = tr(C.EVENT_INTRO.train)
    await announce({ title: tx('The Ghost Train', 'Le train fantôme'), body: intro + tx('\n**Everyone gets thrown to a random tile.**', '\n**Tout le monde est éjecté sur une case au hasard.**'), icon: '🚂', tone: 'scary', speak: intro })
    for (const p of game.players) p.pos = C.randInt(1, BOARD.length - 1)
    sfx.whoosh()
    return sleep(1200)
  }
  if (e === 'tax') {
    const r = ranking(game.players)
    const top = r[0]
    const last = r[r.length - 1]
    await announce({
      title: tx('The Reaper\'s Tax', 'L\'impôt de la Faucheuse'),
      body: tx(`**${top.name}**, you have too many souls. Give **5 to ${last.name}** and take **a shot**.`, `**${top.name}**, tu as trop d'âmes. Donnes-en **5 à ${last.name}** et prends **un shot**.`),
      icon: '💀', tone: 'scary', speak: tr(C.EVENT_INTRO.tax),
    })
    const n = Math.min(5, top.souls)
    souls(top, -n), souls(last, n), drink(top, 'shot')
    return
  }
  if (e === 'never') {
    say(tr(C.EVENT_INTRO.never))
    return neverHave()
  }
  if (e === 'skull') return hotSkull(game.players[0])
  return ouija()
}

async function endRound() {
  const before = game.mood
  tickRound(game)
  if (before !== 'night' && game.mood === 'night') audioMood('night'), playMood('night')
  game.round++
  if (game.round > game.rounds) return void (game.over = true)
  sfx.bell()
  const t = clockTime(game.round, game.rounds)
  toast(`🕰️ ${String(t.h).padStart(2, '0')}:${String(t.m).padStart(2, '0')} · ${tx('round', 'tour')} ${game.round}/${game.rounds}`, '#ffd27a')
  if (game.round === game.rounds) return mood('witching', 1)
  if (game.round > 1 && Math.random() < 0.6) await roundEvent()
}

async function finale() {
  scene.focus = null
  for (let i = 0; i < 3; i++) sfx.bell(), await sleep(900)
  const r = ranking(game.players)
  const last = r[r.length - 1]
  await announce({ title: tx('MIDNIGHT', 'MINUIT'), body: tx('The clock strikes twelve. The dead count your souls…', 'L\'horloge sonne les douze coups. Les morts comptent vos âmes…'), icon: '🕛', tone: 'scary', speak: tx('Midnight. The dead count your souls.', 'Minuit. Les morts comptent vos âmes.') })
  await announce({
    title: tx(`${last.name} comes last`, `${last.name} finit dernier`),
    body: tx(`With **${last.souls} souls**, ${last.name} joins the dead. **BOTTOMS UP.**`, `Avec **${last.souls} âmes**, ${last.name} rejoint les morts. **CUL SEC.**`),
    icon: '⚰️', tone: 'bad', speak: tx(`${last.name}. You belong to the dead now. Bottoms up.`, `${last.name}. Tu appartiens aux morts. Cul sec.`),
  })
  drink(last, 'bottoms')
  scene.celebrate++
  sfx.good()
  say(tx(`${r[0].name} is the master of the crypt.`, `${r[0].name} est le maître de la crypte.`))
  ui.panel = { kind: 'final', ranking: r }
  clearSave()
  await waitButton()
  await waitButton()
  location.reload()
}

export async function runGame() {
  audioMood(game.mood)
  playMood(game.mood)
  if (game.round === 1 && game.turn === 0) {
    await announce({
      title: tx('Welcome to the Crypt', 'Bienvenue dans la Crypte'),
      body: tx(
        'It\'s **9 PM**. At **midnight** the dead count your **souls** 💀. Most souls wins, last place goes **bottoms up**.\n**A**: roll one die · **B**: risky roll, two dice, but a 1 means a shot.',
        'Il est **21 h**. À **minuit**, les morts comptent vos **âmes** 💀. Le plus d\'âmes gagne, le dernier boit **cul sec**.\n**A** : un dé · **B** : lancer risqué, deux dés, mais un 1 = un shot.',
      ),
      icon: '🏚️', tone: 'scary',
      speak: tx('Welcome, mortals. At midnight, the dead will count your souls. The poorest soul drinks everything.', 'Bienvenue, mortels. À minuit, les morts compteront vos âmes. La plus pauvre boira tout.'),
    })
  }
  while (!game.over) {
    save()
    await takeTurn(current())
    game.turn++
    if (game.turn >= game.players.length) {
      game.turn = 0
      await endRound()
    }
  }
  await finale()
}
