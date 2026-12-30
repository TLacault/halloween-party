// Every 3D game must end by itself with everyone ranked, whatever the phones do. Run: pnpm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { N, HALF, makeWorld, ranked, step, tileXZ, type GameId, type Pawn, type World } from './sim.ts'

/** Plays about as well as a guest with one drink: heads for the right place, notices things late, misjudges some jumps. */
function brain(w: World, p: Pawn, pad: { x: number; y: number; taps: number }) {
  let gx = 0, gz = 0, press = false
  const best = (score: (i: number, d: number) => number) => {
    let b = -1, bs = -Infinity
    for (let i = 0; i < N * N; i++) {
      const [x, z] = tileXZ(i)
      const s = score(i, Math.hypot(x - p.x, z - p.z)) + Math.random()
      if (s > bs) (bs = s), (b = i)
    }
    return tileXZ(b)
  }
  if (w.game === 'floor') [gx, gz] = best((i, d) => (w.tiles[i] === 1 ? 0 : -50) - Math.abs(d - 1.4) * 3)
  else if (w.game === 'color') [gx, gz] = w.call < 0 ? [p.x, p.z] : best((i, d) => (w.color[i] === w.call ? 0 : -50) - d)
  else if (w.game === 'laser') {
    gx = p.x * 0.9, gz = p.z * 0.9
    press = w.bars.some((b) => b.on && Math.abs(p.x * Math.sin(b.a) - p.z * Math.cos(b.a)) < 0.9 * Math.min(2, Math.abs(b.v)) + Math.random() * 0.5)
  } else if (w.game === 'grab') {
    const it = w.items.filter((i) => i.live && i.kind === 'coin').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
    if (it) (gx = it.x), (gz = it.z)
  } else if (w.game === 'derby') {
    const near = w.items.filter((i) => i.live && i.z < p.z && i.z > p.z - 6)
    gz = -HALF + 2, gx = p.x
    if (near.some((i) => i.kind === 'block' && Math.abs(i.x - p.x) < 1.8)) gx = [-2, -1, 0, 1, 2].map((k) => k * 2.6).filter((x) => !near.some((i) => i.kind === 'block' && i.x === x)).sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0] ?? p.x
    press = near.some((i) => i.kind === 'hurdle' && p.z - i.z < 1.6 + Math.random())
  } else {
    const q = w.ps.filter((q) => q.alive && q !== p).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
    const chase = w.game === 'sumo' ? Math.hypot(p.x, p.z) < 3 : w.ps[w.call] === p
    if (q && chase) (gx = q.x), (gz = q.z), (press = Math.random() < 0.3)
    else if (q && w.game === 'bomb') (gx = -w.ps[w.call]?.x || 0), (gz = -w.ps[w.call]?.z || 0)
  }
  const d = Math.hypot(gx - p.x, gz - p.z)
  pad.x = d < 0.25 ? 0 : (gx - p.x) / d + (Math.random() - 0.5) * 0.5
  pad.y = d < 0.25 ? 0 : -(gz - p.z) / d + (Math.random() - 0.5) * 0.5
  if (press && Math.random() < 0.8) pad.taps++
}

const verbose = process.argv.includes('-v')
for (const g of ['sumo', 'floor', 'color', 'laser', 'grab', 'bomb', 'derby'] as GameId[]) for (const n of [2, 4, 13]) {
  let time = 0, alone = 0
  for (let k = 0; k < 8; k++) {
    const w = makeWorld(g, Array.from({ length: n }, (_, i) => `p${i}`))
    const pad: Record<string, { x: number; y: number; taps: number }> = {}
    for (const p of w.ps) pad[p.id] = { x: 0, y: 0, taps: 0 }
    let s = 0
    for (; !w.over && s < 60 * 90; s++) {
      for (const p of w.ps) if (Math.random() < 0.13 && (p.id !== 'p1' || k % 2)) brain(w, p, pad[p.id]) // p1 has lost their phone every other game
      step(w, 1 / 60, (id) => pad[id])
      for (const p of w.ps) assert.ok(Number.isFinite(p.x + p.y + p.z), `${g}: lost a player in space`)
      if (w.t < 0) assert.ok(w.ps.every((p) => p.alive), `${g}: out during practice`)
      w.fx.length = 0
    }
    assert.ok(w.over, `${g} with ${n} never ends`)
    assert.equal(new Set(ranked(w)).size, n)
    time += w.t / 8
    alone += w.ps.filter((p) => p.alive).length / 8
  }
  if (verbose) console.log(g.padEnd(6), n, `${time.toFixed(0)}s, ${alone.toFixed(1)} left`)
}

// Two games with one id: the admin page would always launch the first (`gameById`).
const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
const idsOf = [...src('./index.ts').matchAll(/^  game\('(\w+)'/gm), ...src('../lib/games.ts').matchAll(/^  (\w+): \{ icon:/gm), ...src('../lib/content.ts').split('MINIGAMES')[1].split('\n}')[0].matchAll(/^  (\w+): \{ icon:/gm)].map((m) => m[1])
assert.ok(idsOf.length > 25, `only ${idsOf.length} games found`)
assert.deepEqual(idsOf.filter((id, i) => idsOf.indexOf(id) !== i), [], 'games sharing an id')
console.log('arena ok')
