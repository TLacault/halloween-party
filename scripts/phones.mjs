// The phone page alone, against a fake game: every question on an iPhone, a small phone and a laptop, then the checks
// that matter (answers, live votes, joystick, keyboard, lost connection, blocked storage).
// node scripts/phones.mjs [--port 5203] [--out /tmp/phones] [--theme disco] [--lang fr] [--built] [--size 390x844] [--only poll | --checks]
import assert from 'node:assert'
import { mkdirSync } from 'node:fs'
import { createServer, preview } from 'vite'
import WebSocket from 'ws'
import puppeteer from 'puppeteer-core'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1]?.startsWith('--') ?? true) ? true : process.argv[i + 1] }
const port = +arg('port', 5203), out = arg('out', '/tmp/phones'), theme = arg('theme', 'disco'), lang = arg('lang', 'fr'), only = arg('only', '')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(out, { recursive: true })
if (arg('built')) await preview({ preview: { port, strictPort: true }, logLevel: 'error' })
else await (await createServer({ server: { port, strictPort: true, hmr: false }, logLevel: 'error' })).listen()

// ─── the fake game ───
const COLORS = ['#ff3b5c', '#ffb000', '#3dff8a', '#00e5ff', '#a35cff', '#ff4fd8', '#ff7a1a', '#c6ff3d', '#5c7cff', '#f2ead6']
const AV = ['character-vampire', 'character-skeleton', 'character-zombie', 'character-ghost', 'character-keeper']
const NAMES = ['Alix', 'Maximilien', 'Lou', 'Noa', 'Jo', 'Eden', 'Kim', 'Ange', 'Cleo', 'Sam']
const face = (id, i) => ({ id, name: NAMES[i], color: COLORS[i], avatar: AV[i % 5] })
const all = (me) => [face(me, 0), ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => face('p' + i, i))]
const svg = (i) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="42" r="22" fill="${['#f3c7a5', '#e8e4d8', '#a9c98a', '#dfe9f5', '#c99470'][i]}"/><path d="M14 100q4-36 36-36t36 36z" fill="${['#7a1746', '#444', '#5a6b3a', '#9ab', '#3a5a8a'][i]}"/><circle cx="42" cy="40" r="3"/><circle cx="58" cy="40" r="3"/></svg>`)}`
const base = { lang, theme, icons: theme === 'halloween' ? { gift: '🍬', star: '🎃', ride: '⚰️' } : { gift: '🎁', star: '⭐', ride: '🚗' } }
const items = [{ icon: '🧲', name: 'Aimant', text: "Vole 3 cadeaux à la personne la plus proche." }, { icon: '🕶️', name: 'Lunettes noires', text: 'Bloque le prochain mauvais coup.' }]
const game = (me, more = {}) => ({
  ...base, phase: 'game', round: 4, rounds: 12, players: all(me), driver: face('p1', 1),
  me: { ...face(me, 0), stars: 2, gifts: 14, sips: 7, shots: 1, bottoms: 0, items, effects: [], rank: 3 }, ...more,
})
let qid = 0
const q = (o) => ({ prompt: { id: ++qid, ...o } })
const three = [{ icon: '🍺', label: 'Bière' }, { icon: '🍷', label: 'Vin' }, { icon: '🥤', label: 'Sans alcool', sub: 'Et tu assumes' }]
const SHOTS = {
  lobby: () => ({ ...base, phase: 'lobby', lobby: { avatars: AV, colors: COLORS, taken: COLORS.slice(3, 6).map((color, i) => ({ color, name: ['Lou', 'Sam', 'Noa'][i], avatar: AV[i] })), count: 3, me: { ...face('me', 0), name: 'Alix', ready: false } } }),
  ready: () => ({ ...base, phase: 'lobby', lobby: { avatars: AV, colors: COLORS, taken: [], count: 3, me: { ...face('me', 0), ready: true } } }),
  full: (me) => ({ ...base, phase: 'full', players: all(me).slice(1, 4) }),
  pocket: (me) => game(me),
  myturn: (me) => { const f = all(me); return game(me, { driver: f[0], crew: { name: 'A', members: [f[0], f[1], f[2]], stars: 3, gifts: 22, rank: 1, teams: 3 }, me: { ...game(me).me, items: [...items, { icon: '🔔', name: 'Cloche dorée', text: 'Tu avances de 5 cases.' }], effects: ['🔗 Maximilien', '🪞 Miroir'], bottoms: 1 } }) },
  ok: (me) => game(me, q({ kind: 'ok', title: 'À toi de lancer', icon: '🎲', label: 'Lancer !' })),
  urgent: (me) => game(me, q({ kind: 'ok', title: '💣 Des films des années 80', body: 'Dis-en un, puis passe-la !', label: 'Passe !', urgent: true })),
  dice: (me) => game(me, q({ kind: 'choice', title: 'Alix, à toi', icon: '🚗', grid: true, options: [{ icon: '🎲', label: 'Un dé', sub: 'De 1 à 6', group: 'Avancer' }, { icon: '🎲', label: 'Deux dés', sub: 'De 2 à 12, un double fait boire', group: 'Avancer' }, ...items.map((i) => ({ icon: i.icon, label: i.name, sub: i.text, group: 'Ton sac' }))] })),
  shop: (me) => game(me, q({ kind: 'choice', title: 'Le vestiaire', body: 'Tu as **14 cadeaux**.', icon: '🛍️', options: [...items.map((i, k) => ({ icon: i.icon, label: i.name, sub: i.text + ` 🎁 ${k * 9 + 3}`, off: k === 1 })), { icon: '🔔', label: 'Cloche dorée', sub: 'Avance de 5 cases. 🎁 8' }, { icon: '🚪', label: 'Rien, merci' }] })),
  player: (me) => game(me, q({ kind: 'player', title: 'Qui fait le plus la fête ?', icon: '😈', ids: all(me).slice(1).map((f) => f.id) })),
  player3: (me) => game(me, q({ kind: 'player', title: 'Choisis qui boit', body: '3 gorgées, à voix haute.', icon: '🍺', ids: ['p1', 'p2', 'p3'] })),
  number: (me) => game(me, q({ kind: 'number', title: 'Combien ?', icon: '🪩', min: 0, max: 60 })),
  poll: (me) => game(me, { ...q({ kind: 'poll', title: 'Pile ou face ?', body: 'La minorité boit.', icon: '🪙', ms: 12000, options: three }), poll: { picks: { [me]: 1, p1: 0, p2: 0, p3: 1, p4: 2, p5: 0, p6: 0, p7: 0 }, out: [] } }),
  pollout: (me) => game(me, { ...q({ kind: 'poll', title: 'Rouge ou noir ?', icon: '🃏', ms: 9000, grid: true, options: [{ icon: '♥️', label: 'Rouge' }, { icon: '♠️', label: 'Noir' }] }), poll: { picks: { p1: 0, p2: 0, p3: 1 }, out: [me] } }),
  pad: (me) => game(me, q({ kind: 'pad', title: 'Autos tamponneuses', text: 'Pousse les autres **hors de la piste**.', icon: '🚗', stick: 'free', a: 'Turbo', ms: 30000 })),
  padx: (me) => game(me, q({ kind: 'pad', title: 'Pluie de confettis', text: 'Attrape les **bouteilles**, évite les bombes.', icon: '🍾', stick: 'x', ms: 30000 })),
  mash: (me) => game(me, q({ kind: 'game', game: 'mash', title: 'Tape vite', text: 'Tape **le plus vite possible** !', icon: '🥁', duration: 60000, seed: 0.4 })),
}

let view = SHOTS.pocket, host, got = []
const push = (id) => (host.send(JSON.stringify({ t: 'portraits', to: id, map: Object.fromEntries(AV.map((a, i) => [a, svg(i)])) })), host.send(JSON.stringify({ t: 'view', to: id, view: current(id) })))
let current = (id) => view(id)
const phones = new Set()
const show = (f) => { const made = {}; current = (id) => (made[id] ??= f(id)); for (const id of phones) push(id) }
const hostUp = () => new Promise((r) => {
  host = new WebSocket(`ws://localhost:${port}/ws`)
  host.on('open', r)
  host.on('message', (raw) => { const m = JSON.parse(raw); got.push({ ...m, at: performance.now() }); if (m.t === 'hello') phones.add(m.from), push(m.from); if (m.t === 'bye') phones.delete(m.from) })
})
await hostUp()

// ─── the devices ───
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable', args: ['--mute-audio', '--disable-gpu'] })
const errors = []
const device = async (W, H, prep) => {
  const ctx = await b.createBrowserContext()
  const p = await ctx.newPage()
  const touch = W < 820 || H < 500
  await p.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 })
  p.on('pageerror', (e) => errors.push(`${W}x${H} ${e.stack ?? e}`.slice(0, 400)))
  if (prep) await p.evaluateOnNewDocument(prep)
  await p.goto(`http://localhost:${port}/phone.html`)
  await p.waitForSelector('#boot', { hidden: true, timeout: 15000 })
  return p
}
let failed = 0
const check = async (name, fn) => { try { got = []; await fn(); console.log('ok  ', name) } catch (e) { failed++; console.log('FAIL', name, String(e.message).split('\n')[0]) } }
const until = async (fn, ms = 2500) => { for (const end = performance.now() + ms; ; await sleep(20)) { const r = await fn(); if (r) return r; if (performance.now() > end) throw new Error('waited for ' + fn) } }

show(SHOTS.lobby)
if (!arg('checks')) for (const size of String(arg('size', '390x844,360x640,1440x900')).split(',')) {
  const [W, H] = size.split('x').map(Number)
  const p = await device(W, H)
  for (const [name, f] of Object.entries(SHOTS)) {
    if (only && !only.split(',').includes(name)) continue
    show(f)
    await sleep(name === 'mash' ? 4300 : 450)
    await p.screenshot({ path: `${out}/${size}-${name}.png` })
    // Nothing cut off sideways, no scrolling for the everyday screens.
    const over = await p.evaluate(() => [...document.querySelectorAll('main,.sheet')].map((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]).reduce((a, c) => [Math.max(a[0], c[0]), Math.max(a[1], c[1])], [0, 0]))
    if (over[0] > 1 || over[1] > 1) console.log('scrolls', size, name, over.join(' down, '), 'sideways')
  }
  await p.browserContext().close()
}

if (!only) {
  const p = await device(390, 844)
  const at = async (sel, n = 0) => { const r = await (await p.$$(sel))[n].boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2] }
  await check('choice: an early tap is ignored, the next one answers once', async () => {
    show(SHOTS.dice); await p.waitForSelector('[data-opt]')
    await p.evaluate(() => document.querySelector('[data-opt]').click())
    await sleep(500)
    assert.equal(got.filter((m) => m.t === 'answer').length, 0)
    await p.touchscreen.tap(...(await at('[data-opt]', 1)))
    assert.equal((await until(() => got.find((m) => m.t === 'answer'))).v, 1)
    await p.waitForSelector('.sheet', { hidden: true })
  })
  await check('number: keypad, clamped to the range', async () => {
    show(SHOTS.number); await p.waitForSelector('.keypad'); await sleep(450)
    for (const k of [3, 6]) await p.touchscreen.tap(...(await at('.keypad button', k)))
    await p.touchscreen.tap(...(await at('[data-main]')))
    assert.equal((await until(() => got.find((m) => m.t === 'answer'))).v, 47)
  })
  await check('poll: every change goes out, my face follows my finger, stays open', async () => {
    show(SHOTS.poll); await p.waitForSelector('.poll'); await sleep(450)
    await p.touchscreen.tap(...(await at('[data-opt]', 0))); await p.touchscreen.tap(...(await at('[data-opt]', 2)))
    await until(() => got.filter((m) => m.t === 'live').length === 2)
    assert.deepEqual(got.filter((m) => m.t === 'live').map((m) => m.v), [0, 2])
    assert.equal(await p.$$eval('.opt', (o) => o.findIndex((x) => x.classList.contains('lit'))), 2)
  })
  await check('poll: out of the game = no vote', async () => {
    show(SHOTS.pollout); await p.waitForSelector('.spect'); await sleep(450)
    await p.touchscreen.tap(...(await at('[data-opt]', 0))); await sleep(100)
    assert.equal(got.filter((m) => m.t === 'live').length, 0)
  })
  await check('pad: stick and button at once, 20 a second at most, zero when let go or hidden', async () => {
    show(SHOTS.pad); await p.waitForSelector('.zone'); await sleep(300); got = []
    const [x, y] = await at('.zone'), t1 = await p.touchscreen.touchStart(x, y)
    const start = performance.now()
    for (let i = 0; i < 60; i++) await t1.move(x + i, y - i / 2), await sleep(8)
    const rate = got.filter((m) => m.t === 'pad').length / ((performance.now() - start) / 1000)
    assert(rate < 24 && rate > 8, `${rate.toFixed(1)} per second`)
    const [ax, ay] = await at('.act'), t2 = await p.touchscreen.touchStart(ax, ay)
    const both = await until(() => got.find((m) => m.a))
    assert(both.x > 0.3 && both.y > 0.1, `stick ${both.x} ${both.y} while pressing`)
    await t2.end(); await t1.end()
    const rest = await until(() => { const l = got.filter((m) => m.t === 'pad').pop(); return !l.a && l.x === 0 && l })
    assert.equal(rest.y, 0)
    await p.touchscreen.touchStart(ax, ay); await until(() => got.filter((m) => m.t === 'pad').pop().a)
    await p.evaluate(() => dispatchEvent(new Event('blur')))
    await until(() => !got.filter((m) => m.t === 'pad').pop().a)
    await p.touchscreen.touchEnd()
  })
  await check('connection lost while answering: comes back alone and the answer arrives', async () => {
    show(SHOTS.ok); await p.waitForSelector('[data-main]'); await sleep(450)
    await p.evaluate(() => { const s = WebSocket.prototype.send; WebSocket.prototype.send = function () { WebSocket.prototype.send = s; this.close() } })
    await p.touchscreen.tap(...(await at('[data-main]')))
    assert.equal((await until(() => got.find((m) => m.t === 'answer'), 5000)).v, 1)
  })
  await check('same player on a second page: the first steps aside, no fight', async () => {
    const two = await p.browserContext().newPage(); await two.goto(`http://localhost:${port}/phone.html`)
    await p.waitForFunction(() => /autre page|another page/.test(document.body.innerText), { timeout: 4000 })
    await sleep(1200); assert(got.filter((m) => m.t === 'hello').length <= 2)
    await two.close(); await p.bringToFront(); await p.click('.btn.main'); await until(() => got.filter((m) => m.t === 'hello').length === 2)
  })
  await check('a new phone takes over a player who is gone', async () => {
    show(SHOTS.full); await p.waitForSelector('.who'); got = []; await p.click('.who')
    await until(() => got.find((m) => m.t === 'hello' && m.from === 'p1'))
  })
  await p.browserContext().close()
  for (const [name, prep] of [
    ['storage blocked', () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('no', 'SecurityError') } }) }],
    ['storage forgets', () => { try { localStorage.clear() } catch {} }],
  ]) await check(`${name}: the page opens, once`, async () => { show(SHOTS.lobby); const d = await device(390, 844, prep); await sleep(1500); assert.equal(got.filter((m) => m.t === 'hello').length, 1); await d.browserContext().close() })

  const l = await device(1440, 900)
  await check('laptop: 1-9 pick, enter = main', async () => {
    show(SHOTS.dice); await l.waitForSelector('[data-opt]'); await sleep(450); await l.keyboard.press('Digit2')
    assert.equal((await until(() => got.find((m) => m.t === 'answer'))).v, 1)
    got = []; show(SHOTS.ok); await l.waitForSelector('[data-main]'); await sleep(450); await l.keyboard.press('Enter')
    await until(() => got.find((m) => m.t === 'answer'))
    got = []; show(SHOTS.number); await l.waitForSelector('.keypad'); await sleep(450)
    for (const k of ['Digit4', 'Digit2', 'Enter']) await l.keyboard.press(k)
    assert.equal((await until(() => got.find((m) => m.t === 'answer'))).v, 42)
  })
  await check('laptop: arrows and ZQSD drive, space acts', async () => {
    show(SHOTS.pad); await l.waitForSelector('.zone'); got = []
    await l.keyboard.down('KeyD'); await l.keyboard.down('ArrowUp'); await l.keyboard.down('Space')
    const m = await until(() => got.find((m) => m.a)); assert(m.x > 0.7 && m.y > 0.7)
    for (const k of ['KeyD', 'ArrowUp', 'Space']) await l.keyboard.up(k)
    await until(() => { const e = got.filter((m) => m.t === 'pad').pop(); return !e.a && e.x === 0 && e.y === 0 })
  })
  await check('laptop: a minigame plays with the space bar, inside the middle column', async () => {
    show(SHOTS.mash); await sleep(4300); got = []
    for (let i = 0; i < 5; i++) await l.keyboard.press('Space')
    await until(() => got.find((m) => m.t === 'live' && m.v >= 1))
    const r = await l.$eval('.mg', (e) => e.getBoundingClientRect().toJSON()); assert(r.width < 900 && r.x > 250, `mg ${r.x} ${r.width}`)
  })
  await l.browserContext().close()
  await check('no game on the big screen: help instead of a blank page', async () => {
    host.close(); await sleep(200)
    const ctx = await b.createBrowserContext(), d = await ctx.newPage(); await d.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await d.goto(`http://localhost:${port}/phone.html`); await d.waitForSelector('#boot.bad', { timeout: 11000 })
    await d.screenshot({ path: `${out}/help.png` })
    await hostUp(); show(SHOTS.lobby); await d.waitForSelector('#boot', { hidden: true, timeout: 9000 })
    await ctx.close()
  })
}
if (errors.length) console.log('page errors:', [...new Set(errors)].join('\n'))
console.log(failed || errors.length ? `${failed} failed` : 'phones ok')
await Promise.race([b.close(), sleep(3000)])
process.exit(failed || errors.length ? 1 : 0)
