// The game, written as one long async script: show a panel, wait for a button, apply the result.
import { BOARD, LAP_BONUS, TILE_INFO, drinkLabel, ranking, resolveDrink, tickRound, walk, clockTime, type Drink, type Mood, type Player } from './rules'
import { game, ui, scene, toast, byId, current, save, clearSave, rollDice, type Tone } from './state.svelte'
import { nextButton, nextButtonOr, type Btn } from './input'
import { sfx, setMood as audioMood, setTension } from './audio'
import { say } from './voice.svelte'
import { playMood } from './spotify.svelte'
import * as C from './content'
import type { Ctx, Card } from './content'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const nextBlood = C.deck(C.BLOOD)
const nextHex = C.deck(C.HEX)
const nextTruth = C.deck(C.TRUTHS)
const nextDare = C.deck(C.DARES)
const nextNever = C.deck(C.NEVER)
const nextCategory = C.deck(C.CATEGORIES)
const nextOuija = C.deck(C.OUIJA)

const SOUND: Record<Tone, () => void> = { good: sfx.good, bad: sfx.bad, scary: sfx.thunder, party: sfx.gong, neutral: () => {} }

// ─── Primitives ───────────────────────────────────────────────────────────
/** Ignore presses for a moment so a double-tap doesn't skip what just appeared. */
async function waitButton() {
  await sleep(450)
  return nextButton()
}

async function announce(o: { title: string; body: string; icon: string; tone?: Tone; speak?: string | false; sub?: string }) {
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: o.icon, tone: o.tone ?? 'neutral', sub: o.sub, flip: Math.random() }
  SOUND[o.tone ?? 'neutral']()
  if (o.speak) say(o.speak)
  await waitButton()
  ui.panel = null
}

async function choose(o: { title: string; body: string; icon: string; a: string; b: string; tone?: Tone; speak?: string | false; sub?: string }): Promise<Btn> {
  ui.panel = { kind: 'card', title: o.title, body: o.body, icon: o.icon, tone: o.tone ?? 'neutral', sub: o.sub, a: o.a, b: o.b, flip: Math.random() }
  SOUND[o.tone ?? 'neutral']()
  if (o.speak) say(o.speak)
  const b = await waitButton()
  ui.panel = null
  return b
}

const confirm = async (title: string, body: string, icon: string, yes = 'Yes', no = 'No') => (await choose({ title, body, icon, a: yes, b: no })) === 'A'

async function pickFrom(title: string, body: string, icon: string, ids: string[]): Promise<Player> {
  const panel = { kind: 'pick' as const, title, body, icon, ids, index: 0 }
  ui.panel = panel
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
      toast(`${h.drink === 0 ? '🧄' : '🍺'} ${q.name}: ${h.drink === 0 ? 'blocked' : drinkLabel(h.drink)}${h.why ? ` · ${h.why}` : ''}`, q.color)
    }
  }
}

function souls(who: Player | Player[], n: number) {
  for (const p of [who].flat()) {
    if (n > 0 && game.mood === 'witching') n *= 2
    const before = p.souls
    p.souls = Math.max(0, p.souls + n)
    const d = p.souls - before
    if (d) toast(`${d > 0 ? '💀 +' : '💀 '}${d} souls · ${p.name}`, p.color)
  }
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

async function mood(m: Mood, rounds: number) {
  game.mood = m
  game.moodRounds = rounds
  audioMood(m)
  playMood(m)
  const title = { blood: 'BLOOD MOON', blackout: 'BLACKOUT', rave: 'GRAVEYARD RAVE', witching: 'THE WITCHING HOUR', night: 'Night' }[m]
  const icon = { blood: '🌕', blackout: '🔦', rave: '🪩', witching: '🕛', night: '🌙' }[m]
  if (m === 'blackout') {
    await sleep(1600)
    scare()
    await sleep(500)
  }
  await announce({ title, body: C.EVENT_INTRO[m], icon, tone: m === 'rave' ? 'party' : 'scary', speak: C.EVENT_INTRO[m] })
  if (m === 'rave') souls(game.players, 3), drink(game.players, 2)
  if (m === 'blackout') await reactionRound(game.players, true)
}

function ctx(me: Player): Ctx {
  return {
    me, game, others: game.players.filter((p) => p !== me),
    announce, choose, confirm, pick, drink, souls,
    effect: (p, e) => p.effects.push(e),
    move, teleport, swap, timer, mood, scare, say,
  }
}

async function playCard(card: Card, me: Player, kind: string) {
  const body = card.text.replace('{rule}', C.ruleIdea())
  const c = ctx(me)
  const b = card.choice
    ? await choose({ title: card.title, body, icon: card.icon, a: card.choice[0], b: card.choice[1], tone: card.tone, sub: kind })
    : (await announce({ title: card.title, body, icon: card.icon, tone: card.tone, sub: kind }), undefined)
  await card.run(c, b)
}

// ─── Mini-games ───────────────────────────────────────────────────────────
export const pendulumAngle = (start: number, speed: number, t: number) => Math.sin(((t - start) / 1000) * speed) * 1.1

async function pendulum(players: Player[], title = 'Stop the Blade') {
  const results: { name: string; score: number }[] = []
  for (const p of players) {
    scene.focus = p.id
    await announce({ title, body: `**${p.name}**, press any button to stop the blade **dead centre**.`, icon: '🪓', speak: `${p.name}. Stop the blade.` })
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

async function reaction(players: Player[], title = 'Quick Draw') {
  const results: { name: string; score: number }[] = []
  for (const p of players) {
    scene.focus = p.id
    await announce({ title, body: `**${p.name}**, take the remote. When the ghost appears, **press as fast as you can.** Too early = penalty.`, icon: '👻' })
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
  const res = await reaction(players, blackout ? 'Who Flinches?' : 'Quick Draw')
  res.sort((a, b) => b.score - a.score)
  const best = res[0].p
  const worst = res[res.length - 1].p
  await announce({ title: 'Results', body: `**${best.name}** is the fastest: +5 souls.\n**${worst.name}** is the slowest: **a shot**.`, icon: '⏱️', tone: 'party', speak: C.say.lose(worst.name) })
  souls(best, 5)
  drink(worst, 'shot')
}

async function seance(p: Player) {
  await announce({ title: 'The Séance', body: `Watch the candles, **${p.name}**. Repeat the order: **A** for the left candle, **B** for the right.`, icon: '🕯️', speak: 'Watch the candles. Repeat after the dead.' })
  const seq: ('A' | 'B')[] = Array.from({ length: 2 }, () => (Math.random() < 0.5 ? 'A' : 'B'))
  let reached = 0
  for (;;) {
    seq.push(Math.random() < 0.5 ? 'A' : 'B')
    const panel = { kind: 'seance' as const, title: 'The Séance', who: p.name, seq, shown: 0, lit: null as 'A' | 'B' | null, input: 0, phase: 'show' as 'show' | 'input' | 'fail' | 'win' }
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
  await announce({ title: 'Grave Guess', body: `Higher or lower, **${p.name}**? Get **5 in a row** to win big. Every miss costs sips.\n**A** = higher · **B** = lower`, icon: '🪦' })
  let current = C.randInt(2, 12)
  let streak = 0
  for (; streak < 5; ) {
    const panel = { kind: 'grave' as const, title: 'Grave Guess', who: p.name, current, next: undefined as number | undefined, streak, target: 5, result: undefined as 'right' | 'wrong' | undefined }
    ui.panel = panel
    const b = await waitButton()
    let next = current
    while (next === current) next = C.randInt(1, 13)
    const right = b === 'A' ? next > current : next < current
    Object.assign(ui.panel as typeof panel, { next, result: right ? 'right' : 'wrong' })
    right ? sfx.good() : sfx.bad()
    await sleep(1300)
    if (!right) break
    streak++
    current = next
  }
  ui.panel = null
  return streak
}

async function hotSkull(startWith: Player) {
  const category = nextCategory()
  await announce({
    title: 'Hot Skull',
    body: `Category: **${category}**\nSay one, then **press and pass the remote** to the next player. Whoever holds it when it explodes takes **a shot**.`,
    icon: '💀', tone: 'party', speak: `Hot skull. ${category}.`,
  })
  const ps = game.players
  let holder = ps.indexOf(startWith)
  const fuse = 14000 + Math.random() * 16000
  const start = performance.now()
  const panel = { kind: 'hotskull' as const, title: 'Hot Skull', category, holder: ps[holder].id, start, fuse, boom: false }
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
  await announce({ title: 'BOOM', body: `**${loser.name}** was holding the skull. **Shot.**`, icon: '💥', tone: 'bad', speak: C.say.lose(loser.name) })
  drink(loser, 'shot')
}

async function bats() {
  await announce({ title: 'Count the Bats', body: 'Bats are coming. **Count them.** No talking until it ends.', icon: '🦇', tone: 'party', speak: 'Count the bats. Silently.' })
  const count = C.randInt(9, 26)
  const duration = 7000
  ui.panel = { kind: 'bats', title: 'Count the Bats', count, start: performance.now(), duration, reveal: false, seed: Math.random() }
  await sleep(duration + 800)
  await announce({ title: 'How many?', body: '**Everyone shout your number NOW!**', icon: '🦇', tone: 'party' })
  ui.panel = { kind: 'bats', title: 'Count the Bats', count, start: 0, duration, reveal: true, seed: 0 }
  sfx.gong()
  await waitButton()
  const best = await pick('Closest guess', 'Who was closest? +5 souls', '🎯')
  souls(best, 5)
  const worst = await pick('Furthest guess', 'Who was furthest off? 4 sips', '🤡')
  drink(worst, 4)
}

async function ouija() {
  const q = nextOuija()
  await announce({ title: 'Ouija Vote', body: `**${q}**\nOn three, everyone points at someone.`, icon: '🔮', tone: 'party', speak: q })
  await timer('Ouija Vote', q, '🔮', 3)
  await announce({ title: 'POINT!', body: 'Count the fingers. **One sip per finger** pointing at you.', icon: '👉', tone: 'party' })
  const p = await pick('Most votes', `${q}\nWho got the most fingers? +2 extra sips`, '🔮')
  drink(p, 2)
}

async function neverHave() {
  for (let i = 0; i < 3; i++) {
    const n = nextNever()
    await announce({ title: `Never Have I Ever ${i + 1}/3`, body: `**${n}**\nIf you have: **drink 2 sips.**`, icon: '🙊', tone: 'party', speak: i === 0 ? n : false })
  }
}

async function rideTheHearse(p: Player) {
  await announce({ title: 'Ride the Hearse', body: `Grab the **deck of cards**. The player on your left deals you 4 cards, one at a time. **Each wrong guess = sips equal to the stage.** Get all 4 right: +10 souls and hand out a shot.`, icon: '🚐', tone: 'scary' })
  const stages: [string, string, string][] = [
    ['Red or black?', 'Red', 'Black'],
    ['Higher or lower than the first card?', 'Higher', 'Lower'],
    ['Inside or outside the first two?', 'Inside', 'Outside'],
    ['Say a suit out loud, then flip.', 'I said it', 'I said it'],
  ]
  let right = 0
  for (let i = 0; i < stages.length; i++) {
    const [q, a, b] = stages[i]
    if (i < 3) await choose({ title: `Stage ${i + 1}`, body: `**${q}**\nPick, then the dealer flips.`, icon: '🃏', a, b })
    else await announce({ title: 'Stage 4', body: `**${q}**`, icon: '🃏' })
    if (await confirm(`Stage ${i + 1}`, 'Were you right?', '🃏', 'Right', 'Wrong')) right++, souls(p, 2)
    else drink(p, i + 1)
  }
  if (right === 4) souls(p, 10), await announce({ title: 'You survived the hearse', body: '+10 souls. **Give someone a shot.**', icon: '🏆', tone: 'good' }), (p.given += 4)
}

async function quarters(p: Player) {
  await announce({ title: 'Coin in the Coffin', body: `Grab a **coin** and a glass. Bounce the coin off the table into the glass. **3 tries.**`, icon: '🪙', tone: 'party' })
  if (await confirm('Coin in the Coffin', 'Did you land it?', '🪙', 'Landed it', 'Missed all 3')) {
    souls(p, 6)
    const v = await pick('Pick a victim', 'Who takes the shot?', '🎯', [p.id])
    drink(v, 'shot')
  } else drink(p, 3)
}

async function criticalRoll(p: Player) {
  await announce({ title: 'Critical Roll', body: `Roll a **real d20**, ${p.name}.\n**20**: everyone else takes a shot. **15-19**: +6 souls. **6-14**: nothing happens. **2-5**: 3 sips. **1**: bottoms up.`, icon: '🎲', tone: 'scary' })
  const hi = await choose({ title: 'Critical Roll', body: 'What did you roll?', icon: '🎲', a: '11 or more', b: '10 or less' })
  if (hi === 'A') {
    if (await confirm('Critical Roll', 'Was it a **natural 20**?', '🎲', 'NAT 20!', 'No')) return sfx.good(), drink(game.players.filter((x) => x !== p), 'shot')
    if (await confirm('Critical Roll', '**15 or more**?', '🎲', 'Yes', 'No')) souls(p, 6)
  } else {
    if (await confirm('Critical Roll', 'Was it a **natural 1**?', '🎲', 'NAT 1…', 'No')) return scare(), drink(p, 'bottoms')
    if (await confirm('Critical Roll', '**5 or less**?', '🎲', 'Yes', 'No')) drink(p, 3)
  }
}

// ─── Tiles ────────────────────────────────────────────────────────────────
async function duel(p: Player) {
  say(C.say.duel(p.name))
  const rival = await pick('Duel', `${p.name}, pick your rival. Winner +5 souls, loser drinks 3.`, '⚔️', [p.id])
  const kinds = ['pendulum', 'reaction', 'physical', 'physical']
  const kind = C.rand(kinds)
  let winner: Player
  if (kind === 'physical') {
    const d = C.rand(C.PHYSICAL_DUELS)
    await announce({ title: d.title, body: `**${p.name}** vs **${rival.name}**\n${d.text}`, icon: d.icon, tone: 'party', speak: `${p.name} versus ${rival.name}. ${d.title}.` })
    winner = await pickFrom('Who won?', `${d.title}`, '🏆', [p.id, rival.id])
  } else {
    const res = kind === 'pendulum' ? await pendulum([p, rival]) : await reaction([p, rival])
    const [a, b] = res
    winner = a.score >= b.score ? a.p : b.p
  }
  const loser = winner === p ? rival : p
  sfx.good()
  scene.celebrate++
  await announce({ title: `${winner.name} wins`, body: `**${winner.name}** takes 3 souls from ${loser.name} and gets +2.\n**${loser.name}** drinks 3.`, icon: '🏆', tone: 'good', speak: C.say.win(winner.name) })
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
    await announce({ title: 'Candy!', body: `**+${n} souls.**${double ? ' Doubled by your magnet 🧲.' : ''}`, icon: '🍬', tone: 'good', speak: C.say.candy(p.name), sub: TILE_INFO.candy.name })
    souls(p, n)
    return
  }
  const trial = C.rand(['seance', 'grave', 'hearse', 'quarters', 'critical'])
  if (trial === 'seance') {
    const r = await seance(p)
    await announce({ title: 'The spirits have spoken', body: r >= 6 ? `You remembered **${r}**. +${r} souls.` : `You remembered **${r}**. +${r} souls, and **3 sips** for the weak memory.`, icon: '🕯️', tone: r >= 6 ? 'good' : 'bad' })
    souls(p, r)
    if (r < 6) drink(p, 3)
  } else if (trial === 'grave') {
    const s = await graveGuess(p)
    if (s === 5) {
      await announce({ title: 'Perfect streak', body: '**+12 souls**, and everyone else drinks 2.', icon: '🏆', tone: 'good' })
      souls(p, 12), drink(game.players.filter((x) => x !== p), 2)
    } else {
      await announce({ title: 'Wrong grave', body: `Streak of **${s}**: +${s * 2} souls, and **${5 - s} sips**.`, icon: '🪦', tone: 'bad' })
      souls(p, s * 2), drink(p, 5 - s)
    }
  } else if (trial === 'hearse') await rideTheHearse(p)
  else if (trial === 'quarters') await quarters(p)
  else await criticalRoll(p)
}

async function crypt(p: Player) {
  scene.shake++
  sfx.thunder()
  await announce({ title: 'Trapped in the Crypt', body: `The door slams shut. Make a **saving throw**: roll a **real d20**.\n**11+** you escape (+3 souls). **10 or less**: lose 3 souls and take **a shot**.`, icon: '⚰️', tone: 'scary', speak: C.say.crypt(p.name) })
  const b = await choose({ title: 'Saving Throw', body: 'What did you roll?', icon: '🎲', a: '11 or more', b: '10 or less' })
  if (b === 'A') souls(p, 3), sfx.good()
  else scare(), souls(p, -3), drink(p, 'shot')
}

async function confession(p: Player) {
  const b = await choose({ title: 'The Confession Booth', body: `**${p.name}**, truth or dare?\nRefuse and you take **a shot**.`, icon: '🕯️', a: 'Truth', b: 'Dare', tone: 'party', speak: C.say.confess(p.name) })
  const text = b === 'A' ? nextTruth() : nextDare()
  const done = await confirm(b === 'A' ? 'Truth' : 'Dare', text, b === 'A' ? '🤫' : '😈', b === 'A' ? 'Answered' : 'Done', 'Chicken out 🐔')
  if (done) souls(p, b === 'A' ? 4 : 6), sfx.good()
  else say(C.say.chicken(p.name)), drink(p, 'shot'), sfx.bad()
}

async function party(p: Player) {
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
      await announce({ title: 'The Gate', body: 'A moment of peace. **+2 souls.**', icon: '🏚️', tone: 'good' })
      return souls(p, 2)
    case 'candy':
      return candy(p)
    case 'blood':
      say(C.say.blood(p.name))
      return playCard(nextBlood(), p, TILE_INFO.blood.name)
    case 'hex':
      say(C.say.hex(p.name))
      return playCard(nextHex(), p, TILE_INFO.hex.name)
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
    if (cursed.length) say(C.say.six()), drink(cursed, 2, 'Curse of the Six')
  }
  if (b === 'B' && values.includes(1)) {
    say(C.say.ones(p.name))
    drink(p, 'shot', 'Risky roll rolled a 1')
  }
  await move(p, values.reduce((a, v) => a + v, 0))
  await resolveTile(p)
}

const EVENTS = ['blood', 'blackout', 'rave', 'train', 'tax', 'never', 'skull', 'ouija']

async function roundEvent() {
  const pool = EVENTS.filter((e) => e !== game.lastEvent)
  const e = C.rand(pool)
  game.lastEvent = e
  sfx.gong()
  if (e === 'blood') return mood('blood', 2)
  if (e === 'blackout') return mood('blackout', 1)
  if (e === 'rave') return mood('rave', 1)
  if (e === 'train') {
    await announce({ title: 'The Ghost Train', body: C.EVENT_INTRO.train + '\n**Everyone gets thrown to a random tile.**', icon: '🚂', tone: 'scary', speak: C.EVENT_INTRO.train })
    for (const p of game.players) p.pos = C.randInt(1, BOARD.length - 1)
    sfx.whoosh()
    return sleep(1200)
  }
  if (e === 'tax') {
    const r = ranking(game.players)
    const top = r[0]
    const last = r[r.length - 1]
    await announce({ title: 'The Reaper\'s Tax', body: `**${top.name}**, you have too many souls. Give **5 to ${last.name}** and take **a shot**.`, icon: '💀', tone: 'scary', speak: C.EVENT_INTRO.tax })
    const n = Math.min(5, top.souls)
    souls(top, -n), souls(last, n), drink(top, 'shot')
    return
  }
  if (e === 'never') {
    say(C.EVENT_INTRO.never)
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
  toast(`🕰️ ${String(t.h).padStart(2, '0')}:${String(t.m).padStart(2, '0')} · round ${game.round}/${game.rounds}`, '#ffd27a')
  if (game.round === game.rounds) return mood('witching', 1)
  if (game.round > 1 && Math.random() < 0.6) await roundEvent()
}

async function finale() {
  scene.focus = null
  for (let i = 0; i < 3; i++) sfx.bell(), await sleep(900)
  const r = ranking(game.players)
  const last = r[r.length - 1]
  await announce({ title: 'MIDNIGHT', body: 'The clock strikes twelve. The dead count your souls…', icon: '🕛', tone: 'scary', speak: 'Midnight. The dead count your souls.' })
  await announce({ title: `${last.name} comes last`, body: `With **${last.souls} souls**, ${last.name} joins the dead. **BOTTOMS UP.**`, icon: '⚰️', tone: 'bad', speak: `${last.name}. You belong to the dead now. Bottoms up.` })
  drink(last, 'bottoms')
  scene.celebrate++
  sfx.good()
  say(`${r[0].name} is the master of the crypt.`)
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
      title: 'Welcome to the Crypt',
      body: `It's **9 PM**. At **midnight** the dead count your **souls** 💀. Most souls wins, last place goes **bottoms up**.\n**A**: roll one die · **B**: risky roll, two dice, but a 1 means a shot.`,
      icon: '🏚️', tone: 'scary',
      speak: 'Welcome, mortals. At midnight, the dead will count your souls. The poorest soul drinks everything.',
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
