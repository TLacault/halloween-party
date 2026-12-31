// The game's side of the phones. Every phone gets a "view" (who it is, its stats, and the one
// question it must answer right now, if any), rebuilt from the game state whenever it changes.
// The director asks questions with ask()/askAll() and awaits the answers.
import { boardFree, game, lobby, byId, current, crews, loadSave, scene, AVATARS, COLORS } from './state.svelte'
import { crew, ranking, teamOf, teamRanking, teamScore } from './rules'
import { MAX_PLAYERS, sameName, tooClose, type Ask, type Face, type FromPhone, type Launch, type Prompt, type ToPhone, type View } from './protocol'
import { admin, minutes, onAdmin, rounds } from './admin.svelte'
import { settings, tr } from './settings.svelte'
import { I, THEME } from './theme'
import { ITEMS } from './content'
import { portraits } from '../scene/portraits.svelte'
import { onButton } from './input'
import { sfx } from './audio'
import { HW } from './theme'

export const phones = $state({ online: {} as Record<string, boolean>, url: '' })
/** Players the game is waiting on right now (the screen warns when one of them is offline). */
export const waitingOn = $state<Record<string, number>>({})
/** The question each phone shows, by player id. */
export const prompts: Record<string, Prompt> = $state({})

/** What the admin can launch. The director fills it in (it knows the games; this file must not import them). */
export const catalog = { list: (): { games: Launch[]; events: Launch[] } => ({ games: [], events: [] }) }
function adminView(): View['admin'] {
  const { games, events } = game.started && !game.over ? catalog.list() : { games: [], events: [] }
  const r = game.started ? game.rounds : rounds()
  return {
    canStart: admin.canStart,
    rounds: r,
    minutes: minutes(r),
    who: game.started ? undefined : lobby.players.map(({ id, name, color, ready }) => ({ name, color, ready, on: phones.online[id] !== false })),
    saved: game.started ? undefined : loadSave()?.round,
    waiting: game.players.filter((p) => waitingOn[p.id]).map((p) => p.name),
    games,
    events,
    queue: admin.queue.map((q) => (q.kind === 'game' ? games : events).find((l) => l.id === q.id)).filter((l) => !!l),
  }
}

let ws: WebSocket | null = null
const send = (to: string, msg: ToPhone) => ws?.readyState === 1 && ws.send(JSON.stringify({ ...msg, to }))
const sent: Record<string, string> = {}

type Answer = number | string | null
const waiting = new Map<number, { pid: string; ask: Ask; done: (v: Answer) => void }>()
const liveFns = new Map<number, (pid: string, v: number, label?: string) => void>()
let seq = Date.now() % 100000

/**
 * Shows `a` on one phone and resolves with the answer: an option index, a player id, a number, or a
 * minigame result. Resolves null on timeout (ms, 0 = never). A on the laptop answers for any stuck
 * phone with the first sensible option.
 */
export function ask(pid: string, a: Ask, timeout = 0, onLive?: (v: number, label?: string) => void): Promise<Answer> {
  const id = ++seq
  prompts[pid] = { ...a, id }
  if (onLive) liveFns.set(id, (_p, v, l) => onLive(v, l))
  waitingOn[pid] = (waitingOn[pid] ?? 0) + 1
  return new Promise((resolve) => {
    let t = 0
    const done = (v: Answer) => {
      if (!waiting.has(id)) return
      waiting.delete(id)
      if (--waitingOn[pid] <= 0) delete waitingOn[pid]
      liveFns.delete(id)
      clearTimeout(t)
      if (prompts[pid]?.id === id) delete prompts[pid]
      resolve(v)
    }
    waiting.set(id, { pid, ask: a, done })
    if (timeout) t = setTimeout(() => done(null), timeout)
    // A phone gone for 15 seconds doesn't hold the table up: the question answers itself.
    let gone = 0
    if (!timeout) t = setInterval(() => (gone = phones.online[pid] ? 0 : gone + 1) >= 3 && done(fallback(a) ?? null), 5000)
  })
}

/** Drops whatever a phone is being asked (resolves it null). */
export const cancel = (pid: string) => {
  for (const w of waiting.values()) if (w.pid === pid) w.done(null)
}

/** Live answers of the poll on screen, by player id. Everyone sees them. */
export const polls = $state({ picks: {} as Record<string, number>, out: [] as string[] })
/**
 * Asks the same question to several phones and leaves it open until the countdown ends: answers show live (`polls.picks`)
 * and can be changed. Resolves with the last answer of each player (missing = never answered).
 */
export async function askPoll(pids: string[], a: Omit<Extract<Ask, { kind: 'poll' }>, 'kind'>, out: string[] = []) {
  polls.picks = {}
  polls.out = out
  await Promise.all(pids.map((pid) => ask(pid, { ...a, kind: 'poll' }, a.ms, (v) => a.options[v] && !a.options[v].off && (polls.picks[pid] = v))))
  return { ...polls.picks }
}

/** What each phone's joystick reads right now, for the 3D games. Plain object: read it every frame. */
export type Pad = { x: number; y: number; a: boolean; /** Button presses so far. */ taps: number }
export const pads: Record<string, Pad> = {}
/** Turns phones into gamepads for `ms` (or until `cancel(pid)`). */
export function askPad(pids: string[], a: Omit<Extract<Ask, { kind: 'pad' }>, 'kind'>) {
  for (const pid of pids) pads[pid] = { x: 0, y: 0, a: false, taps: 0 }
  return Promise.all(pids.map((pid) => ask(pid, { ...a, kind: 'pad' }, a.ms)))
}

/** Phones are a trust boundary: only accept answers that fit the question. */
function valid(a: Ask, v: unknown): Answer | undefined {
  if (a.kind === 'ok') return 1
  if (a.kind === 'choice') return Number.isInteger(v) && a.options[v as number] && !a.options[v as number].off ? (v as number) : undefined
  if (a.kind === 'player') return typeof v === 'string' && a.ids.includes(v) ? v : undefined
  if (a.kind === 'poll' || a.kind === 'pad') return undefined // these end on their own countdown
  // A drawing (points) and a photo (its score, then a small JPEG) are the only texts a game sends back.
  if (a.kind === 'game' && a.game === 'draw' && typeof v === 'string') return v.length < 9000 && /^[\d,; ]*$/.test(v) ? v : undefined
  if (a.kind === 'game' && a.game === 'photo' && typeof v === 'string') return v.length < 80000 && /^\d{1,3}\|data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : undefined
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
  if (a.kind === 'number') return Math.round(Math.min(a.max, Math.max(a.min, v)))
  return v
}

/** What a stuck question resolves to when the host presses A on the laptop. */
function fallback(a: Ask): Answer | undefined {
  if (a.kind === 'ok') return 1
  if (a.kind === 'choice') return Math.max(0, a.options.findIndex((o) => !o.off))
  if (a.kind === 'player') return a.ids[0]
  if (a.kind === 'number') return a.min
  return undefined // minigames end on their own timeout
}

const face = (p: { id: string; name: string; color: string; avatar: string }): Face => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar })

function viewFor(pid: string): View {
  const base = { lang: settings.lang, theme: THEME, icons: { gift: I.gift, star: I.star, ride: I.ride }, admin: admin.online[pid] ? adminView() : undefined } as const
  if (!game.started) {
    const me = lobby.players.find((e) => e.id === pid)
    return {
      ...base,
      phase: 'lobby',
      lobby: {
        me: me && { ...face(me), ready: me.ready },
        avatars: AVATARS,
        colors: COLORS,
        taken: lobby.players.filter((e) => e.id !== pid).map(({ id, color, name, avatar }) => ({ color, name, avatar, off: phones.online[id] === false || undefined })),
        full: !me && lobby.players.length >= MAX_PLAYERS,
        count: lobby.players.filter((e) => e.ready).length,
      },
    }
  }
  const p = game.players.find((x) => x.id === pid)
  // Not in this game: it may be a player whose phone died. They can take back any player who is offline.
  if (!p) return { ...base, phase: 'full', players: game.players.filter((x) => !phones.online[x.id]).map(face) }
  const t = teamOf(game, p.id)
  const d = current()
  const s = teamScore(game, t)
  return {
    ...base,
    phase: 'game',
    me: {
      ...face(p),
      stars: p.stars, gifts: p.gifts, sips: p.sips, shots: p.shots, bottoms: p.bottoms,
      items: p.items.map((k) => ({ icon: ITEMS[k].icon, name: tr(ITEMS[k].name), text: tr(ITEMS[k].text) })),
      effects: p.effects.map((e) => e.label ?? '').filter(Boolean),
      rank: ranking(game.players).indexOf(p) + 1,
    },
    crew: crews() ? { name: t.name, members: crew(game, t).map(face), stars: s.stars, gifts: s.gifts, rank: teamRanking(game).indexOf(t) + 1, teams: game.teams.length } : undefined,
    players: game.players.map(face),
    driver: d && face(d),
    round: Math.min(game.round, game.rounds),
    rounds: game.rounds,
    wide: boardFree() ? !!scene.wide : undefined,
    poll: prompts[pid]?.kind === 'poll' ? { picks: { ...polls.picks }, out: [...polls.out] } : undefined,
    prompt: prompts[pid] && JSON.parse(JSON.stringify(prompts[pid])),
  }
}

/** Phones whose last name + character pair was refused because someone has it (they see it coming from `lobby.taken`). */
const clashes: Record<string, boolean> = {}

const WIDE_MS = 8000
let wideAt = -1e4
let wideOff = 0
/** Anyone in the game steps the camera back to the whole board, for a few seconds or until the next tap. */
function wide(id: string) {
  // Two people tapping at once want the same thing.
  if (!boardFree() || !game.players.some((p) => p.id === id) || performance.now() - wideAt < 800) return
  wideAt = performance.now()
  clearTimeout(wideOff)
  scene.wide = scene.wide ? null : id
  if (scene.wide) wideOff = setTimeout(() => (scene.wide = null), WIDE_MS) as unknown as number
  sfx.whoosh()
}

function onMessage(m: FromPhone & { from: string }) {
  const id = m.from
  if (m.t === 'hello') {
    // A (re)connected phone has lost everything: send it all now, whatever the cache says.
    phones.online[id] = true
    if (m.admin) admin.online[id] = true
    else if (m.admin === false) delete admin.online[id] // only the relay says which page it is
    if (Object.keys(portraits).length) send(id, { t: 'portraits', map: { ...portraits } })
    sent[id] = JSON.stringify(viewFor(id))
    send(id, { t: 'view', view: JSON.parse(sent[id]) })
  } else if (m.t === 'bye') {
    phones.online[id] = false
    if (id in admin.online) admin.online[id] = false
  } else if (m.t === 'admin') {
    if (admin.online[id]) onAdmin(m)
  }
  else if (m.t === 'join') {
    if (game.started) return
    const name = String(m.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 14)
    const avatar = AVATARS.includes(m.avatar) ? m.avatar : AVATARS[0]
    // Two players can share a name or a character, not both. A twin whose phone is gone is most likely the same person
    // on a new page (the camera app's browser, then Safari): the new one takes the place.
    const twin = name ? lobby.players.find((x) => x.id !== id && x.avatar === avatar && sameName(x.name, name)) : undefined
    const e = lobby.players.find((x) => x.id === id)
    clashes[id] = !!twin && phones.online[twin.id] !== false
    if (clashes[id]) return void (e && (e.ready = false))
    if (twin) lobby.players = lobby.players.filter((x) => x !== twin)
    // Any colour goes, the presets or the phone's own picker, if you can tell it from everybody else's.
    const free = (c: string) => !lobby.players.some((x) => x.id !== id && tooClose(x.color, c))
    const wanted = String(m.color).toLowerCase()
    const color = /^#[0-9a-f]{6}$/.test(wanted) && free(wanted) ? wanted : (e?.color ?? COLORS.find(free) ?? COLORS[0])
    if (e) Object.assign(e, { name, avatar, color }, name ? {} : { ready: false })
    else if (lobby.players.length < MAX_PLAYERS) {
      lobby.players.push({ key: seq++, id, name, avatar, color, born: performance.now(), ready: false })
      HW ? sfx.thunder() : sfx.good()
    }
  } else if (m.t === 'ready') {
    const e = lobby.players.find((x) => x.id === id)
    if (e && !game.started) (e.ready = !!m.on && !!e.name && !clashes[id]), e.ready && sfx.bell()
  } else if (m.t === 'answer') {
    const w = waiting.get(m.q)
    if (!w || w.pid !== id) return
    const v = valid(w.ask, m.v)
    if (v !== undefined) w.done(v)
  } else if (m.t === 'live') {
    if (waiting.get(m.q)?.pid === id && typeof m.v === 'number' && Number.isFinite(m.v)) liveFns.get(m.q)?.(id, m.v, typeof m.label === 'string' ? m.label.slice(0, 20) : undefined)
  } else if (m.t === 'wide') wide(id)
  else if (m.t === 'pad') {
    const p = pads[id]
    if (!p || waiting.get(m.q)?.pid !== id) return
    const axis = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0)
    if (m.a && !p.a) p.taps++
    Object.assign(p, { x: axis(m.x), y: axis(m.y), a: !!m.a })
  }
}

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  ws.onmessage = (e) => {
    try {
      onMessage(JSON.parse(e.data))
    } catch {}
  }
  ws.onclose = () => {
    for (const k in phones.online) phones.online[k] = false
    setTimeout(connect, 1000)
  }
}

export function installPhones() {
  connect()
  fetch('/api/lan')
    .then((r) => r.json())
    .then(({ ip, url }) => (phones.url = url ? `${url.replace(/\/$/, '')}/phone.html` : `http://${ip}:${location.port || 80}/phone.html`))
    .catch(() => (phones.url = `${location.origin}/phone.html`))
  onButton((b) => {
    if (b !== 'A') return
    for (const w of [...waiting.values()]) {
      const v = fallback(w.ask)
      if (v !== undefined) w.done(v)
    }
  })
  $effect.root(() => {
    $effect(() => {
      for (const id of Object.keys(phones.online)) {
        if (!phones.online[id]) continue
        const json = JSON.stringify(viewFor(id))
        if (sent[id] === json) continue
        sent[id] = json
        send(id, { t: 'view', view: JSON.parse(json) })
      }
    })
    $effect(() => {
      if (Object.keys(portraits).length === AVATARS.length) send('*', { t: 'portraits', map: { ...portraits } })
    })
  })
}
