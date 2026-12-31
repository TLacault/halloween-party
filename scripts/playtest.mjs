// Plays the game alone: its own dev server, headless Chrome on the real GPU, and fake phones that answer everything.
// node scripts/playtest.mjs --out /tmp/run [--port 5199] [--players 4] [--theme disco] [--rounds 8]
//   [--secs 40] [--every 10] [--speed 3] [--gfx medium] [--size 1920x1080] [--tutorial watch|skip] [--eval "js run once the game has started"] [--lobby] [--arena sumo,floor,…]
//   [--force ladder,rps] [--event raffle] [--tile jackpot] [--crew 2] (what comes first, and crews of 2)
//   [--reload 40] (the TV tab reloads after 40 s and the game is resumed)
//   [--wide] (the second bot asks for the whole board every 12 s)
//   [--admin] (the first bot is on /admin.html) [--phone] (the last player is the real phone page, played by keyboard and random taps, shown at 390x844)
// Screenshots land in --out; page errors and stalls are printed. window.mc = { game, ui, scene, … } in dev.
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
import WebSocket from 'ws'
import puppeteer from 'puppeteer-core'
import { MATCH, cues } from '../src/phone/games/logic.ts'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1]?.startsWith('--') ?? true) ? true : process.argv[i + 1] }
const port = +arg('port', 5199), players = +arg('players', 4), secs = +arg('secs', 40), every = +arg('every', 10), speed = +arg('speed', 1)
const out = arg('out', '/tmp/playtest'), [W, H] = String(arg('size', '1920x1080')).split('x').map(Number)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const any = (a) => a[Math.floor(Math.random() * a.length)]
mkdirSync(out, { recursive: true })

const server = await createServer({ server: { port, strictPort: true, hmr: false }, logLevel: 'error' })
await server.listen()

const seen = {}, tutorial = arg('tutorial', '') // watch: no phone touches the tutorial · skip: the first phone skips it
const bots = []
function bot(i, colors) {
  const ws = new WebSocket(`ws://localhost:${port}/ws?id=bot${i}${arg('admin', false) && !i ? '&admin=1' : ''}`)
  const say = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o))
  let last = 0, pad
  bots[i] = { say }
  ws.on('open', () => say({ t: 'hello' }))
  if (arg('wide', false) && i === 1) setInterval(() => say({ t: 'wide' }), 12000 / speed)
  ws.on('message', async (raw) => {
    const { view: v } = JSON.parse(raw)
    if (!v) return
    if (v.phase === 'lobby' && !v.lobby.me) {
      say({ t: 'join', name: ['Alix', 'Sam', 'Lou', 'Noa', 'Max', 'Jo', 'Eden', 'Kim', 'Ange', 'Cleo', 'Maximilienne', 'Tim', 'Mateo', 'Inès', 'Zoé', 'Hugo'][i], avatar: v.lobby.avatars[i % v.lobby.avatars.length], color: v.lobby.colors[i] })
      await sleep(200)
      say({ t: 'ready', on: true })
    }
    const p = v.prompt
    if (p?.icon === '🎓' && (tutorial !== 'skip' || i)) return
    if (p?.id !== last) clearInterval(pad)
    if (!p || p.id === last) return
    last = p.id
    seen[p.kind + (p.game ? ':' + p.game : '')] = (seen[p.kind + (p.game ? ':' + p.game : '')] ?? 0) + 1
    if (p.icon === '🎓') return void setTimeout(() => say({ t: 'answer', q: p.id, v: 1 }), 5000)
    const ok = (p.options ?? []).map((o, k) => (o.off ? -1 : k)).filter((k) => k >= 0)
    if (p.kind === 'poll') for (let n = 0; n < 3; n++) await sleep((400 + Math.random() * 900) / speed), say({ t: 'live', q: p.id, v: any(ok) })
    else if (p.kind === 'pad') pad = setInterval(() => say({ t: 'pad', q: p.id, x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, a: Math.random() < 0.3 }), 150)
    else if (['torch', 'match', 'pose', 'pong', 'draw', 'photo'].includes(p.game)) together(p, i)
    else if (p.game === 'compass' || p.game === 'tug') {
      // A needle that wanders, or a pull now and then; the host ends both.
      let sum = Math.random() * 360
      pad = setInterval(() => say({ t: 'live', q: p.id, v: p.game === 'tug' ? (sum += Math.random() * 100) : (sum = (sum + Math.random() * 24 + 348) % 360) }), (p.game === 'tug' ? 1400 : 200) / speed)
    } else {
      await sleep((500 + Math.random() * 500) / speed)
      say({ t: 'answer', q: p.id, v: { ok: 1, choice: ok.find((k) => /^(l'acheter|buy)/i.test(p.options[k].label)) ?? any(ok), player: any(p.ids ?? [0]), number: p.min + Math.floor(Math.random() * (p.max - p.min + 1)) }[p.kind] ?? Math.round(Math.random() * 30) })
    }
  })
}

// The games played on the TV by everyone: some good, some bad, always on time.
function together(p, i) {
  const at = (ms, f) => setTimeout(f, (p.wait + ms) / speed)
  const live = (v) => bots[i].say({ t: 'live', q: p.id, v }), answer = (v) => bots[i].say({ t: 'answer', q: p.id, v })
  if (p.game === 'torch') for (let t = 0; t < p.duration; t += 100) at(t, () => { const a = i + t * (0.0002 + i * 0.00002); live(Math.round((0.5 + Math.cos(a * 1.7) * 0.45) * 999) * 1000 + Math.round((0.5 + Math.sin(a) * 0.42) * 999)) })
  if (p.game === 'match') for (let k = 0; k < MATCH.rounds; k++) Math.random() < 0.7 && at(k * (MATCH.open + MATCH.show) + 1200 + Math.random() * 5000, () => live(k + 1))
  if (p.game === 'pong') for (let t = Math.random() * 2000; t < p.duration; t += 1600 + Math.random() * 1500) at(t, () => { const x0 = players > 1 ? -0.75 + (1.5 * i) / (players - 1) : 0, w = 0.6 + Math.random() * 0.15, a = Math.asin(Math.max(-0.9, Math.min(0.9, (Math.random() * 0.4 - 0.2 - x0) / (w * 1.7)))); live(Math.round((a / 1.2 + 1) * 500) * 1000 + Math.round(w * 999)) })
  if (p.game === 'pose') {
    let good = 0, lives = 3
    const list = cues(p.seed)
    list.forEach((c, k) => at(c.at + c.ms, () => { if (!lives) return; Math.random() < 0.86 ? good++ : lives--; live(good * 10 + lives); if (!lives || k === list.length - 1) answer(good * 10 + lives) }))
  }
  if (p.game === 'draw') at(5000 + Math.random() * 15000, () => answer(Array.from({ length: 5 }, () => Array.from({ length: 12 }, (_, k) => `${Math.round(100 + 80 * Math.cos(k * 0.5 + Math.random()))},${Math.round(100 + 80 * Math.sin(k * 0.5 + Math.random()))}`).join(' ')).join(';')))
  if (p.game === 'photo') i % 5 ? at(6000 + Math.random() * 25000, () => answer(`${Math.floor(Math.random() * 100)}|${JPEG}`)) : at(p.duration, () => answer(0))
}

const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable', protocolTimeout: 120000, args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const JPEG = await b.newPage().then(async (t) => { const r = await t.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 180, 180); g.fillStyle = '#e94'; g.fillRect(40, 50, 90, 70); return c.toDataURL('image/jpeg', 0.7) }); await t.close(); return r })
const bye = async (code) => (await Promise.race([b.close(), sleep(5000)]), process.exit(code))
process.on('SIGTERM', () => bye(1))
process.on('SIGINT', () => bye(1))
const page = await b.newPage()
await page.setViewport({ width: W, height: H })
const errors = new Map()
const err = (m) => errors.set(m, (errors.get(m) ?? 0) + 1)
page.on('pageerror', (e) => err(String(e.stack ?? e).split('\n').slice(0, 3).join(' | ')))
page.on('dialog', (d) => d.accept()) // "Leave this page?" on a reload
page.on('console', (m) => m.type() === 'error' && err(m.text().slice(0, 300)))
const setup = (theme, gfx, speed, tutorial) => {
  const k = 'midnight-crypt-settings'
  localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), edition: 2, theme, gfx, tutorial }))
  if (speed > 1) {
    // Every clock at once, or countdowns and timeouts drift apart.
    const st = window.setTimeout, si = window.setInterval, pn = performance.now.bind(performance)
    window.setTimeout = (f, ms, ...a) => st(f, (ms ?? 0) / speed, ...a)
    window.setInterval = (f, ms, ...a) => si(f, (ms ?? 0) / speed, ...a)
    performance.now = () => pn() * speed
  }
}
const look = [arg('theme', 'disco'), arg('gfx', 'medium'), speed, !!tutorial]
await page.evaluateOnNewDocument(setup, ...look)
let phone
async function openPhone(id) {
  phone = await b.newPage()
  await phone.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => err('phone: ' + String(e.stack ?? e).split('\n').slice(0, 3).join(' | ')))
  await phone.evaluateOnNewDocument(setup, ...look)
  await phone.evaluateOnNewDocument((id) => localStorage.setItem('midnight-phone-id', id), id)
  await phone.goto(`http://localhost:${port}/phone.html`)
  await phone.evaluate((speed) => {
    const key = (key) => dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    const pick = (a) => a[Math.floor(Math.random() * a.length)]
    setInterval(() => {
      const opts = [...document.querySelectorAll('.sheet button:not([disabled])')], num = document.querySelector('.sheet input')
      if (num) (num.value = pick([2, 4, 6]), num.dispatchEvent(new Event('input', { bubbles: true })))
      if (opts.length) pick(opts).click()
      else key(pick([' ', 'ArrowLeft', 'ArrowRight', '1', '2', '3', '4']))
    }, 900 * Math.min(speed, 2))
  }, speed)
  await page.bringToFront()
}
let n = 0
const shot = async (name) => page.screenshot({ path: `${out}/${String(n++).padStart(2, '0')}-${name}.png` })
await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' })
await sleep(4000)
for (let i = 0; i < players; i++) bot(i), await sleep(150)
await sleep(3000)
await shot('lobby')
if (arg('arena', '')) {
  // One 3D game (or one of together.ts) alone: the players of the lobby, no board game running. --arena sumo,floor
  await page.evaluate(() => {
    const { game, lobby } = window.mc
    game.players = lobby.players.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, color: r.color, gifts: 10, stars: 0, items: [], sips: 0, shots: 0, bottoms: 0, given: 0, stolen: 0, wins: 0, effects: [] }))
    game.teams = game.players.map((p, i) => ({ id: String(i), drives: 0, name: p.name, pos: 0, color: p.color, members: [p.id] }))
    game.started = true
  })
  for (const id of arg('arena').split(',')) {
    if (await page.evaluate((id) => id in window.mc.GAMES, id)) {
      const done = page.evaluate((id) => window.mc.GAMES[id].run([...window.mc.game.players]), id)
      let end, k = 0
      done.then((r) => (end = JSON.stringify(r?.flat().map((p) => p.name) ?? r)), (e) => (end = 'CRASHED ' + e))
      while (!end && k++ < 40) await sleep((every * 1000) / speed), await shot(id)
      console.log(id, end ?? 'STALLED')
      continue
    }
    const done = page.evaluate((id) => window.mc.ARENAS.find((a) => a.id === id).play(window.mc.game.players.map((p) => p.id)), id)
    await sleep(4000); await shot(id + '-practice')
    await sleep(5500); await shot(id + '-play')
    const f = await page.evaluate(() => new Promise((r) => { let n = 0, t0 = performance.now(); const k = () => (++n, performance.now() - t0 > 2000 ? r(Math.round(n / 2)) : requestAnimationFrame(k)); k() }))
    await page.evaluate((s) => { const { w } = window.mc.stage; if (w) w.dur = Math.min(w.dur, w.t + s) }, secs)
    await sleep(secs * 1000 + 2500); await shot(id + '-end')
    const end = await Promise.race([done, sleep(8000).then(() => 'STALLED')])
    console.log(id, f + ' fps', JSON.stringify(end))
  }
} else if (!arg('lobby', false)) {
  await page.evaluate(async (games, events, tile, crew) => {
    const { force } = await import('/src/lib/games.ts')
    Object.assign(force, { games, events, tile })
    if (crew) (await import('/src/lib/state.svelte.ts')).lobby.crew = crew
  }, ...['force', 'event'].map((k) => String(arg(k, '')).split(',').filter(Boolean)), arg('tile', ''), +arg('crew', 0))
  await page.click('.start:not([disabled])').catch((e) => err('start button: ' + e.message))
  await sleep(4500)
  if (+arg('rounds', 0)) await page.evaluate((r) => (window.mc.game.rounds = r), +arg('rounds'))
  if (arg('phone', false)) await openPhone(`bot${players - 1}`)
  if (arg('eval', '')) console.log('eval →', JSON.stringify(await page.evaluate(arg('eval'))))
  let prev = '', still = 0
  for (let t = 0; t < secs; t += every) {
    await sleep(every * 1000)
    if (t <= +arg('reload', -1) && t + every > +arg('reload')) {
      await page.reload({ waitUntil: 'load' })
      await sleep(5000)
      await shot('reload')
      await page.keyboard.press('Space')
      await sleep(4000)
    }
    const s = await page.evaluate(() => { const { game: g, ui } = window.mc; return { round: g.round, turn: g.turn, pos: g.teams.map((t) => t.pos), panel: ui.panel?.kind ?? '', title: ui.panel?.title, over: g.over, stars: g.players.map((p) => p.stars), gifts: g.players.map((p) => p.gifts), mood: g.mood } })
    const line = JSON.stringify(s)
    still = line === prev ? still + 1 : 0
    prev = line
    console.log(`${t + every}s ${line}${still > 2 ? '  ← STALLED?' : ''}`)
    await shot(`${s.panel || 'board'}`)
    if (phone) await phone.screenshot({ path: `${out}/${String(n - 1).padStart(2, '0')}-phone.png` })
    if (s.over) break
  }
}
const stars = await page.evaluate(() => window.mc.game.players?.map((p) => p.stars) ?? [])
if (stars.length) console.log(`stars ${stars.join(' ')} · ${(stars.reduce((a, b) => a + b) / stars.length).toFixed(1)} each`)
console.log('prompts answered:', JSON.stringify(seen))
console.log(errors.size ? 'ERRORS\n' + [...errors].map(([m, c]) => `${c}× ${m}`).join('\n') : 'no page errors')
await bye(0)
