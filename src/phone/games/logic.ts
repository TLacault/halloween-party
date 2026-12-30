// The rules of the phone games that need more than a line: what is drawn from the seed (the same on every phone) and
// how directions are judged. Plain functions, checked by logic.test.ts.

/** mulberry32: the same `seed` (0..1) gives the same draws everywhere. */
export function rng(seed: number) {
  let a = Math.floor(seed * 2 ** 32) | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

// ─── dots ───
/** Board units: 1 wide, TALL high. */
export const TALL = 1.3
export const DOT = 0.115
type At = { x: number; y: number }
/** `tap`: hit it at `at`. `hold`: then follow it to `to` for `ms`. `bad`: leave it alone. `n` is the number shown, `g` its group (one colour). */
export type Dot = At & { at: number; kind: 'tap' | 'hold' | 'bad'; n: number; g: number; to?: At; ms?: number }
/** Between `at` and `end` the next dot shows up when you hit the last. */
export type Rush = { at: number; end: number; pts: At[] }

export function dots(seed: number): { list: Dot[]; rush: Rush[] } {
  const r = rng(seed)
  const list: Dot[] = []
  const rush: Rush[] = []
  let trail: At[] = [{ x: 0.5, y: TALL / 2 }]
  /** Somewhere `near`..`far` from the last one, clear of the ones still on screen. */
  const next = (near: number, far: number, clear = 4): At => {
    const last = trail[0]
    let best = last, gap = -1
    for (let i = 0; i < 60; i++) {
      const p = { x: 0.14 + r() * 0.72, y: 0.14 + r() * (TALL - 0.28) }
      const d = Math.hypot(p.x - last.x, p.y - last.y)
      const g = Math.min(...trail.slice(0, clear).map((q) => Math.hypot(p.x - q.x, p.y - q.y)))
      if (d >= near && d <= far && g > DOT * 2.2) return (trail = [p, ...trail]), p
      if (g > gap) (best = p), (gap = g)
    }
    return (trail = [best, ...trail]), best
  }
  let t = 900, g = 0
  /** A numbered group, one dot every `gap` ms. `end` closes it with a hold, `trap` slips a bad one in. */
  const group = (size: number, gap: number, end: boolean, trap: boolean) => {
    const k = trap ? 1 + Math.floor(r() * (size - 1)) : -1
    for (let n = 1; n <= size; n++) {
      if (n - 1 === k) list.push({ ...next(0.26, 0.6), at: t - gap / 2, kind: 'bad', n: 0, g })
      const hold = end && n === size
      const p = next(0.26, 0.55)
      list.push(hold ? { ...p, at: t, kind: 'hold', n, g, to: next(0.3, 0.5), ms: gap * 1.3 } : { ...p, at: t, kind: 'tap', n, g })
      t += hold ? gap * 2.5 : gap
    }
    t += gap * 0.6
    g++
  }
  const chase = (ms: number) => {
    trail = trail.slice(0, 1)
    rush.push({ at: t, end: t + ms, pts: Array.from({ length: 40 }, () => next(0.3, 0.8, 1)) })
    t += ms + 900
  }
  group(3, 700, false, false)
  group(4, 620, true, false)
  chase(3500)
  group(4, 520, true, true)
  group(5, 480, false, true)
  chase(3500)
  group(4, 420, true, true)
  group(5, 400, false, true)
  return { list: list.sort((a, b) => a.at - b.at), rush }
}

// ─── tilt ───
/** What hits the table and when. `warn` ms of warning, then `ms` of push towards angle `a`, `f` strong. */
export type Trouble = { at: number; kind: 'wind' | 'knock'; a: number; f: number; warn: number; ms: number }
export function troubles(seed: number, duration: number): Trouble[] {
  const r = rng(seed)
  const out: Trouble[] = []
  for (let at = 2500, k = 0; at < duration - 1200; k++) {
    const knock = k % 3 === 2
    const hard = at / duration
    out.push({ at, kind: knock ? 'knock' : 'wind', a: r() * Math.PI * 2, f: 0.8 + hard * 0.7 + r() * 0.3, warn: 900, ms: knock ? 0 : 1100 + hard * 700 })
    at += 2700 - hard * 900 + r() * 700
  }
  return out
}
/** The table's radius: 1, then three bites taken out of it. */
export const tableSize = (k: number) => 1 - 0.13 * Math.min(3, Math.floor(Math.max(0, k) * 4))

// ─── safe ───
/** The numbers of the lock in degrees, each one a good turn away from the last. */
export function combination(seed: number, n = 4) {
  const r = rng(seed)
  const out: number[] = []
  for (let a = 0, k = 0; k < n; k++) out.push((a = wrap(a + (k % 2 ? -1 : 1) * (80 + r() * 130))))
  return out
}

// ─── slice ───
export type Fruit = { at: number; kind: 'lemon' | 'lime' | 'orange' | 'glass'; x: number; vx: number; vy: number; spin: number }
/** Thrown from below in volleys that get bigger. Speeds are in board widths per second. */
export function volleys(seed: number, duration: number): Fruit[] {
  const r = rng(seed)
  const out: Fruit[] = []
  for (let at = 300; at < duration - 1500; ) {
    const hard = at / duration
    const n = 2 + Math.floor(r() * 2 + hard * 3)
    for (let i = 0; i < n; i++) {
      const x = 0.15 + r() * 0.7
      out.push({ at: at + i * 130 * r(), kind: 'lemon', x, vx: (0.5 - x) * (0.3 + r() * 0.7), vy: 1.65 + r() * 0.4, spin: (r() - 0.5) * 6 })
      out.at(-1)!.kind = (['lemon', 'lime', 'orange'] as const)[Math.floor(r() * 3)]
    }
    if (at > 3000 && r() < 0.35 + hard * 0.5) out.push({ at: at + 200, kind: 'glass', x: 0.2 + r() * 0.6, vx: (r() - 0.5) * 0.3, vy: 1.6 + r() * 0.3, spin: (r() - 0.5) * 3 })
    at += 1500 - hard * 500 + r() * 300
  }
  return out
}

// ─── directions, in degrees, clockwise, 0 = the TV ───
export const wrap = (a: number) => ((a % 360) + 360) % 360
/** 0..180 between two directions. */
export const apart = (a: number, b: number) => Math.abs(wrap(a - b + 180) - 180)
type Dirs = Record<string, number>
/** The biggest crowd that fits in `width` degrees (both, when two are as big). One player is no crowd. */
export function crowd(dirs: Dirs, width: number) {
  const ids = Object.keys(dirs)
  const groups = ids.map((a) => ids.filter((b) => wrap(dirs[b] - dirs[a]) <= width))
  const top = Math.max(0, ...groups.map((g) => g.length))
  return top < 2 ? [] : [...new Set(groups.filter((g) => g.length === top).flat())]
}
/** How far apart `n` players must be: half their fair share of the circle, so there is room for drunk aim. */
export const elbow = (n: number) => Math.min(30, 180 / n)
/** Who has nobody closer than `gap`. */
export const loners = (dirs: Dirs, gap: number) => Object.keys(dirs).filter((a) => Object.keys(dirs).every((b) => a === b || apart(dirs[a], dirs[b]) >= gap))
/** Which of `n` things spread around the circle (the first one at the top) a direction points at. */
export const slot = (a: number, n: number) => Math.round(wrap(a) / (360 / n)) % n

// ─── tug ───
/** How far one pull moves the rope (it is won at ±1). Teams of 6 and 7 weigh the same; the rope gets slippery with time. */
export const tug = (strength: number, team: number, together: boolean, k: number) => (strength * (together ? 2 : 1) * (0.16 + 0.2 * k)) / Math.max(1, team)
