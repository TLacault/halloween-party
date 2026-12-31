// The games that need the TV and every phone at once: the phone is a torch, a card, a camera… and the big screen shows
// what everybody does, live. Same contract as games.ts: each returns its ranking, best first.
import type { Player } from './rules'
import type { Ask, PhoneGame } from './protocol'
import { ui, scene, type Panel, type Stage } from './state.svelte'
import { ask, cancel } from './phones.svelte'
import { CUPS, MATCH, POSE_GAP, THINGS, cues, deal, inCup, landing, shuffle } from '../phone/games/logic'
import { sfx, setTension } from './audio'
import { tr, tx } from './settings.svelte'
import { calm, drink, flush, sleep } from './stage'
import { GAMES, poll, points, ranking, reveal, score } from './games'
import * as C from './content'

/** Time to read, and to find the button that turns the sensors on. */
const WAIT = 7000
const ids = (ps: Player[]) => ps.map((p) => p.id)
type Crowd = Extract<Panel, { kind: 'crowd' }>

/**
 * Puts the game on the TV and on every phone, then waits for everyone, for `stop`, or for the time to run out.
 * `tick` runs 20 times a second while it lasts. The panel stays up: the caller shows its result, then closes it.
 */
async function together<K extends Stage['type']>(id: string, game: PhoneGame, ps: Player[], o: {
  stage: Extract<Stage, { type: K }> & { type: K }; ms: number; seed?: number; body?: string; wait?: number
  /** Left for what the phones still have to send once their time is up. */ late?: number
  each?: (p: Player, i: number) => Partial<Extract<Ask, { kind: 'game' }>>
  live?: (p: Player, v: number, c: Crowd & { stage: Extract<Stage, { type: K }> }) => void
  answer?: (p: Player, v: number | string | null, c: Crowd & { stage: Extract<Stage, { type: K }> }) => void
  tick?: (t: number, dt: number, c: Crowd & { stage: Extract<Stage, { type: K }> }) => void
  stop?: Promise<unknown>
}) {
  await flush()
  const { icon, title, text } = GAMES[id]
  const wait = o.wait ?? WAIT
  ui.panel = { kind: 'crowd', title: tr(title), body: tr(text), icon: tr(icon), start: performance.now() + wait, ms: o.ms, ids: ids(ps), points: Object.fromEntries(ps.map((p) => [p.id, 0])), out: [], stage: o.stage }
  const c = ui.panel as Crowd & { stage: Extract<Stage, { type: K }> }
  scene.focus = null
  setTension(true, 120)
  const gong = setTimeout(() => (sfx.gong(), o.body && (c.body = o.body)), wait)
  let last = performance.now()
  const clock = setInterval(() => {
    const now = performance.now()
    if (now > c.start && now < c.start + o.ms) o.tick?.(now - c.start, now - last, c)
    last = now
  }, 50)
  const seed = o.seed ?? Math.random()
  const all = Promise.all(ps.map(async (p, i) => {
    const v = await ask(p.id, { kind: 'game', game, title: tr(title), text: tr(text), icon: tr(icon), duration: o.ms, seed, wait, ...o.each?.(p, i) }, wait + o.ms + (o.late ?? 700), (v) => performance.now() > c.start && o.live?.(p, v, c))
    if (ui.panel === c) o.answer?.(p, v, c)
  }))
  await Promise.race([all, o.stop, sleep(wait + o.ms + (o.late ?? 700))].filter(Boolean))
  clearTimeout(gong)
  clearInterval(clock)
  ps.forEach((p) => cancel(p.id))
  calm()
  return c
}
/** Leaves the result on screen for a moment, then takes it away. */
async function close(ms: number) {
  await sleep(ms)
  ui.panel = null
}

// ─── In the dark: every phone is a torch pointed at the TV ───
const TORCH_MS = 60000, TARGETS = 7
/** Ms of light on it that make a find, and how near counts (in heights of the screen). */
const HOLD = 650, NEAR = 0.13
export const WIDE = 2.1
export async function torch(ps: Player[]) {
  const spots = shuffle(Array.from({ length: 28 }, (_, k) => ({ x: ((k % 7) + 0.5) / 7, y: (Math.floor(k / 7) + 0.5) / 4 })), Math.random)
  const icons = shuffle([...THINGS], Math.random)
  const things = spots.map((s, k) => ({ icon: icons[k], x: s.x + (Math.random() - 0.5) * 0.06, y: s.y + (Math.random() - 0.5) * 0.09 }))
  const hold: Record<string, number> = {}
  let since = 0 // when the first one found it
  let next = 0 // when the next target comes
  let end = () => {}
  const stop = new Promise<void>((r) => (end = r))
  const c = await together('torch', 'torch', ps, {
    ms: TORCH_MS, stop, stage: { type: 'torch', things, target: 0, lights: {}, found: [], show: false },
    live: (p, v, c) => (c.stage.lights[p.id] = { x: Math.min(1, Math.floor(v / 1000) / 999), y: (v % 1000) / 999 }),
    tick(t, dt, c) {
      const s = c.stage
      if (s.show) {
        if (t < next) return
        if (s.target + 1 === TARGETS) return end()
        for (const k in hold) hold[k] = 0
        return void Object.assign(s, { target: s.target + 1, found: [], show: false })
      }
      const at = s.things[s.target]
      for (const p of ps) {
        const l = s.lights[p.id]
        if (!l || s.found.includes(p.id)) continue
        hold[p.id] = Math.hypot((l.x - at.x) * WIDE, l.y - at.y) < NEAR ? (hold[p.id] ?? 0) + dt : 0
        if (hold[p.id] < HOLD) continue
        if (!s.found.length) since = t
        c.points[p.id] += 3 - s.found.length
        s.found.push(p.id)
        sfx.tick(true)
      }
      // The first three score; the others have a few seconds to follow the light.
      if (s.found.length >= Math.min(3, ps.length) || (s.found.length && t - since > 4000)) (s.show = true), (next = t + 1800), sfx.good()
    },
  })
  await close(1500)
  return ranking(ps, c.points)
}

// ─── The forger: one drawing doesn't belong ───
const nextWord = C.deck(C.WORDS)
export const fake = (ps: Player[]) =>
  points(ps, 2, async (pts, n) => {
    const pair = nextWord()
    const [word, other] = Math.random() < 0.5 ? pair : [pair[1], pair[0]]
    const forger = C.rand(ps)
    const drawn: Record<string, string> = {}
    await together('fake', 'draw', ps, {
      ms: 35000, late: 1500, wait: n === 1 ? 8000 : 4000, stage: { type: 'draw', done: [] },
      each: (p) => ({ text: tx(`Draw **${tr(p === forger ? other : word)}**. Show nobody.`, `Dessine **${tr(p === forger ? other : word)}**. Ne montre à personne.`) }),
      answer: (p, v, c) => ((drawn[p.id] = typeof v === 'string' ? v : ''), c.stage.done.push(p.id)),
    })
    const picks = await poll({
      title: tr(GAMES.fake.title), icon: '🎨', ms: 25000, points: pts, options: ps.map((p) => ({ label: p.name, pid: p.id, draw: drawn[p.id] ?? '' })),
      body: tx('**Who drew something else?**\nIt could be you: nobody was told.', '**Qui a dessiné autre chose ?**\nC\'est peut-être toi : personne n\'a été prévenu.'),
    }, ps)
    const right = ps.indexOf(forger)
    const votes = ps.map((_, k) => ps.filter((p) => picks[p.id] === k).length)
    const caught = votes[right] > 0 && votes[right] === Math.max(...votes)
    for (const p of ps) if (p !== forger && picks[p.id] === right) score(pts, p, 2)
    if (!caught) score(pts, forger, 3)
    const panel = ui.panel as Extract<Panel, { kind: 'poll' }>
    panel.body = tx(`The word was **${tr(word)}**. ${forger.name} had **${tr(other)}**.\n${caught ? 'Caught!' : 'And got away with it: 3 points.'}`, `Le mot, c\'était **${tr(word)}**. ${forger.name} avait **${tr(other)}**.\n${caught ? 'Démasqué !' : 'Et c\'est passé inaperçu : 3 points.'}`)
    await reveal([right], [], 5500)
    if (caught) drink(forger, 2)
  })

// ─── Spot the twin ───
export async function match(ps: Player[]) {
  const seed = Math.random()
  const { tv, hands } = deal(ps.length, seed)
  const ROUND = MATCH.open + MATCH.show
  const c = await together('match', 'match', ps, {
    ms: ROUND * MATCH.rounds, seed, stage: { type: 'match', cards: tv, round: 0, good: [] },
    each: (_, i) => ({ data: hands[i] }),
    // The phone says which round it solved.
    live(p, v, c) {
      const s = c.stage
      if (v !== s.round + 1 || s.good.includes(p.id)) return
      c.points[p.id] += [3, 2][s.good.length] ?? 1
      s.good.push(p.id)
      sfx.tick(true)
    },
    tick(t, _, c) {
      const n = Math.floor(t / ROUND)
      if (n !== c.stage.round && n < MATCH.rounds) Object.assign(c.stage, { round: n, good: [] }), sfx.whoosh()
    },
  })
  await close(800)
  return ranking(ps, c.points)
}

// ─── Do like the TV ───
export async function pose(ps: Player[]) {
  const seed = Math.random()
  const list = cues(seed)
  const end = list.at(-1)!
  const c = await together('pose', 'pose', ps, {
    ms: end.at + end.ms + POSE_GAP, seed, stage: { type: 'pose', cues: list, lives: Object.fromEntries(ps.map((p) => [p.id, 3])) },
    live(p, v, c) {
      const lives = Math.max(0, Math.min(3, v % 10))
      if (lives < c.stage.lives[p.id]) sfx.bad()
      c.stage.lives[p.id] = lives
      c.points[p.id] = Math.floor(v / 10)
      if (!lives && !c.out.includes(p.id)) c.out.push(p.id)
    },
  })
  await close(2500)
  return ranking(ps, Object.fromEntries(ps.map((p) => [p.id, c.points[p.id] * 10 + c.stage.lives[p.id]])))
}

// ─── Beer pong ───
/** How long a ball flies, and how long a cup stays down. */
export const FLY = 750
export const BACK = 2600
export async function pong(ps: Player[]) {
  const lanes = Object.fromEntries(ps.map((p, i) => [p.id, ps.length > 1 ? -0.75 + (1.5 * i) / (ps.length - 1) : 0]))
  const thrown: Record<string, number> = {}
  let ball = 0
  let golden = 0
  const c = await together('pong', 'pong', ps, {
    ms: 45000, stage: { type: 'pong', gone: CUPS.map(() => -1e5), gold: 5, lanes, balls: [] },
    live(p, v, c) {
      const s = c.stage
      const now = performance.now()
      if (now - (thrown[p.id] ?? 0) < 900) return
      thrown[p.id] = now
      const b = landing(lanes[p.id], (Math.floor(v / 1000) / 500 - 1) * 1.2, (v % 1000) / 999)
      const t = now + FLY - c.start
      s.balls = [...s.balls.filter((o) => now - o.at < FLY + 500), { id: ++ball, pid: p.id, ...b, at: now, hit: false }]
      const mine = s.balls.at(-1)!
      setTimeout(() => {
        if (ui.panel !== c) return
        const k = CUPS.findIndex((cup, i) => performance.now() - s.gone[i] > BACK && inCup(cup, b, t))
        if (k < 0) return
        s.gone[k] = performance.now()
        mine.hit = true
        c.points[p.id] += k === s.gold ? 3 : 1
        k === s.gold ? sfx.good() : sfx.tick(true)
        if (k === s.gold) (s.gold = C.randInt(0, CUPS.length - 1)), (golden = t)
      }, FLY)
    },
    tick: (t, _, c) => void (t - golden > 6000 && ((c.stage.gold = C.randInt(0, CUPS.length - 1)), (golden = t))),
  })
  await sleep(FLY)
  await close(1800)
  return ranking(ps, c.points)
}

// ─── Colour hunt ───
export async function photo(ps: Player[]) {
  const { hue, name } = C.rand(C.HUES)
  const body = tx(`Find something **${tr(name)}** and take its photo.`, `Trouve **${tr(name)}** et prends-le en photo.`)
  const c = await together('photo', 'photo', ps, {
    ms: 45000, late: 5000, stage: { type: 'photo', hue, name: tr(name), shots: [], done: false },
    body,
    each: () => ({ data: [hue], text: body }),
    answer(p, v, c) {
      if (typeof v !== 'string') return void c.out.push(p.id)
      const at = v.indexOf('|')
      const s = Math.min(100, +v.slice(0, at))
      c.stage.shots.push({ pid: p.id, src: v.slice(at + 1), score: s })
      sfx.tick(true)
    },
  })
  c.stage.shots.sort((a, b) => b.score - a.score)
  c.stage.done = true
  for (const s of c.stage.shots) c.points[s.pid] = s.score
  c.stage.shots.length ? sfx.good() : sfx.bad()
  await close(7000)
  return c.stage.shots.length ? ranking(ps, c.points) : null
}
