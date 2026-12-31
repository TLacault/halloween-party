// The group games: everyone plays at once, on the TV and on their phone. Most are polls: answers show live and can
// change until the countdown ends, then the reveal. A phone that says nothing gets a random answer, so nobody blocks.
// Every game returns its ranking, best first (null = no winner). `groupGame` announces it and pays the first three in gifts.
import { GAME_PRIZE, SUITS, WHEEL, cardLabel, type Player, type ZoneId } from './rules'
import { ui, scene, byId, game, type Panel, type PollStage } from './state.svelte'
import { ask, askPoll, cancel, polls } from './phones.svelte'
import { apart, crowd, elbow, loners, slot, tug as rope } from '../phone/games/logic'
import { ARENAS } from '../arena'
import { sfx, setTension } from './audio'
import { tr, tx, type Tx } from './settings.svelte'
import { announce, calm, drink, flush, gifts, play, segText, showRng, sleep, star, throwDice, tileName } from './stage'
import * as C from './content'
import type { Minigame } from './content'
import { fake, match, photo, pong, pose, torch } from './together'

export interface GroupGame { icon: string; title: Tx; text: Tx; /** Fewest players it makes sense with. */ min?: number; run(ps: Player[]): Promise<Player[] | null> }
type Poll = Extract<Panel, { kind: 'poll' }>
type Picks = Record<string, number>
const ids = (ps: Player[]) => ps.map((p) => p.id)
const nextTrivia = C.deck(C.TRIVIA)
const nextPair = C.deck(C.SIDES)
const nextVote = C.deck(C.VOTES)
const nextNever = C.deck(C.NEVER)
const nextCategory = C.deck(C.CATEGORIES)

/** One question to everybody in `voters`, with every answer live on screen until the countdown ends. The panel stays up for `reveal`. */
export async function poll(q: Pick<Poll, 'title' | 'body' | 'icon' | 'options'> & { ms?: number; stage?: PollStage; points?: Picks }, voters: Player[], out: string[] = []): Promise<Picks> {
  await flush()
  const ms = q.ms ?? 9000
  const icon = tr(q.icon)
  scene.focus = null
  ui.panel = { kind: 'poll', title: q.title, body: q.body, icon, options: q.options, ids: ids(voters).concat(out), out, start: performance.now(), ms, reveal: null, stage: q.stage ?? { type: 'none' }, points: q.points }
  sfx.gong()
  setTension(true, 120)
  const ticks = [3000, 2000, 1000].map((left) => setTimeout(() => sfx.tick(true), ms - left))
  const picks = await askPoll(ids(voters), { title: q.title, body: q.body, icon, options: q.options, ms }, out)
  ticks.forEach(clearTimeout)
  for (const p of voters) picks[p.id] ??= polls.picks[p.id] = C.randInt(0, q.options.length - 1)
  calm()
  await sleep(700)
  return picks
}

/** Lights the right options and greys out who falls. */
export async function reveal(right: number[], fallen: string[] = [], hold = 2600) {
  const p = ui.panel as Poll
  p.reveal = right
  p.out = [...p.out, ...fallen]
  fallen.length ? (sfx.boom(), scene.shake++) : sfx.good()
  await sleep(hold)
}

/** Best first by phone minigame, for ties and races. */
async function race(ps: Player[], g: Minigame, title?: string) {
  const s = await play(ps, g, title)
  return ps.map((p, i) => ({ p, s: s[i] })).sort((a, b) => b.s - a.s).map((r) => r.p)
}
const tieBreak = (ps: Player[]) => (ps.length > 1 ? race(ps, 'snowball', tx('Tie-break', 'Départage')) : Promise.resolve(ps))

/**
 * Rounds until one player stands. `round` shows its reveal and says who falls. If everybody would fall nobody does and
 * it goes on; after `max` rounds the survivors settle it with a quick draw.
 */
async function knockout(ps: Player[], max: number, round: (alive: Player[], out: string[], n: number) => Promise<Player[]>, sips = 2) {
  let alive = ps
  const gone: Player[] = []
  for (let n = 1; n <= max && alive.length > 1; n++) {
    const fallen = await round(alive, ids(gone), n)
    ui.panel = null
    if (fallen.length === alive.length) {
      drink(alive, 1)
      await flush(tx('Everybody falls: nobody is out!', 'Tout le monde tombe : on repart tous !'), '🔁')
      continue
    }
    if (!fallen.length) continue
    alive = alive.filter((p) => !fallen.includes(p))
    gone.unshift(...fallen)
    drink(fallen, sips)
    await flush(tx(`Out! ${alive.length} left`, `Éliminé ! Encore ${alive.length} en jeu`), '💥')
  }
  return [...(await tieBreak(alive)), ...gone]
}
/** Who falls when only the options in `right` are safe, or nobody when that would be everybody. */
const wrong = (alive: Player[], picks: Picks, right: number[]) => alive.filter((p) => !right.includes(picks[p.id]))
const greyed = (alive: Player[], fallen: Player[]) => (fallen.length === alive.length ? [] : ids(fallen))

/** A fixed number of rounds, most points wins. `round` adds to `pts`, which the screen shows. */
export async function points(ps: Player[], rounds: number, round: (pts: Picks, n: number) => Promise<void>) {
  const pts: Picks = Object.fromEntries(ps.map((p) => [p.id, 0]))
  for (let n = 1; n <= rounds; n++) {
    await round(pts, n)
    ui.panel = null
    await flush()
  }
  return ranking(ps, pts)
}
/** Most points first; a tie for the first place is settled with a quick draw. */
export async function ranking(ps: Player[], pts: Picks) {
  const top = Math.max(...ps.map((p) => pts[p.id]))
  const rest = ps.filter((p) => pts[p.id] < top).sort((a, b) => pts[b.id] - pts[a.id])
  return [...(await tieBreak(ps.filter((p) => pts[p.id] === top))), ...rest]
}
export const score = (pts: Picks, p: Player, n = 1) => ((pts[p.id] += n), (ui.panel as Poll).points && ((ui.panel as Poll).points = { ...pts }))

// ─── Cards, bets ──────────────────────────────────────────────────────────
/** One shared card: red or black, higher or lower, inside or outside, suit. Then again from the last card. */
function ladder(ps: Player[]) {
  let row: { rank: number; suit: (typeof SUITS)[number]; up: boolean }[] = []
  const red = (s: string) => s === '♥' || s === '♦'
  return knockout(ps, 5, async (alive, out) => {
    if (row.length === 4) row = [row[3]]
    const step = row.length
    const [a, b] = row
    const last = row.at(-1)
    const [body, options] = [
      [tx('Red or black?', 'Rouge ou noire ?'), [{ icon: '♥', label: tx('Red', 'Rouge') }, { icon: '♠', label: tx('Black', 'Noire') }]],
      [tx(`Higher or lower than ${cardLabel(last?.rank ?? 0)}?`, `Plus haute ou plus basse que ${cardLabel(last?.rank ?? 0)} ?`), [{ icon: '⬆️', label: tx('Higher', 'Plus haute') }, { icon: '⬇️', label: tx('Lower', 'Plus basse') }]],
      [tx(`Between ${cardLabel(a?.rank ?? 0)} and ${cardLabel(b?.rank ?? 0)}, or outside?`, `Entre ${cardLabel(a?.rank ?? 0)} et ${cardLabel(b?.rank ?? 0)}, ou à l'extérieur ?`), [{ icon: '↔️', label: tx('Inside', 'Entre') }, { icon: '🚪', label: tx('Outside', 'À l\'extérieur') }]],
      [tx('Which suit?', 'Quelle couleur ?'), SUITS.map((s) => ({ icon: s, label: { '♥': tx('Hearts', 'Cœur'), '♦': tx('Diamonds', 'Carreau'), '♣': tx('Clubs', 'Trèfle'), '♠': tx('Spades', 'Pique') }[s] }))],
    ][step] as [string, Poll['options']]
    const picks = await poll({ title: tr(GAMES.ladder.title), body: `**${body}**`, icon: '🃏', options, stage: { type: 'cards', cards: [...row, { rank: 0, suit: '♥', up: false }] } }, alive, out)
    let rank = C.randInt(1, 13)
    while (rank === last?.rank) rank = C.randInt(1, 13)
    const suit = C.rand(SUITS)
    row = [...row, { rank, suit, up: true }]
    ;(ui.panel as Poll).stage = { type: 'cards', cards: row }
    sfx.whoosh()
    await sleep(900)
    const right = [red(suit) ? 0 : 1, rank > (last?.rank ?? 0) ? 0 : 1, rank > Math.min(a?.rank, b?.rank) && rank < Math.max(a?.rank, b?.rank) ? 0 : 1, SUITS.indexOf(suit)][step]
    const fallen = wrong(alive, picks, [right])
    await reveal([right], greyed(alive, fallen))
    return fallen
  })
}

/** Runs a 3D throw with the poll out of the way, then puts it back for the reveal. */
async function behind<T>(f: () => Promise<T>) {
  const p = ui.panel
  ui.panel = null
  const v = await f()
  ui.panel = p
  return v
}

const seven = (ps: Player[]) =>
  knockout(ps, 4, async (alive, out) => {
    const picks = await poll({
      title: tr(GAMES.seven.title), body: tx('**Two dice.** Under seven, seven, or over?', '**Deux dés.** Moins de sept, sept, ou plus ?'), icon: '🎲',
      options: [{ icon: '⬇️', label: tx('Under 7', 'Moins de 7') }, { icon: '🎯', label: tx('Exactly 7', 'Pile 7') }, { icon: '⬆️', label: tx('Over 7', 'Plus de 7') }],
    }, alive, out)
    const [a, b] = await behind(() => throwDice(2))
    const right = a + b < 7 ? 0 : a + b === 7 ? 1 : 2
    ;(ui.panel as Poll).body = `**🎲 ${a} + ${b} = ${a + b}**`
    if (right === 1) for (const p of alive) if (picks[p.id] === 1) gifts(p, 5)
    const fallen = wrong(alive, picks, [right])
    await reveal([right], greyed(alive, fallen))
    return fallen
  })

const wheel = (ps: Player[]) =>
  points(ps, 3, async (pts, n) => {
    const picks = await poll({
      title: `${tr(GAMES.wheel.title)} ${n}/3`, body: tx('**Where does the wheel stop?** The rarer, the richer.', '**Où s\'arrête la roue ?** Plus c\'est rare, plus ça paie.'), icon: '🎡', points: pts,
      options: [{ icon: '⬇️', label: tx('0 to 4 · 1 pt', '0 à 4 · 1 pt') }, { icon: '↔️', label: tx('5 to 8 · 2 pts', '5 à 8 · 2 pts') }, { icon: '⬆️', label: tx('9 to 12 · 3 pts', '9 à 12 · 3 pts') }],
    }, ps)
    const i = C.randInt(0, WHEEL.length - 1)
    await behind(() => showRng('wheel', i, segText(WHEEL[i]), tr(GAMES.wheel.title)))
    const right = WHEEL[i].steps <= 4 ? 0 : WHEEL[i].steps <= 8 ? 1 : 2
    for (const p of ps) picks[p.id] === right ? (score(pts, p, right + 1), gifts(p, right + 1)) : drink(p, 1)
    await reveal([right])
  })

/** Sealed by nobody: every bid is on screen. The highest bid nobody else made buys the star, and only that one pays. No prize on top: it returns no ranking. */
async function auction(ps: Player[]) {
  // Around STAR_PRICE, the price in the street: half of it at best.
  const bids = [0, 10, 15, 20, 25, 30]
  if (!ps.some((p) => p.gifts >= bids[1])) {
    drink(ps, 1)
    await flush(tx('Everybody is broke: no sale', 'Tout le monde est à sec : pas de vente'), '🔨')
    return null
  }
  for (let n = 1; n <= 2; n++) {
    const picks = await poll({
      title: tr(GAMES.auction.title), icon: '🔨', ms: 14000,
      body: tx('Highest bid takes the star. **Same bid as someone else: both cancelled.** You can\'t bid more than you have.', 'La plus grosse mise prend l\'étoile. **Même mise qu\'un autre : les deux sautent.** Pas plus que ce que tu as.'),
      options: bids.map((b) => ({ icon: b ? '🎁' : '🙅', label: b ? String(b) : tx('Pass', 'Passe') })),
    }, ps)
    const bid = (p: Player) => (bids[picks[p.id]] > p.gifts ? 0 : bids[picks[p.id]])
    const alone = ps.filter((p) => bid(p) > 0 && ps.filter((q) => bid(q) === bid(p)).length === 1).sort((a, b) => bid(b) - bid(a))
    if (alone.length) {
      const w = alone[0]
      await reveal([picks[w.id]])
      ui.panel = null
      gifts(w, -bid(w))
      star(w)
      await flush(tx(`${w.name} buys the star!`, `${w.name} s'offre l'étoile !`), '⭐')
      return null
    }
    await reveal([])
    ui.panel = null
    drink(ps, 1)
    await flush(tx('No bid stands alone: no sale', 'Que des mises en double : pas de vente'), '🔨')
  }
  return null
}

// ─── Sides ────────────────────────────────────────────────────────────────
const sides = (ps: Player[]) =>
  knockout(ps, 5, async (alive, out) => {
    const options = nextPair().map(([icon, en, fr]) => ({ icon, label: tx(en, fr) }))
    const picks = await poll({ title: tr(GAMES.sides.title), body: tx('**Pick a side.** One of the two gets flattened.', '**Choisis ton côté.** L\'un des deux se fait aplatir.'), icon: '🪩', options, stage: { type: 'sides', crushed: null } }, alive, out)
    const crushed = C.randInt(0, 1)
    ;(ui.panel as Poll).stage = { type: 'sides', crushed }
    await sleep(900)
    const fallen = alive.filter((p) => picks[p.id] === crushed)
    await reveal([1 - crushed], greyed(alive, fallen))
    return fallen
  })

/** Two left can't be a minority: they settle it with a quick draw. */
const minority = (ps: Player[]) =>
  knockout(ps, 5, async (alive, out, n) => {
    if (alive.length === 2) return [(await race(alive, 'snowball', tx('Final duel', 'Duel final')))[1]]
    const few = n % 2 === 1
    const options = nextPair().map(([icon, en, fr]) => ({ icon, label: tx(en, fr) }))
    const picks = await poll({ title: few ? tx('The minority wins', 'La minorité gagne') : tx('The majority wins', 'La majorité gagne'), body: few ? tx('Be on the side with **fewer** people when time runs out.', 'Sois du côté où il y a le **moins** de monde à la fin.') : tx('Be on the side with **more** people when time runs out.', 'Sois du côté où il y a le **plus** de monde à la fin.'), icon: '🧮', options, ms: 11000 }, alive, out)
    const count = [0, 1].map((k) => alive.filter((p) => picks[p.id] === k).length)
    if (count[0] === count[1]) return await reveal([0, 1]), []
    const more = count[0] > count[1] ? 0 : 1
    const right = few ? 1 - more : more
    const fallen = alive.filter((p) => picks[p.id] !== right)
    await reveal([right], greyed(alive, fallen))
    return fallen
  })

const HANDS = [['🪨', 'Rock', 'Pierre'], ['📄', 'Paper', 'Feuille'], ['✂️', 'Scissors', 'Ciseaux']] as const
const beats = (a: number, b: number) => (a - b + 3) % 3 === 1
/** Everyone against the house; the last two play each other. */
const rps = (ps: Player[]) =>
  knockout(ps, 6, async (alive, out) => {
    const duel = alive.length === 2
    const body = duel ? `**${alive[0].name}** vs **${alive[1].name}**` : tx('Everyone against the house. **Lose to it and you\'re out.**', 'Tout le monde contre la maison. **Si elle te bat, tu sors.**')
    const picks = await poll({ title: tr(GAMES.rps.title), body, icon: '✂️', options: HANDS.map(([icon, en, fr]) => ({ icon, label: tx(en, fr) })), ms: 7000, stage: duel ? { type: 'none' } : { type: 'rps', host: null } }, alive, out)
    if (duel) {
      const [a, b] = alive.map((p) => picks[p.id])
      if (a === b) return await reveal([a], [], 1600), []
      const loser = alive[beats(a, b) ? 1 : 0]
      await reveal([beats(a, b) ? a : b], [loser.id])
      return [loser]
    }
    const host = C.randInt(0, 2)
    ;(ui.panel as Poll).stage = { type: 'rps', host }
    sfx.whoosh()
    await sleep(900)
    const fallen = alive.filter((p) => beats(host, picks[p.id]))
    await reveal([0, 1, 2].filter((k) => !beats(host, k)), greyed(alive, fallen))
    return fallen
  })

// ─── Questions, votes ─────────────────────────────────────────────────────
const trivia = (ps: Player[]) =>
  points(ps, 5, async (pts, n) => {
    const [en, fr, answers] = nextTrivia()
    const order = C.shuffle([0, 1, 2, 3])
    const options = order.map((k) => ({ label: ((a) => (typeof a === 'string' ? a : tx(...a)))(answers[k]) }))
    const picks = await poll({ title: `${tr(GAMES.trivia.title)} ${n}/5`, body: `**${tx(en, fr)}**`, icon: '🧠', options, ms: 13000, points: pts }, ps)
    const right = order.indexOf(0) // the right answer is always written first
    for (const p of ps) picks[p.id] === right ? score(pts, p) : drink(p, 1)
    await reveal([right])
  })

const faces = (ps: Player[]) => ps.map((p) => ({ label: p.name, pid: p.id }))

const likely = (ps: Player[]) =>
  points(ps, 3, async (pts, n) => {
    const picks = await poll({ title: `${tr(GAMES.likely.title)} ${n}/3`, body: `**${tr(nextVote())}**\n${tx('A point if you vote with the crowd. The chosen one drinks.', 'Un point si tu votes comme la majorité. Le ou la désignée boit.')}`, icon: '🗳️', options: faces(ps), ms: 13000, points: pts }, ps)
    const got = ps.map((_, k) => ps.filter((p) => picks[p.id] === k).length)
    const top = ps.map((_, k) => k).filter((k) => got[k] === Math.max(...got))
    for (const p of ps) if (top.includes(picks[p.id])) score(pts, p)
    drink(top.map((k) => ps[k]), 2, '🗳️')
    await reveal(top)
  })

const toast = (ps: Player[]) =>
  points(ps, 3, async (pts, n) => {
    const picks = await poll({ title: `${tr(GAMES.toast.title)} ${n}/3`, body: tx('Pick someone. **If they pick you back, you clink:** 1 point and 2 🎁 each. Alone, you drink 2.', 'Choisis quelqu\'un. **Si c\'est réciproque, vous trinquez :** 1 point et 2 🎁 chacun. Sinon tu bois 2.'), icon: '🥂', options: faces(ps), ms: 11000, points: pts }, ps)
    const clink = ps.filter((p, i) => picks[p.id] !== i && picks[ps[picks[p.id]].id] === i)
    for (const p of ps) clink.includes(p) ? (score(pts, p), gifts(p, 2)) : drink(p, 2)
    await reveal(clink.map((p) => ps.indexOf(p)))
  })

/** Three confessions. Nobody wins. */
async function never(ps: Player[]) {
  for (let n = 1; n <= 3; n++) {
    const picks = await poll({ title: `${tr(GAMES.never.title)} ${n}/3`, body: `**${tr(nextNever())}**`, icon: '🙊', options: [{ icon: '🍺', label: tx('Guilty', 'Je l\'ai fait') }, { icon: '😇', label: tx('Never', 'Jamais') }] }, ps)
    const guilty = ps.filter((p) => picks[p.id] === 0)
    await reveal([0])
    ui.panel = null
    drink(guilty, 2, '🙊')
    await flush(guilty.length ? undefined : tx('Nobody? Really?', 'Personne ? Vraiment ?'), '🙊')
  }
  return null
}

// ─── Table games ──────────────────────────────────────────────────────────
/** The bomb goes round phone to phone; whoever holds it when it blows is out. Three bombs at most. */
const bomb = (ps: Player[]) => {
  const seats = game.players.filter((p) => ps.includes(p))
  return knockout(seats, 3, async (alive) => {
    const category = tr(nextCategory())
    let holder = C.randInt(0, alive.length - 1)
    const fuse = 9000 + Math.random() * 11000
    const start = performance.now()
    ui.panel = { kind: 'hotskull', title: tr(GAMES.word.title), category, holder: alive[holder].id, start, fuse, boom: false }
    const panel = ui.panel as Extract<Panel, { kind: 'hotskull' }>
    let tickT = 0
    const tick = setInterval(() => {
      const left = fuse - (performance.now() - start)
      tickT += 100
      if (tickT >= Math.max(120, left / 12)) (tickT = 0), sfx.tick(left < 4000)
    }, 100)
    for (;;) {
      const left = fuse - (performance.now() - start)
      const passed = left > 0 && (await ask(alive[holder].id, { kind: 'ok', title: category, body: tx('Say one, then pass it on!', 'Dis-en un, puis passe-la !'), icon: '💣', label: tx('Pass', 'Passe'), urgent: true }, left))
      if (!passed) break
      holder = (holder + 1) % alive.length
      panel.holder = alive[holder].id
      sfx.whoosh()
    }
    clearInterval(tick)
    panel.boom = true
    sfx.boom()
    scene.shake++
    await sleep(1500)
    return [alive[holder]]
  }, 4)
}

/** Things fly past, everyone types how many. */
async function count(ps: Player[]) {
  const title = tr(GAMES.count.title)
  const n = C.randInt(9, 26)
  const duration = 7000
  ui.panel = { kind: 'bats', title, count: n, start: performance.now(), duration, reveal: false, seed: Math.random() }
  await sleep(duration + 800)
  const ms = 20000
  const how = tx('How many?', 'Combien ?')
  ui.panel = { kind: 'card', title: how, body: tx('Type how many you counted.', 'Tapez combien vous en avez compté.'), icon: tr('🧮'), tone: 'party', flip: Math.random(), hint: tx('📱 Everyone answers on their phone', '📱 Tout le monde répond sur son téléphone'), who: ps.map((p) => ({ pid: p.id, mark: '' })) }
  const marks = (ui.panel as Extract<Panel, { kind: 'card' }>).who!
  const off = await Promise.all(ps.map(async (p, i) => {
    const v = (await ask(p.id, { kind: 'number', title: how, icon: '🧮', min: 0, max: 60 }, ms)) as number | null
    marks[i].mark = v === null ? '—' : String(v)
    return { p, d: v === null ? 99 : Math.abs(v - n) }
  }))
  await sleep(1800)
  ui.panel = { kind: 'bats', title, count: n, start: 0, duration, reveal: true, seed: 0 }
  sfx.gong()
  await sleep(1800)
  ui.panel = null
  off.sort((a, b) => a.d - b.d)
  return [...(await tieBreak(off.filter((o) => o.d === off[0].d).map((o) => o.p))), ...off.filter((o) => o.d > off[0].d).map((o) => o.p)]
}

// ─── Phones as compasses, phones as a rope ────────────────────────────────
const COMPASS_MS = 8000
/** Three rounds out of four. Directions count from the TV, where every phone points when a round starts, so no real north is needed. */
async function compass(ps: Player[]) {
  type Turn = 'same' | 'apart' | 'chase' | 'vote'
  const turns = C.shuffle<Turn>(['same', 'apart', 'chase', 'vote']).slice(0, 3)
  const leads = C.shuffle(ps)
  return points(ps, turns.length, async (pts, n) => {
    const turn = turns[n - 1]
    const lead = turn === 'chase' ? leads[0] : undefined
    const ring = turn === 'vote' ? C.shuffle(ps).slice(0, 6) : undefined
    const from = lead && (/^[aeiouyhàâéèêëîïôû]/i.test(lead.name) ? `d'${lead.name}` : `de ${lead.name}`)
    const [title, body]: [string, string] = {
      same: [tx('All together', 'Tous pareil'), tx('Without talking, **all point the same way.** Nobody sees the others.', 'Sans parler, **pointez tous au même endroit.** Personne ne voit les autres.')],
      apart: [tx('Personal space', 'Chacun son coin'), tx('**Point where nobody else is pointing.**', '**Pointe là où personne d\'autre ne pointe.**')],
      chase: [tx(`Opposite ${lead?.name}`, `À l'opposé ${from}`), tx(`**Point away from ${lead?.name}**, who does everything to lose you.`, `**Pointe à l'opposé ${from}**, qui fait tout pour vous semer.`)],
      vote: [tx('Point the finger', 'Balance'), `**${turn === 'vote' ? tr(nextVote()) : ''}**`],
    }[turn] as [string, string]
    const wait = n === 1 ? 7000 : 5500
    await flush()
    scene.focus = null
    ui.panel = { kind: 'compass', title: `${title} ${n}/${turns.length}`, body, icon: '🧭', start: performance.now() + wait, ms: COMPASS_MS, dirs: {}, hidden: turn === 'same', good: null, lead: lead?.id, ring: ring && ids(ring), points: { ...pts } }
    const panel = ui.panel as Extract<Panel, { kind: 'compass' }>
    setTension(true, 120)
    const cues = [setTimeout(() => sfx.gong(), wait), ...[3000, 2000, 1000].map((left) => setTimeout(() => sfx.tick(true), wait + COMPASS_MS - left))]
    const all = Promise.all(ps.map((p) => ask(p.id, { kind: 'game', game: 'compass', title, text: p === lead ? tx('**Lose them:** everyone has to point away from you.', '**Sème-les :** tout le monde doit pointer à l\'opposé de toi.') : body, icon: '🧭', duration: COMPASS_MS, seed: 0, wait, ring: ring?.map((r) => r.name) }, 0, (v) => (panel.dirs[p.id] = v))))
    await Promise.race([all, sleep(wait + COMPASS_MS + 700)])
    ps.forEach((p) => cancel(p.id))
    cues.forEach(clearTimeout)
    calm()
    // A phone that never moved a needle is not judged.
    const dirs = { ...panel.dirs }
    const here = ps.filter((p) => dirs[p.id] !== undefined)
    let good: string[] = []
    if (turn === 'same') good = crowd(dirs, 50)
    else if (turn === 'apart') good = loners(dirs, elbow(here.length))
    else if (turn === 'chase') {
      const away = dirs[lead!.id]
      good = away === undefined ? ids(here) : ids(here.filter((p) => p !== lead && apart(dirs[p.id], away + 180) <= 40))
      if (away !== undefined && good.length < (here.length - 1) / 2) score(pts, lead!, 2), good.push(lead!.id)
    } else {
      const votes = ring!.map((_, k) => here.filter((p) => slot(dirs[p.id], ring!.length) === k).length)
      const top = votes.flatMap((v, k) => (v && v === Math.max(...votes) ? [k] : []))
      good = ids(here.filter((p) => top.includes(slot(dirs[p.id], ring!.length))))
      drink(top.map((k) => ring![k]), 2, '🗳️')
    }
    for (const p of here) if (good.includes(p.id)) p !== lead && score(pts, p)
      else if (turn !== 'vote') drink(p, 1)
    panel.hidden = false
    panel.good = good
    panel.points = { ...pts }
    good.length ? sfx.good() : sfx.bad()
    await sleep(4500)
  })
}

const TUG_MS = 28000
/** Two halves of the room on a rope. A pull is worth double when half the team pulls at the same moment. */
async function tug(ps: Player[]) {
  const half = Math.floor(ps.length / 2)
  const sides = [ps.slice(0, half), ps.slice(half)] as const
  const wait = 6000
  const names = [tx('Left', 'Gauche'), tx('Right', 'Droite')]
  ui.panel = { kind: 'tug', title: tr(GAMES.tug.title), text: tr(GAMES.tug.text), icon: '🪢', start: performance.now() + wait, ms: TUG_MS, pos: 0, teams: [ids(sides[0]), ids(sides[1])], pulls: {}, boost: [0, 0], won: null }
  const panel = ui.panel as Extract<Panel, { kind: 'tug' }>
  setTension(true, 120)
  const gong = setTimeout(() => sfx.gong(), wait)
  const force: Picks = Object.fromEntries(ps.map((p) => [p.id, 0]))
  let win = () => {}
  const won = new Promise<void>((r) => (win = r))
  const pull = (p: Player, sum: number) => {
    const now = performance.now()
    const team = sides[0].includes(p) ? 0 : 1
    const by = Math.max(0, Math.min(100, sum - force[p.id])) / 100
    force[p.id] = Math.max(force[p.id], sum)
    if (!by || panel.won !== null || now - (panel.pulls[p.id] ?? 0) < 300) return
    if (by > 0.5) panel.pulls[p.id] = now
    const together = sides[team].filter((q) => now - (panel.pulls[q.id] ?? -1e4) < 600).length >= Math.max(2, sides[team].length / 2)
    if (together && now - panel.boost[team] > 900) (panel.boost[team] = now), sfx.whoosh()
    panel.pos += (team ? 1 : -1) * rope(by, sides[team].length, together, Math.max(0, now - panel.start) / TUG_MS)
    if (Math.abs(panel.pos) >= 1) win()
  }
  const all = Promise.all(ps.map((p) => ask(p.id, { kind: 'game', game: 'tug', title: `${tr(GAMES.tug.title)} · ${names[+sides[1].includes(p)]}`, text: tr(GAMES.tug.text), icon: '🪢', duration: TUG_MS, seed: 0, wait, team: sides[0].includes(p) ? 0 : 1 }, 0, (v) => pull(p, v))))
  await Promise.race([won, all, sleep(wait + TUG_MS + 700)])
  clearTimeout(gong)
  const w = (panel.won = panel.pos > 0 ? 1 : panel.pos < 0 ? 0 : (C.randInt(0, 1) as 0 | 1))
  ps.forEach((p) => cancel(p.id))
  calm()
  sfx.boom()
  scene.shake++
  await sleep(3000)
  ui.panel = null
  const strong = (l: readonly Player[]) => [...l].sort((a, b) => force[b.id] - force[a.id])
  drink([...sides[1 - w]], 2)
  return [...strong(sides[w]), ...strong(sides[1 - w])]
}

// ─── The list, and who plays what where ───────────────────────────────────
export const GAMES: Record<string, GroupGame> = {
  ...(Object.fromEntries((Object.keys(C.MINIGAMES) as Minigame[]).map((k) => [k, { get icon() { return C.MINIGAMES[k].icon }, get title() { return C.MINIGAMES[k].title }, get text() { return C.MINIGAMES[k].text }, min: 1, run: (ps: Player[]) => race(ps, k) }])) as Record<Minigame, GroupGame>),
  ladder: { icon: '🃏', title: ['The Card Ladder', 'L\'échelle de cartes'], text: ['One card for the whole table. **Guess it or you\'re out.** Last one standing wins.', 'Une seule carte pour toute la table. **Devine-la ou tu sors.** Le dernier debout gagne.'], run: ladder },
  rps: { icon: '✂️', title: ['Rock, Paper, Scissors', 'Pierre, feuille, ciseaux'], text: ['Everyone against the house, then the last two face off.', 'Tout le monde contre la maison, puis les deux derniers s\'affrontent.'], run: rps },
  sides: { icon: '🪩', title: ['Pick a Side', 'Choisis ton camp'], text: ['Left or right? **One side gets flattened.** Change your mind until the last second.', 'À gauche ou à droite ? **Un côté se fait aplatir.** Tu peux changer d\'avis jusqu\'à la dernière seconde.'], run: sides },
  minority: { icon: '🧮', title: ['Against the Crowd', 'Seul contre tous'], text: ['One round the **minority** wins, the next one the **majority**. Everybody sees everybody\'s choice.', 'Une manche la **minorité** gagne, la suivante la **majorité**. Tout le monde voit le choix de tout le monde.'], min: 3, run: minority },
  wheel: { icon: '🎡', title: ['Bet on the Wheel', 'Les jeux sont faits'], text: ['Three spins. **Bet on where the wheel stops.** Most points wins.', 'Trois tours de roue. **Parie sur l\'endroit où elle s\'arrête.** Le plus de points gagne.'], run: wheel },
  seven: { icon: '🎲', title: ['Lucky Seven', 'Le sept qui tue'], text: ['Two dice: **under, over or exactly seven?** Wrong and you\'re out. An exact seven pays 5 🎁.', 'Deux dés : **moins, plus, ou pile sept ?** Si tu te trompes, tu sors. Le sept pile rapporte 5 🎁.'], run: seven },
  auction: { icon: '🔨', title: ['Star Auction', 'L\'étoile aux enchères'], text: ['One star for sale. **The highest bid nobody else made** takes it.', 'Une étoile à vendre. **La plus grosse mise que personne d\'autre n\'a faite** l\'emporte.'], run: auction },
  trivia: { icon: '🧠', title: ['The Big Quiz', 'Le grand quiz'], text: ['Five questions: films, music, sport, internet. **A sip for each miss.**', 'Cinq questions : films, musique, sport, internet. **Une gorgée par erreur.**'], min: 1, run: trivia },
  likely: { icon: '🗳️', title: ['Who\'s Most Likely To…', 'Qui serait capable de…'], text: ['Vote for a player. **A point if you think like the crowd.** The chosen one drinks 2.', 'Vote pour quelqu\'un. **Un point si tu penses comme la majorité.** Qui est désigné boit 2.'], min: 3, run: likely },
  toast: { icon: '🥂', title: ['Cheers!', 'Tchin !'], text: ['Find someone to clink with. **You both have to pick each other.**', 'Trouve avec qui trinquer. **Il faut vous choisir tous les deux.**'], min: 3, run: toast },
  never: { icon: '🙊', title: ['Never Have I Ever', 'Je n\'ai jamais'], text: ['Three confessions. **If you\'ve done it, drink 2.**', 'Trois confessions. **Si tu l\'as fait, tu bois 2.**'], run: never },
  word: { icon: '💣', title: ['The Trapped Bauble', 'La boule piégée'], text: ['When it lands on your phone, **say a word from the category and tap Pass.** Holding it when it blows: 4 sips and you\'re out.', 'Quand elle arrive sur ton téléphone, **dis un mot de la catégorie et tape Passe.** Si elle explose chez toi : 4 gorgées et tu sors.'], run: bomb },
  compass: { icon: '🧭', title: ['The Compass', 'La boussole'], text: ['Your phone is a needle. **Point it at the TV to start**, then do what the screen says, without talking.', 'Ton téléphone, c\'est l\'aiguille. **Pointe-le vers la télé au départ**, puis suis la consigne, sans parler.'], min: 3, run: compass },
  tug: { icon: '🪢', title: ['Tug of War', 'Tir à la corde'], text: ['Hold to gather strength, **let go when it\'s full.** Half the team at the same moment pulls twice as hard.', 'Reste appuyé pour prendre de l\'élan, **lâche quand c\'est plein.** La moitié de l\'équipe en même temps, ça tire deux fois plus fort.'], min: 4, run: tug },
  torch: { icon: '🔦', title: ['In the Dark', 'Dans le noir'], text: ['**Your phone is a torch.** Point it at the TV and keep your light on the thing to find.', '**Ton téléphone est une lampe torche.** Vise la télé et garde ta lumière sur l\'objet à trouver.'], run: torch },
  fake: { icon: '🎨', title: ['The Forger', 'Le faussaire'], text: ['Everyone draws the same word, except one person. **Nobody knows who.** Look at the drawings, then vote.', 'Tout le monde dessine le même mot, sauf une personne. **Personne ne sait qui.** Regardez les dessins, puis votez.'], min: 4, run: fake },
  match: { icon: '👯', title: ['Spot the Twin', 'Cherche le double'], text: ['Your card and the one on TV have **exactly one picture in common**. Tap it first. A miss locks your card for a moment.', 'Ta carte et celle de la télé ont **une seule image en commun**. Tape dessus en premier. Une erreur, et ta carte se bloque un instant.'], run: match },
  pose: { icon: '📱', title: ['Do Like the TV', 'Fais comme la télé'], text: ['Hold your phone **like the one on TV** before the time runs out. On a **red** screen, don\'t move. Three lives.', 'Tiens ton téléphone **comme celui de la télé** avant la fin du temps. Si l\'écran est **rouge**, ne bouge surtout pas. Trois vies.'], run: pose },
  pong: { icon: '🏓', title: ['Beer Pong', 'Bière-pong'], text: ['Pull the ball back on your phone, aim, let go: **it lands on the TV.** The golden cup is worth 3.', 'Sur ton téléphone, tire la balle vers toi, vise, lâche : **elle part dans la télé.** Le gobelet doré vaut 3 points.'], run: pong },
  photo: { icon: '📸', title: ['Colour Hunt', 'La chasse aux couleurs'], text: ['The TV asks for a colour. **Find it around you and take its photo.** The closest one wins.', 'La télé demande une couleur. **Trouve-la autour de toi et prends-la en photo.** La plus proche gagne.'], run: photo },
  count: { icon: '🦌', title: ['Count the Reindeer', 'Compte les rennes'], text: ['They cross the screen fast. **Count them**, then type your number.', 'Ils traversent l\'écran à toute vitesse. **Comptez-les**, puis tapez votre nombre.'], run: count },
}

const ARCADE: GroupGame[] = ARENAS.map((a) => ({ icon: a.icon, title: a.title, text: a.text, run: async (ps) => (await a.play(ids(ps))).map(byId) }))
const ZONE_GAMES: Record<ZoneId, string[]> = {
  disco: ['dots', 'pose', 'sides', 'bells', 'minority', 'torch', 'trivia', 'compass'],
  bar: ['toast', 'pong', 'likely', 'fake', 'never', 'word', 'slice', 'tug'],
  arcade: ['snowball', 'match', 'pong', 'torch', 'dots', 'rps', 'count'],
  casino: ['ladder', 'wheel', 'seven', 'auction', 'guess', 'safe', 'match'],
  roller: ['tilt', 'pose', 'mash', 'photo', 'dots', 'tug'],
  rooftop: ['photo', 'fake', 'auction', 'toast', 'sides', 'count', 'trivia', 'compass', 'tilt'],
}
/** A game by its id: a group game, a phone one or a 3D one. */
export const gameById = (id: string): GroupGame | undefined => GAMES[id] ?? ARCADE[ARENAS.findIndex((a) => a.id === id)]
export const gameIds = () => [...Object.keys(GAMES), ...ARENAS.map((a) => a.id)]
let recent: GroupGame[] = []
/** What the playtest forces next: game ids, an event, a tile. Empty in a real game. */
export const force = { games: [] as string[], events: [] as string[], tile: '' }

/** A game of the district (3D ones in the arcade once they exist), or any of them; not one of the last few played. */
export function pickGame(zone?: ZoneId | null): GroupGame {
  const forced = force.games.shift()
  if (forced) return gameById(forced)!
  const list = zone === 'arcade' && ARCADE.length ? ARCADE : (zone ? ZONE_GAMES[zone] : Object.keys(GAMES)).map((k) => GAMES[k]).concat(zone ? [] : ARCADE)
  const ok = list.filter((g) => game.players.length >= (g.min ?? 2))
  const fresh = ok.filter((g) => !recent.includes(g))
  const g = C.rand(fresh.length ? fresh : ok)
  recent = [g, ...recent].slice(0, 7)
  return g
}

/** Announces a game, plays it with everyone and pays: gifts for the first three (GAME_PRIZE, doubled by `gifts()` in the last
 *  round), the last drinks 3. Returns the winner. */
export async function groupGame(g: GroupGame, who?: Player, sub = tileName('game'), times = 1) {
  scene.focus = null
  const pay = GAME_PRIZE.map((n) => n * times)
  const prize = g === GAMES.never || g === GAMES.auction ? '' : `\n${tx('Winner:', 'Pour qui gagne :')} **+${game.mood === 'fever' ? pay[0] * 2 : pay[0]} 🎁**`
  await announce({ title: tr(g.title), body: tr(g.text) + prize, icon: g.icon, tone: 'party', sub, who })
  const order = await g.run(C.shuffle([...game.players]))
  ui.panel = null
  await flush()
  if (!order) return
  const [first] = order
  first.wins++
  // The last one drinks instead of being paid.
  order.slice(0, Math.max(1, order.length - 1)).forEach((p, i) => pay[i] && gifts(p, pay[i]))
  if (order.length > 1) drink(order.at(-1)!, 3)
  scene.focus = first.id
  await flush(tx(`${first.name} wins!`, `${first.name} gagne !`), '🏆')
  scene.focus = null
  return first
}
