// Every panel of the TV in turn, 13 players with long names, and what doesn't fit: text off the screen, out of its card,
// cut short, on top of other text, or on the scoreboard. No game is played.
// node scripts/tv.mjs [--port 5204] [--out /tmp/tv] [--size 1920x1080,2560x1080] [--theme disco] [--lang fr] [--players 13] [--only card,menu] [--shots]
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1]?.startsWith('--') ?? true) ? true : process.argv[i + 1] }
const port = +arg('port', 5204), out = arg('out', '/tmp/tv')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(out, { recursive: true })
const server = await createServer({ server: { port, strictPort: true, hmr: false }, logLevel: 'error' })
await server.listen()
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio'] })
const page = await b.newPage()
const errors = new Set()
page.on('pageerror', (e) => errors.add(String(e.stack ?? e).split('\n').slice(0, 3).join(' | ')))
await page.evaluateOnNewDocument((theme, lang) => localStorage.setItem('midnight-crypt-settings', JSON.stringify({ edition: 2, theme, lang, gfx: 'low' })), arg('theme', 'disco'), arg('lang', 'fr'))
const [first, ...sizes] = String(arg('size', '1920x1080,2560x1080,1600x1200')).split(',').map((s) => s.split('x').map(Number))
await page.setViewport({ width: first[0], height: first[1] })
await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' })
await sleep(3500)

// The 3D board behind the panels only needs a frame now and then.
await page.evaluate(() => (window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 200)))

/** Fills the game, and builds the list of panels: [name, panel, extra state]. */
const names = await page.evaluate(async (count) => {
  const load = (f) => import(`/src/${f}.ts`)
  const [C, { GAMES }, S, R, { AVATARS }, L, { polls }, { questTiles }] = await Promise.all([load('lib/content'), load('lib/games'), load('lib/state.svelte'), load('lib/rules'), load('lib/theme'), load('phone/games/logic'), load('lib/phones.svelte'), load('lib/rules')])
  const { tr } = await load('lib/settings.svelte')
  const { game, ui, scene } = window.mc
  const N = ['Alix', 'Maximilienne', 'Lou', 'Wolfgang', 'Max', 'Jo', 'Eden', 'Marie-Charlo', 'Ange', 'Cleo', 'Bartholomew', 'Tim', 'Mateo', 'Inès', 'Zoé', 'Hugo'].slice(0, count)
  game.players = N.map((name, i) => ({ id: 'p' + i, name, avatar: AVATARS[i % AVATARS.length].id ?? AVATARS[i % AVATARS.length], color: S.COLORS[i], gifts: 10 + i * 7, stars: i % 4, items: ['glove', 'bell', 'compass'].slice(0, i % 4), sips: 20 + i, shots: i, bottoms: i % 3, given: 0, stolen: 0, wins: 0, effects: [] }))
  game.teams = game.players.map((p, i) => ({ id: String(i), drives: 0, name: p.name, pos: i * 3, color: p.color, members: [p.id] }))
  game.started = true
  game.rounds = 12
  game.round = 11
  game.mood = 'evil'
  const ids = game.players.map((p) => p.id), long = ids[1] ?? ids[0], now = () => performance.now()
  const fill = (s) => s.replace(/\{\w+\}/g, 'Maximilienne')
  const list = []
  const add = (name, make, extra) => list.push({ name, make, extra })
  const hint = '📱 Maximilienne choisit sur son téléphone'
  const card = (name, title, body, o = {}) => add(name, () => ({ kind: 'card', title: fill(title), body: fill(body), icon: '🎁', tone: 'party', flip: 1, hint, ...o }))
  // Ordinary function texts (they need a game context) come out as nothing: only what is written is checked.
  for (const [deck, sub] of [[C.PUNCH, 'Une tournée'], [C.KRAMPUS, 'Le videur']]) for (const c of deck) card('card', tr(c.title), typeof c.text === 'function' ? '' : tr(c.text), { icon: c.icon, tone: c.tone, sub, ...(c.choice && { a: tr(c.choice[0]), b: tr(c.choice[1]) }) })
  for (const c of [...C.PAIR_CHALLENGES, ...C.PHYSICAL_DUELS]) card('duel', tr(c.title), tr(c.text), { icon: c.icon, sub: 'Face-à-face', a: '**Maximilienne** gagne', b: '**Marie-Charlo** gagne' })
  for (const q of Object.values(R.QUESTS ?? {})) card('quest', tr(q.name), tr(q.text), { icon: q.icon, sub: 'Fin du détour', a: 'Lancer **le dé** : 4 ou plus, **+12 🎁**', b: 'Garder **5 🎁** et partir' })
  card('answers', 'Combien de rennes ?', 'Tapez combien vous en avez compté.', { who: ids.map((pid, i) => ({ pid, mark: i % 3 ? '✓' : '' })) })
  card('answers2', 'Combien de rennes ?', 'Il y en avait **23**.', { who: ids.map((pid, i) => ({ pid, mark: i % 3 ? '23 · 2 🍺' : '18' })) })
  for (const [k, g] of Object.entries(GAMES)) card('rules', tr(g.title), tr(g.text), { icon: g.icon, sub: 'Mini-jeu', hint: '📱 Tout le monde appuie sur son téléphone' })
  add('banner', () => ({ kind: 'banner', player: { ...game.players[3 % count], gifts: 128, name: 'Maximilienne' }, index: 0 }))
  for (const id of R.QUEST_AT.flatMap((q, i) => (q && q !== R.QUEST_AT[i - 1] ? [i] : []))) add('fork', () => ({ kind: 'fork', title: 'Tu prends quelle route ?', who: long, index: id % 2 ? -1 : 1, options: [{ icon: '🛣️', label: 'Route principale', sub: 'Plus long, mais sans mauvaise surprise.' }, { icon: R.QUEST_AT[id].icon, label: tr(R.QUEST_AT[id].name), sub: tr(R.QUEST_AT[id].text) }] }), () => (scene.fork = [R.QUEST_AT[id].from + 1, +id]))
  for (const k of [3, 6, count]) add('pick' + k, () => ({ kind: 'pick', title: 'Qui va boire à ta place ?', body: 'Choisis une personne, elle prend **4 gorgées**.\n' + hint, icon: '😈', ids: ids.slice(0, k), index: 1 }))
  add('menu', () => ({ kind: 'menu', title: 'Le vestiaire', body: 'Tu as **14 cadeaux**. Ton sac est plein.\n' + hint, icon: '🛍️', index: 1, options: [...Object.values(C.ITEMS).slice(0, 5).map((it, i) => ({ icon: it.icon, label: `${tr(it.name)} · 🎁 ${it.price}`, sub: tr(it.text), off: i === 2 })), { icon: '👋', label: 'Ne rien prendre', sub: 'Garder tes cadeaux pour une étoile.' }] }))
  add('menu8', () => ({ kind: 'menu', title: 'Quel mini-jeu ?', body: 'Choisis le prochain.', icon: '🎮', index: 3, options: Object.values(GAMES).slice(0, 12).map((g) => ({ icon: g.icon, label: tr(g.title) })) }))
  add('timer', () => ({ kind: 'timer', title: 'La plus vieille photo', body: 'Cherchez la **plus vieille photo** de votre téléphone.', icon: '📸', seconds: 20, start: now() }))
  add('bomb', () => ({ kind: 'hotskull', title: 'La bombe', category: C.CATEGORIES.map(tr).sort((a, b) => b.length - a.length)[0], holder: long, start: now(), fuse: 9000, boom: false }))
  add('bats', () => ({ kind: 'bats', title: 'x', count: 23, start: 0, duration: 0, reveal: true, seed: 0 }))
  add('rng', () => ({ kind: 'rng', title: 'Le casse du siècle', who: 'Maximilienne', done: true, outcome: '17' }))
  for (const k of [1, 2, 4, count]) add('hits' + k, () => ({ kind: 'hits', title: 'Résultat de la tournée', icon: '🎁', items: ids.slice(0, k).flatMap((pid, i) => [{ pid, icon: '🍺', text: k > 4 ? `${1 + (i % 9)} gorgées · le videur` : '4 gorgées', tone: 'drink' }, ...(k < 5 ? [{ pid, icon: '🎁', text: '+12 · volés à Maximilienne', tone: 'gain' }] : [])]) }))
  const rows = (done) => ids.map((pid, i) => ({ pid, progress: i * 3, label: done ? `${i * 3 + 100} ms` : i % 2 ? '12 tapes' : '', done, rank: done ? i + 1 : undefined }))
  add('live', () => ({ kind: 'live', title: 'Secoue la bouteille', icon: '🍾', text: 'Tape **le plus vite possible**.', start: now() - 5000, rows: rows(false), done: false }))
  add('livein', () => ({ kind: 'live', title: 'Secoue la bouteille', icon: '🍾', text: tr(GAMES.mash?.text ?? ['', '']) || 'Secoue ton téléphone **le plus fort possible**.', start: now() + 3000, rows: rows(false), done: false }))
  add('liveend', () => ({ kind: 'live', title: 'Secoue la bouteille', icon: '🍾', text: '', start: now() - 5000, rows: rows(true), done: true }))
  for (const turn of [0, 1, 2]) add('compass', () => ({ kind: 'compass', title: 'La boussole 2/4', body: tr(GAMES.compass?.text ?? ['', '']) || 'x', icon: '🧭', start: now() - 3000, ms: 12000, dirs: Object.fromEntries(ids.map((id, i) => [id, turn ? i * 9 : i * 27])), hidden: false, good: turn === 1 ? ids.slice(0, 4) : null, lead: ids[0], ring: turn === 2 ? ids : undefined, points: Object.fromEntries(ids.map((id, i) => [id, i])) }))
  for (const s of [-3000, 3000]) add('tug', () => ({ kind: 'tug', title: tr(GAMES.tug.title), text: tr(GAMES.tug.text), icon: '🪢', start: now() - s, ms: 30000, pos: 0.4, teams: [ids.slice(0, Math.ceil(count / 2)), ids.slice(Math.ceil(count / 2))], pulls: {}, boost: [now(), 0], won: null }))
  // votes
  const pick = (n) => () => { for (const k in polls.picks) delete polls.picks[k]; ids.forEach((id, i) => i % 5 !== 4 && (polls.picks[id] = i % n)) }
  const poll = (name, title, body, options, more = {}, off) => add(name, () => ({ kind: 'poll', title, body, icon: '👉', options, ids, out: off ? ids.slice(-3) : [], start: now(), ms: 12000, reveal: null, stage: { type: 'none' }, ...more }), pick(options.length))
  const by = (a) => [...a].sort((x, y) => y.length - x.length)
  for (const q of [...C.TRIVIA].sort((x, y) => JSON.stringify(y).length - JSON.stringify(x).length).slice(0, 12)) poll('quiz', 'Le grand quiz 3/5', `**${tr(q)}**\nLa bonne réponse rapporte 2 points.`, q[2].map((a) => ({ label: Array.isArray(a) ? tr(a) : a })), { points: Object.fromEntries(ids.map((id, i) => [id, i % 4])), reveal: [0] })
  for (const v of by(C.VOTES.map(tr)).slice(0, 3)) poll('vote', 'Vote', `**${v}**\nLa personne la plus citée boit 3 gorgées.`, ids.map((pid) => ({ label: S.byId(pid).name, pid })))
  for (const v of by(C.NEVER.map(tr)).slice(0, 3)) poll('never', 'Je n\'ai jamais', `**${v}**`, [{ icon: '🍺', label: 'Je l\'ai fait' }, { icon: '😇', label: 'Jamais' }])
  poll('three', 'Pile ou face ?', '**La minorité boit.**', [{ icon: '🍺', label: 'Bière' }, { icon: '🍷', label: 'Vin' }, { icon: '😇', label: 'Sans alcool' }], {}, true)
  const suit = (rank, suit, up) => ({ rank, suit, up })
  poll('cards', 'Le bus 3/4', '**Entre les deux, ou en dehors ?**', [{ icon: '👆', label: 'Entre les deux' }, { icon: '👇', label: 'En dehors' }], { stage: { type: 'cards', cards: [suit(4, '♥', true), suit(12, '♠', true), suit(9, '♦', false), suit(2, '♣', false)] } }, true)
  poll('rps', 'Pierre, feuille, ciseaux', '**Bats la maison.**', [{ icon: '🪨', label: 'Pierre' }, { icon: '📄', label: 'Feuille' }, { icon: '✂️', label: 'Ciseaux' }], { stage: { type: 'rps', host: 1 } }, true)
  const art = Array.from({ length: 12 }, (_, k) => `${100 + Math.round(80 * Math.cos(k))},${100 + Math.round(80 * Math.sin(k * 2))}`).join(' ')
  poll('forger', 'Le faussaire', '**Qui a dessiné autre chose ?**\nC\'est peut-être toi : personne n\'a été prévenu.', ids.map((pid) => ({ label: S.byId(pid).name, pid, draw: art })))
  // the games everybody plays on the TV
  const crowd = (g, t, stage, o = {}) => add('crowd-' + g, () => ({ kind: 'crowd', title: tr(GAMES[g].title), body: tr(GAMES[g].text), icon: GAMES[g].icon, start: now() - t, ms: 40000, ids, points: Object.fromEntries(ids.map((id, i) => [id, i])), out: ids.slice(0, 2), stage }))
  const lights = Object.fromEntries(ids.map((id, i) => [id, { x: (i % 5) / 4, y: Math.floor(i / 5) / 2 }]))
  crowd('torch', 3000, { type: 'torch', things: [{ icon: '🔑', x: 0.3, y: 0.4 }], target: 0, lights, found: ids.slice(0, 2), show: false })
  crowd('match', 3000, { type: 'match', cards: [L.THINGS.slice(0, 6).map((_, i) => i)], round: 0, good: ids.slice(0, 9) })
  crowd('pose', 1500, { type: 'pose', cues: [{ at: 1000, ms: 9e4, show: 'over', trap: false }], lives: Object.fromEntries(ids.map((id, i) => [id, i % 4])) })
  crowd('pose', 1500, { type: 'pose', cues: [{ at: 1000, ms: 9e4, show: 'flat', trap: true }], lives: Object.fromEntries(ids.map((id, i) => [id, i % 4])) })
  crowd('pong', 3000, { type: 'pong', gone: L.CUPS.map(() => 0), gold: 2, lanes: Object.fromEntries(ids.map((id, i) => [id, count > 1 ? -0.75 + (1.5 * i) / (count - 1) : 0])), balls: [] })
  const src = (() => { const c = document.createElement('canvas'); c.width = c.height = 90; const g = c.getContext('2d'); g.fillStyle = '#38c'; g.fillRect(0, 0, 90, 90); return c.toDataURL() })()
  for (const [n, done] of [[count, false], [count, true], [3, true], [0, false]]) crowd('photo', 3000, { type: 'photo', hue: 215, name: 'du bleu', shots: ids.slice(0, n).map((pid, i) => ({ pid, src, score: 99 - i * 5 })), done })
  crowd('fake', 3000, { type: 'draw', done: ids.slice(0, 5) })
  crowd('fake', -3000, { type: 'draw', done: [] })
  add('final', () => ({ kind: 'final', ranking: [...game.players] }))
  // things on the road, over a card, a moment and toasts
  const pop = (n) => () => (ui.pops = Array.from({ length: n }, (_, k) => ({ id: k + 1, title: k ? undefined : 'Cadeau maudit', icon: '😈', items: ids.slice(0, k ? 1 : 2).map((pid) => ({ pid, icon: '🎁', text: '-3 cadeaux', tone: 'loss' })) })))
  add('pops', () => null, pop(3))
  add('pops-card', () => ({ kind: 'card', title: 'La hotte surprise', body: 'Tu trouves un **objet** dans la hotte.', icon: '🎅', tone: 'good', flip: 1, hint }), pop(3))
  add('toasts', () => ({ kind: 'banner', player: game.players[1 % count], index: 0 }), () => (ui.toasts = ids.slice(0, 5).map((pid, i) => ({ id: i + 1, text: `😈 Maximilienne perd une étoile, la ${i} s'éloigne`, color: '#fff', pid: i % 2 ? pid : undefined }))))
  add('round', () => null, () => (game.round = game.round === 11 ? 10 : 11))
  // Last: it takes a while to leave.
  add('guide', () => ({ kind: 'guide', step: 3, steps: 9, title: 'Les étoiles', body: 'Une étoile coûte **20 cadeaux**. À la fin, **la personne qui a le plus d\'étoiles gagne**, même avec les poches vides.' }))
  window.tv = list

  /** What doesn't fit, in words. */
  window.audit = () => {
    const bad = new Set(), W = innerWidth, H = innerHeight, seen = []
    const shown = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (+s.opacity < 0.05 || s.visibility === 'hidden' || s.display === 'none') return false } return true }
    const roots = document.querySelectorAll('.panels, .rail, .moment, .toasts, .pops, .wide')
    for (const root of roots) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walk.nextNode()) {
        const n = walk.currentNode, e = n.parentElement
        if (!n.data.trim() || e.closest('svg,title,.lamp,.tip,.spot,.ready,.toast,.bk,.fr') || !shown(e)) continue
        const r = document.createRange(); r.selectNodeContents(n)
        const label = `"${n.data.trim().slice(0, 34)}"`
        // the box it should be in
        const box = e.closest('.glass, .chip, li, section, .choices > div')?.getBoundingClientRect()
        for (const l of r.getClientRects()) {
          if (l.width < 1) continue
          // Letters fill the middle of their line: the rest is air.
          const q = { left: l.left, right: l.right, width: l.width, top: l.top + l.height * 0.2, bottom: l.bottom - l.height * 0.2, height: l.height * 0.6 }
          if (q.left < 2 || q.top < 2 || q.right > W - 2 || q.bottom > H - 2) bad.add(`off screen ${label}`)
          if (box && (q.left < box.left - 1 || q.right > box.right + 1 || q.top < box.top || q.bottom > box.bottom)) bad.add(`out of its box ${label}`)
          seen.push({ q, n, e, label, side: root.matches('.rail') })
        }
        if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') bad.add(`cut short ${label}`)
      }
    }
    for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
      const a = seen[i], c = seen[j]
      if (a.n === c.n) continue
      const w = Math.min(a.q.right, c.q.right) - Math.max(a.q.left, c.q.left), h = Math.min(a.q.bottom, c.q.bottom) - Math.max(a.q.top, c.q.top)
      if (w > 2 && h > Math.min(a.q.height, c.q.height) * 0.2) bad.add(`${a.label} over ${c.label}`)
    }
    // A card on the scoreboard, half way.
    const rail = document.querySelector('.rail.left:not(.away) .board')?.getBoundingClientRect(), right = document.querySelector('.rail.right:not(.away) .status')?.getBoundingClientRect()
    for (const g of document.querySelectorAll('.panels .glass, .moment, .pop, .panels .hits')) {
      const q = g.getBoundingClientRect()
      for (const [o, what] of [[rail, 'scoreboard'], [right, 'round box']]) if (o && shown(g) && q.width && Math.min(o.right, q.right) - Math.max(o.left, q.left) > 1 && Math.min(o.bottom, q.bottom) - Math.max(o.top, q.top) > 1) bad.add(`panel on the ${what} by ${Math.round(Math.min(o.right, q.right) - Math.max(o.left, q.left))}px`)
      if (shown(g) && (q.left < 0 || q.top < 0 || q.right > W || q.bottom > H)) bad.add(`panel off screen (${[q.left, q.top, W - q.right, H - q.bottom].map(Math.round)})`)
    }
    return [...bad]
  }
  window.put = async (i) => {
    const { make, extra } = window.tv[i]
    Object.assign(ui, { panel: null, pops: [], toasts: [] })
    Object.assign(scene, { fork: null })
    extra?.()
    ui.panel = make()
    for (let k = 0; k < 2; k++) {
      await new Promise((r) => setTimeout(r, 40))
      for (const a of document.getAnimations()) try { a.effect?.getComputedTiming().iterations === Infinity || a.finish() } catch {}
    }
    await new Promise((r) => setTimeout(r, 40))
    return window.audit()
  }
  return list.map((l) => l.name)
}, +arg('players', 13))

const only = String(arg('only', '')).split(',').filter(Boolean)
let bad = 0
for (const [w, h] of [first, ...sizes]) {
  await page.setViewport({ width: w, height: h })
  await sleep(600)
  const found = new Map(), done = {}
  for (const [i, name] of names.entries()) {
    if (only.length && !only.some((o) => name.startsWith(o))) continue
    const r = await page.evaluate((i) => window.put(i), i)
    for (const x of r) found.set(`${name}: ${x}`, (found.get(`${name}: ${x}`) ?? 0) + 1)
    done[name] = (done[name] ?? 0) + 1
    if (arg('shots', false) && done[name] <= 4) await page.screenshot({ path: `${out}/${w}-${String(i).padStart(3, '0')}-${name}.jpg`, type: 'jpeg', quality: 80 })
  }
  bad += found.size
  console.log(`── ${w}x${h}: ${Object.values(done).reduce((a, c) => a + c, 0)} panels, ${found.size} problems`)
  for (const [k, c] of found) console.log(`${c > 1 ? c + '× ' : ''}${k}`)
}
console.log(errors.size ? 'ERRORS\n' + [...errors].join('\n') : 'no page errors')
await Promise.race([b.close(), sleep(4000)])
process.exit(bad ? 1 : 0)
