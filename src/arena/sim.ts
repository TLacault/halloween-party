// The 3D games, without the 3D: pure numbers stepped by Arena.svelte (and by sim.test.ts in plain node).
// Everything happens on a floor of N x N square tiles centred on 0. Camera side = +z.
export const N = 10
export const TILE = 1.3
export const HALF = (N * TILE) / 2
export const COLORS = ['#ff2e7e', '#2fd6e8', '#ffd166', '#35e0a1', '#ff7a2f']
/** Seconds of free practice before anything counts. */
export const PRACTICE = 7

export type GameId = 'sumo' | 'floor' | 'color' | 'laser' | 'grab' | 'bomb' | 'derby'
export type Input = { x: number; y: number; taps: number }
export interface Pawn {
  id: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; face: number
  alive: boolean; out: number; score: number; stun: number; cool: number; taps: number; safe: number
}
export interface Item { kind: 'coin' | 'bomb' | 'block' | 'hurdle'; x: number; y: number; z: number; w: number; live: boolean; hit: string[] }
export interface World {
  game: GameId
  t: number // seconds since the real start, negative while practising
  dur: number
  ps: Pawn[]
  /** Per tile: 1 = solid, 0..1 = about to fall, 0 = gone. */
  tiles: Float32Array
  color: Uint8Array
  items: Item[]
  bars: { a: number; v: number; on: boolean }[]
  /** color: the called colour (-1 = none yet). bomb: index of who holds it. */
  call: number
  clock: number // counts down to the next thing (fall, boom, spawn)
  clockMax: number
  round: number
  over: boolean
  /** Things that just happened, for sounds and sparks. Emptied by whoever reads them. */
  fx: { kind: 'out' | 'coin' | 'boom' | 'bump' | 'fall' | 'call' | 'jump' | 'pass'; x: number; z: number; id?: string }[]
  rnd: () => number
}

/** floor: seconds before a fallen tile comes back (below 0 = the wait). A crowd would eat the whole floor in 5 s. */
const BACK = 3.5
const DUR: Record<GameId, number> = { sumo: 45, floor: 45, color: 60, laser: 50, grab: 35, bomb: 60, derby: 50 }
export const JUMPS = (g: GameId) => g !== 'sumo' && g !== 'bomb'
const SPEED: Record<GameId, number> = { sumo: 5.2, floor: 5, color: 5.6, laser: 4.6, grab: 5.6, bomb: 5, derby: 4.8 }
const ITEMS = 40

export function makeWorld(game: GameId, ids: string[], rnd = Math.random): World {
  const w: World = {
    game, t: -PRACTICE, dur: DUR[game], tiles: new Float32Array(N * N).fill(1), color: new Uint8Array(N * N),
    items: Array.from({ length: ITEMS }, () => ({ kind: 'coin', x: 0, y: 0, z: 0, w: 1, live: false, hit: [] })),
    bars: [{ a: 0, v: 0.75, on: game === 'laser' }, { a: Math.PI / 2, v: -0.7, on: false }],
    call: -1, clock: 3, clockMax: 3, round: 0, over: false, fx: [], rnd,
    ps: ids.map((id, i) => {
      const a = (i / ids.length) * Math.PI * 2 + 0.4
      return { id, x: Math.cos(a) * 3.6, y: 0, z: Math.sin(a) * 3.6, vx: 0, vy: 0, vz: 0, face: -a, alive: true, out: 0, score: 0, stun: 0, cool: 0, taps: 0, safe: 0 }
    }),
  }
  paint(w)
  return w
}

const tileAt = (x: number, z: number) => {
  const c = Math.floor((x + HALF) / TILE), r = Math.floor((z + HALF) / TILE)
  return c < 0 || r < 0 || c >= N || r >= N ? -1 : r * N + c
}
export const tileXZ = (i: number): [number, number] => [((i % N) + 0.5) * TILE - HALF, (Math.floor(i / N) + 0.5) * TILE - HALF]
const solid = (w: World, x: number, z: number) => {
  const i = tileAt(x, z)
  return i >= 0 && w.tiles[i] > 0
}
/** Colour game: 2x2 patches, every colour present at least twice. */
function paint(w: World) {
  const M = N / 2
  const bag = Array.from({ length: M * M }, (_, i) => i % COLORS.length)
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(w.rnd() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  for (let i = 0; i < N * N; i++) w.color[i] = bag[Math.floor(Math.floor(i / N) / 2) * M + Math.floor((i % N) / 2)]
}

function kill(w: World, p: Pawn) {
  p.alive = false
  p.out = w.t
  w.fx.push({ kind: 'out', x: p.x, z: p.z, id: p.id })
}
const spawn = (w: World, o: Partial<Item>) => {
  const it = w.items.find((i) => !i.live)
  if (it) Object.assign(it, { live: true, hit: [], w: 1 }, o)
}

/** One step. `dt` in seconds, at most 1/30. */
export function step(w: World, dt: number, input: (id: string) => Input | undefined) {
  if (w.over) return
  const was = w.t
  w.t += dt
  if (was < 0 && w.t >= 0) {
    // Practice is over: everybody back up, nothing counted.
    for (const p of w.ps) (p.score = p.stun = 0), p.y < 0 && Object.assign(p, { x: 0, y: 1, z: 1.8, vx: 0, vy: 0, vz: 0 })
    for (const i of w.items) i.live = false
    w.tiles.fill(1)
    w.call = -1
    w.clock = w.clockMax = 1
    if (w.game === 'bomb') hand(w)
  }
  const live = w.t >= 0
  const up = w.ps.filter((p) => p.alive)
  rules(w, dt, live, up)

  for (const p of up) {
    const i = input(p.id) ?? { x: 0, y: 0, taps: p.taps }
    p.stun = Math.max(0, p.stun - dt)
    p.cool = Math.max(0, p.cool - dt)
    p.safe = Math.max(0, p.safe - dt)
    const onFloor = p.y <= 0 && solid(w, p.x, p.z)
    const press = i.taps > p.taps
    p.taps = i.taps
    const len = Math.max(1, Math.hypot(i.x, i.y))
    const max = SPEED[w.game] * (w.game === 'bomb' && live && w.ps[w.call] === p ? 1.22 : 1)
    const tx = p.stun ? 0 : (i.x / len) * max, tz = p.stun ? 0 : (-i.y / len) * max
    const grip = Math.min(1, dt * (w.game === 'sumo' ? 3.2 : onFloor ? 11 : 4))
    p.vx += (tx - p.vx) * grip
    p.vz += (tz - p.vz) * grip
    if (!p.stun && Math.hypot(i.x, i.y) > 0.15) p.face = Math.atan2(tx, tz)
    if (press && !p.stun && !p.cool) {
      if (JUMPS(w.game)) {
        if (onFloor) (p.vy = 7.4), (p.y = 0.01), w.fx.push({ kind: 'jump', x: p.x, z: p.z, id: p.id })
      } else {
        p.vx += Math.sin(p.face) * 8.5
        p.vz += Math.cos(p.face) * 8.5
        p.cool = 1.2
        w.fx.push({ kind: 'jump', x: p.x, z: p.z, id: p.id })
      }
    }
    p.x += p.vx * dt
    p.z += p.vz * dt
    if (p.y > 0 || !solid(w, p.x, p.z)) {
      p.vy -= 20 * dt
      p.y += p.vy * dt
      if (p.y <= 0 && p.y > -0.4 && solid(w, p.x, p.z)) (p.y = 0), (p.vy = 0)
    } else (p.y = 0), (p.vy = 0)
    // Only the bumper fight, the falling floors and the derby's back edge can throw you off; elsewhere there's a rail.
    if (p.y > -0.4 && ['laser', 'grab', 'bomb', 'derby'].includes(w.game)) {
      const m = HALF - 0.4
      p.x = Math.max(-m, Math.min(m, p.x))
      p.z = Math.max(-m, w.game === 'derby' ? p.z : Math.min(m, p.z))
    }
    if (p.y < -5) {
      if (live) kill(w, p)
      else Object.assign(p, { x: 0, y: 3, z: 0, vx: 0, vy: 0, vz: 0 })
    }
  }
  bump(w, up, live)

  if (live) {
    const left = w.ps.filter((p) => p.alive)
    if (w.t >= w.dur || (w.game !== 'grab' && left.length <= 1)) w.over = true
  }
}

function bump(w: World, up: Pawn[], live: boolean) {
  for (let a = 0; a < up.length; a++) for (let b = a + 1; b < up.length; b++) {
    const p = up[a], q = up[b]
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01
    if (d > 0.92 || Math.abs(p.y - q.y) > 1 || !p.alive || !q.alive) continue
    const nx = dx / d, nz = dz / d, push = (0.92 - d) / 2
    p.x -= nx * push, p.z -= nz * push, q.x += nx * push, q.z += nz * push
    const rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz
    if (rel > 0) {
      const k = rel * (w.game === 'sumo' ? 1.05 : 0.6)
      p.vx -= nx * k, p.vz -= nz * k, q.vx += nx * k, q.vz += nz * k
      if (rel > 4) w.fx.push({ kind: 'bump', x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 })
    }
    if (w.game === 'bomb' && live) {
      const h = w.ps[w.call]
      const to = h === p ? q : h === q ? p : null
      if (to && !h.safe && !to.safe) {
        w.call = w.ps.indexOf(to)
        h.safe = 0.9 // can't be given straight back
        to.stun = 0.35
        w.fx.push({ kind: 'pass', x: to.x, z: to.z, id: to.id })
      }
    }
  }
}

/** The bomb goes to a random survivor. */
function hand(w: World) {
  const up = w.ps.filter((p) => p.alive)
  w.call = w.ps.indexOf(up[Math.floor(w.rnd() * up.length)])
  w.clockMax = w.clock = Math.max(4, Math.min(10, 50 / Math.max(1, w.ps.length - 1))) * (0.85 + w.rnd() * 0.3)
  w.round++
}

function rules(w: World, dt: number, live: boolean, up: Pawn[]) {
  w.clock -= dt
  const T = Math.max(0, w.t)
  if (w.game === 'sumo' && live) {
    // The ring shrinks from the outside: corners first.
    const R = HALF * 1.45 - T * (HALF * 1.45 - 1.6) / 34
    for (let i = 0; i < N * N; i++) {
      const [x, z] = tileXZ(i)
      const d = Math.hypot(x, z)
      w.tiles[i] = d > R ? 0 : Math.min(1, (R - d) / 0.45 + 0.02)
    }
  } else if (w.game === 'floor') {
    for (const p of up) {
      const i = p.y <= 0.02 ? tileAt(p.x, p.z) : -1
      if (i >= 0 && w.tiles[i] === 1) w.tiles[i] = 0.999
    }
    // Two careful players could dance for ages: tiles also start to go by themselves.
    if (live && T > 10 && w.clock <= 0) {
      const i = Math.floor(w.rnd() * N * N)
      if (w.tiles[i] === 1) w.tiles[i] = 0.999
      w.clock = Math.max(0.1, 0.7 - T / 50)
    }
    for (let i = 0; i < N * N; i++) {
      if (w.tiles[i] > 0 && w.tiles[i] < 1) {
        w.tiles[i] = Math.max(0, w.tiles[i] - dt / 0.9)
        if (!w.tiles[i]) (w.tiles[i] = -BACK), w.fx.push({ kind: 'fall', x: tileXZ(i)[0], z: tileXZ(i)[1] })
      } else if (w.tiles[i] < 0 && T < 25 && (w.tiles[i] += dt) >= 0) w.tiles[i] = 1
    }
  } else if (w.game === 'color') {
    // call >= 0 and clock running: run to that colour. Then the rest drops, comes back, and a new colour is called.
    if (w.clock <= 0) {
      if (w.call >= 0 && w.round >= 0) {
        for (let i = 0; i < N * N; i++) w.tiles[i] = w.color[i] === w.call ? 1 : 0
        w.fx.push({ kind: 'fall', x: 0, z: 0 })
        w.call = -1
        w.clock = w.clockMax = 1.5
      } else {
        w.tiles.fill(1)
        paint(w)
        w.call = Math.floor(w.rnd() * COLORS.length)
        w.round += live ? 1 : 0
        w.clock = w.clockMax = Math.max(1.05, 3.6 - w.round * 0.27)
        w.fx.push({ kind: 'call', x: 0, z: 0 })
      }
    } else if (w.call >= 0 && w.clock < 0.7) {
      for (let i = 0; i < N * N; i++) if (w.color[i] !== w.call) w.tiles[i] = Math.max(0.02, w.clock / 0.7)
    }
  } else if (w.game === 'laser') {
    w.bars[1].on = live && T > 14
    w.bars.forEach((b, k) => (b.a += b.v * dt * (live ? 1 + T / (k ? 45 : 28) : 0.6)))
    for (const p of up) {
      const r = Math.hypot(p.x, p.z)
      if (r < 1.3) (p.x *= 1.3 / (r || 0.01)), (p.z *= 1.3 / (r || 0.01)) // the mirror ball's foot
      if (p.y > 0.55 || p.safe) continue
      for (const b of w.bars) {
        if (!b.on || Math.abs(p.x * Math.sin(b.a) - p.z * Math.cos(b.a)) > 0.32) continue
        if (live) kill(w, p)
        else (p.stun = 0.5), (p.safe = 1)
        break
      }
    }
  } else if (w.game === 'grab') {
    if (w.clock <= 0) {
      const m = HALF - 0.7
      spawn(w, { kind: w.rnd() < 0.24 + T / 200 ? 'bomb' : 'coin', x: (w.rnd() * 2 - 1) * m, y: 9, z: (w.rnd() * 2 - 1) * m })
      w.clock = Math.max(0.12, 0.42 - w.ps.length * 0.02 - T / 200)
    }
    for (const it of w.items) {
      if (!it.live) continue
      it.y -= dt * (it.y > 0.5 ? 6 : 0.09) // lands, then lingers a few seconds
      if (it.kind === 'bomb' && it.y <= 0.5) {
        it.live = false
        w.fx.push({ kind: 'boom', x: it.x, z: it.z })
        for (const p of up) {
          const d = Math.hypot(p.x - it.x, p.z - it.z)
          if (d < 1.7) (p.stun = 1), (p.vx += ((p.x - it.x) / (d || 1)) * 7), (p.vz += ((p.z - it.z) / (d || 1)) * 7), (p.vy = 4), (p.y = Math.max(p.y, 0.01)), (p.score = Math.max(0, p.score - 3))
        }
      } else if (it.kind === 'coin') {
        const p = up.find((p) => Math.hypot(p.x - it.x, p.z - it.z) < 0.75 && it.y - p.y < 1.5)
        if (p) (p.score++), (it.live = false), w.fx.push({ kind: 'coin', x: it.x, z: it.z, id: p.id })
        else if (it.y < 0.1) it.live = false
      }
    }
  } else if (w.game === 'bomb' && live) {
    if (w.clock <= 0) {
      const p = w.ps[w.call]
      w.fx.push({ kind: 'boom', x: p.x, z: p.z })
      kill(w, p)
      if (w.ps.filter((q) => q.alive).length > 1) hand(w)
    }
  } else if (w.game === 'derby') {
    const v = 5.5 + T * 0.17
    if (w.clock <= 0) {
      if (w.rnd() < 0.35) spawn(w, { kind: 'hurdle', x: 0, y: 0, z: -HALF - 3, w: N * TILE })
      else {
        const gap = Math.floor(w.rnd() * 5)
        for (let k = 0; k < 5; k++) if (k !== gap && w.rnd() < 0.72) spawn(w, { kind: 'block', x: (k - 2) * 2.6, y: 0, z: -HALF - 3, w: 2.3 })
      }
      w.clock = Math.max(0.75, 1.75 - T / 45)
    }
    for (const it of w.items) {
      if (!it.live) continue
      it.z += v * dt
      if (it.z > HALF + 4) it.live = false
      for (const p of up) {
        if (Math.abs(p.z - it.z) > 0.62 || Math.abs(p.x - it.x) > it.w / 2 + 0.3 || p.y > (it.kind === 'hurdle' ? 0.55 : 1.2) || it.hit.includes(p.id)) continue
        it.hit.push(p.id)
        p.vz = v + 5.5
        p.stun = 0.55
        w.fx.push({ kind: 'bump', x: p.x, z: p.z, id: p.id })
      }
    }
    // The track pulls everyone towards the back edge a little more as it speeds up.
    for (const p of up) if (p.y <= 0) p.z += dt * (0.5 + T * 0.035)
  }
}

/** Best first. Survivors, then the last ones to go; ties by score, then luck. */
export const ranked = (w: World) =>
  [...w.ps].sort((a, b) => (w.game === 'grab' ? b.score - a.score : Number(b.alive) - Number(a.alive) || b.out - a.out || b.score - a.score) || (w.rnd() < 0.5 ? -1 : 1)).map((p) => p.id)
