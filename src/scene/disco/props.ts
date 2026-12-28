// What stands around the road: the stage in the middle, six districts, the skyline. All of it ends up in one mesh.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion,
  ShaderMaterial, Vector3,
} from 'three'
import type { Mood } from '../../lib/rules'
import { curve, questCurves, tiles } from '../../lib/layout'
import { seeded } from '../models'
import { Kit, type V3 } from './kit'
import { SHOWS } from './floor'

const A = 'disco/arcade/', S = 'disco/skate/', F = 'disco/food/'
export const MODELS = [
  ...['dance-machine', 'claw-machine', 'vending-machine', 'ticket-machine', 'prize-wheel', 'pinball', 'gambling-machine', 'arcade-machine', 'air-hockey', 'basketball-game'].map((n) => A + n),
  ...['rail-curve', 'rail-low', 'bench', 'skateboard'].map((n) => S + n),
  ...['cocktail', 'glass-wine', 'soda-glass', 'cherries'].map((n) => F + n),
]
const PINK = '#ff2f9a', CYAN = '#00d5ff', GOLD = '#ffc531', PURPLE = '#9a4bff', RED = '#ff2438', GREEN = '#2bff9a', DARK = '#150d26', INK = '#0b0716', WHITE = '#fff4fb'
const CHROME = { metal: 1, rough: 0.12 }
const GLASS = { rough: 0.05, metal: 0.25 }

const roads = [curve, ...questCurves.map((q) => q.curve)].flatMap((c) => c.getSpacedPoints(260))
/** Would something `h` tall and `r` wide at x, z hide a road from the camera (always up and towards +z), or stand on it? */
export const hides = (x: number, z: number, r: number, h: number, d = r) =>
  roads.some((p) => Math.abs(p.x - x) < r + 0.95 && p.z < z + d + 0.95 && p.z > z - d - 0.95 - Math.max(0, h - p.y) * 1.05)

const rnd = seeded(80)
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]

/** Placed on the ground, and shouted about in dev when it would hide the road. */
function put(k: Kit, name: string, x: number, z: number, r: number, h: number, yaw: number, draw: () => void, s = 1) {
  if (import.meta.env.DEV && hides(x, z, r, h)) console.warn(`disco prop "${name}" hides the road`)
  k.at({ p: [x, 0, z], r: [0, yaw, 0], s }, draw)
}

// ─── things ───
function speaker(k: Kit, x: number, z: number, h: number, w = 1.5, y = 0, phase = 0.5) {
  k.box(w, h, w * 0.8, DARK, x, y + h / 2, z, { rough: 0.5 })
  const n = Math.max(1, Math.round(h / w))
  for (let i = 0; i < n; i++) {
    const cy = y + (h * (i + 0.5)) / n, R = Math.min(w, h / n) * 0.38, f = z + w * 0.4
    k.cyl(R, R, 0.06, '#241a3a', x, cy, f, { r: [Math.PI / 2, 0, 0], rough: 0.7 }, 18)
    k.torus(R, 0.035, i % 2 ? CYAN : PINK, x, cy, f + 0.03, { glow: 1.8, phase: phase + i * 0.25 })
    k.ball(R * 0.42, '#5a4a80', x, cy, f - R * 0.1, CHROME)
  }
  k.box(w * 1.02, 0.05, w * 0.82, PINK, x, y + h, z, { glow: 0.9 })
}
function bottle(k: Kit, color = '#0d5a34', label = GOLD, foil = GOLD) {
  k.cyl(0.36, 0.36, 1.1, color, 0, 0.55, 0, GLASS, 18)
  k.cyl(0.13, 0.36, 0.42, color, 0, 1.31, 0, GLASS, 18)
  k.cyl(0.115, 0.13, 0.5, foil, 0, 1.75, 0, { ...CHROME, rough: 0.25 })
  k.ball(0.15, foil, 0, 2.02, 0, { ...CHROME, rough: 0.25 })
  k.cyl(0.368, 0.368, 0.46, WHITE, 0, 0.6, 0, { rough: 0.6 }, 18)
  k.cyl(0.372, 0.372, 0.08, label, 0, 0.6, 0, { metal: 1, rough: 0.3 }, 18)
}
function coupe(k: Kit, x: number, y: number, z: number, s = 1, fill = '#ffcf5a') {
  k.at({ p: [x, y, z], s }, () => {
    k.cyl(0.13, 0.13, 0.02, '#dff4ff', 0, 0.01, 0, GLASS, 10)
    k.cyl(0.02, 0.02, 0.24, '#dff4ff', 0, 0.13, 0, GLASS, 6)
    k.cyl(0.2, 0.06, 0.14, fill, 0, 0.3, 0, { ...GLASS, glow: 0.75 }, 12)
    k.torus(0.2, 0.012, '#ffffff', 0, 0.37, 0, { r: [Math.PI / 2, 0, 0], glow: 0.8 })
  })
}
function palm(k: Kit, x: number, z: number, h: number, a: string, b: string) {
  k.at({ p: [x, 0, z] }, () => {
    k.neon([[0, 0, 0], [0.12, h * 0.4, 0], [-0.05, h * 0.75, 0], [0.1, h, 0]], a, { glow: 1.5 }, 0.07)
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t)
      k.neon([[0.1, h, 0], [0.1 + c * 0.6, h + 0.35, s * 0.6], [0.1 + c * 1.2, h + 0.1, s * 1.2], [0.1 + c * 1.5, h - 0.45, s * 1.5]], b, { glow: 1.6 }, 0.05)
    }
    k.cyl(0.35, 0.42, 0.18, DARK, 0, 0.09, 0, { metal: 0.6 })
  })
}
/** A neon drawing on two chrome posts, tipped back towards the camera. */
function neonSign(k: Kit, lines: { pts: V3[]; c: string; round?: boolean }[], w: number, h: number, y = 0.7) {
  k.cyl(0.05, 0.05, y + 0.3, '#8a8fae', -w * 0.3, (y + 0.3) / 2, -0.1, CHROME, 6)
  k.cyl(0.05, 0.05, y + 0.3, '#8a8fae', w * 0.3, (y + 0.3) / 2, -0.1, CHROME, 6)
  k.at({ p: [0, y, 0], r: [-0.45, 0, 0] }, () => {
    k.box(w, h, 0.1, INK, 0, h / 2, -0.08, { rough: 0.3 })
    for (const l of lines) k.neon(l.pts, l.c, { glow: 2.4 }, 0.05, l.round ?? true)
  })
}
const flat = (pts: [number, number][], close = false): V3[] => (close ? [...pts, pts[0]] : pts).map(([x, y]) => [x, y, 0.04])
const heart = (s: number, cy: number): V3[] =>
  Array.from({ length: 25 }, (_, i) => {
    const t = (i / 24) * Math.PI * 2
    return [s * Math.sin(t) ** 3, cy + (s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 15, 0.04] as V3
  })

function balloons(k: Kit, x: number, z: number, n = 5, h = 2.4) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.18 + 0.16 * i, y = h + ((i * 37) % 10) / 12
    const c = [PINK, GOLD, CYAN, '#e8e4ff', PURPLE][i % 5]
    k.ball(0.34, c, x + Math.cos(a) * r, y, z + Math.sin(a) * r, { ...GLASS, metal: 0.55, glow: 0.12, s: [1, 1.18, 1] })
    k.neon([[x, 0.1, z], [x + Math.cos(a) * r * 0.5, y * 0.5, z + Math.sin(a) * r * 0.5], [x + Math.cos(a) * r, y - 0.38, z + Math.sin(a) * r]], '#8a80b0', { glow: 0.2 }, 0.012)
  }
  k.cyl(0.2, 0.25, 0.2, GOLD, x, 0.1, z, CHROME)
}

// ─── the places ───
function stage(k: Kit) {
  k.cyl(4.7, 4.85, 0.07, '#1a1030', 0, 0.035, 0, { rough: 0.2, metal: 0.5 }, 48)
  ;[[4.75, PINK], [3.9, PURPLE], [3.1, CYAN]].forEach(([r, c]) => k.torus(r as number, 0.045, c as string, 0, 0.08, 0, { r: [Math.PI / 2, 0, 0], glow: 1.7 }))
  for (let i = 0; i < 36; i++) k.ball(0.09, GOLD, Math.cos((i / 36) * 6.283) * 4.33, 0.1, Math.sin((i / 36) * 6.283) * 4.33, { glow: 2.6, phase: i / 6 + 0.01 }, 6)
  // an 80s rainbow of neon behind the altar, DJ decks at its foot, speakers on both sides
  ;[PINK, '#ff7a1a', GOLD, GREEN, CYAN, PURPLE].forEach((c, i) => k.torus(3.3 - i * 0.24, 0.075, c, 0, 0.1, -5.3, { glow: 1.7, phase: 0 }, Math.PI))
  k.box(3, 0.95, 0.9, DARK, 0, 0.5, -4.55, { metal: 0.6, rough: 0.25 })
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) k.box(0.26, 0.2, 0.03, [PINK, PURPLE, CYAN][j], -1.2 + i * 0.3, 0.3 + j * 0.25, -4.09, { glow: 1.6, phase: ((i * 5 + j * 3) % 8) / 8 + 0.06 })
  for (const x of [-0.75, 0.75]) k.cyl(0.36, 0.36, 0.05, INK, x, 1, -4.5, { rough: 0.12, metal: 0.4 }, 20), k.cyl(0.12, 0.12, 0.07, x < 0 ? PINK : CYAN, x, 1, -4.5, { glow: 1 }), k.box(0.05, 0.05, 0.5, '#c8cbe0', x + 0.42, 1.05, -4.5, { ...CHROME, r: [0, 0.4, 0] })
  k.box(0.4, 0.08, 0.6, '#3a2c5c', 0, 1, -4.5)
  for (const s of [-1, 1]) speaker(k, s * 4.5, -4.6, 3, 1.3, 0, s > 0 ? 0.5 : 0.9), speaker(k, s * 5.8, -3.9, 1.7, 1.2, 0, 0.3)
}
function dancefloor(k: Kit) {
  put(k, 'dj', -29.5, -13, 4, 4.4, 1.05, () => {
    k.cyl(4, 4.2, 0.5, DARK, 0, 0.25, 0, { rough: 0.25, metal: 0.5 }, 8)
    k.torus(4.05, 0.06, PINK, 0, 0.5, 0, { r: [Math.PI / 2, 0, 0], glow: 1.9 })
    k.box(3.4, 1, 1, '#22123f', 0, 1, 0.6, { metal: 0.5 })
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) k.box(0.27, 0.22, 0.04, [CYAN, PURPLE, PINK][j], -1.42 + i * 0.315, 0.76 + j * 0.27, 1.12, { glow: 1.5, phase: ((i * 3 + j * 5) % 10) / 10 + 0.04 })
    for (const x of [-0.9, 0.9]) k.cyl(0.42, 0.42, 0.06, INK, x, 1.53, 0.55, { rough: 0.12 }, 20), k.cyl(0.14, 0.14, 0.08, GOLD, x, 1.53, 0.55, { glow: 0.8 })
    for (const s of [-1, 1]) speaker(k, s * 2.7, -0.7, 3.4, 1.5, 0.5, 0.5 + s * 0.2)
    // headphones as a giant crown behind the booth
    k.torus(1.25, 0.11, PINK, 0, 2.6, -1.3, { glow: 1.8 }, Math.PI)
    for (const s of [-1, 1]) k.cyl(0.42, 0.42, 0.34, CYAN, s * 1.25, 2.5, -1.3, { r: [0, 0, Math.PI / 2], glow: 0.9 }, 16)
  })
  put(k, 'dance machine', -10.6, -3.4, 1.2, 2.6, 0.5, () => k.model(A + 'dance-machine', { s: 2.7, glow: 0.35 }))
  put(k, 'cassette', -9.4, -9, 1.6, 2.2, 0.25, () =>
    k.at({ p: [0, 0.15, 0], r: [-0.45, 0, 0] }, () => {
      k.box(3, 1.9, 0.4, PURPLE, 0, 0.95, 0, { rough: 0.25 })
      k.box(2.5, 0.95, 0.06, WHITE, 0, 1.15, 0.2), k.box(2.5, 0.2, 0.07, PINK, 0, 1.45, 0.21, { glow: 0.7 }), k.box(1.3, 0.42, 0.08, INK, 0, 0.98, 0.21)
      for (const x of [-0.45, 0.45]) k.cyl(0.17, 0.17, 0.1, WHITE, x, 0.98, 0.23, { r: [Math.PI / 2, 0, 0], glow: 0.4 }, 10)
      k.box(1.6, 0.3, 0.1, '#5a24b0', 0, 0.2, 0.2)
    }))
  put(k, 'record', -13.2, -7, 1.2, 0.3, 0, () => {
    k.cyl(1.15, 1.15, 0.12, INK, 0, 0.12, 0, { rough: 0.1, metal: 0.4 }, 28)
    for (const r of [0.6, 0.8, 1]) k.torus(r, 0.012, '#5a4a80', 0, 0.19, 0, { r: [Math.PI / 2, 0, 0], metal: 1 })
    k.cyl(0.38, 0.38, 0.14, PINK, 0, 0.13, 0, { glow: 0.8 })
  })
  palm(k, -35.5, -6, 4.4, CYAN, PINK)
}
function bar(k: Kit) {
  put(k, 'champagne', -12, 5.6, 1.5, 4.2, 0.2, () => {
    k.cyl(1.35, 1.0, 1.35, '#c8cbe0', 0, 0.7, 0, CHROME, 18)
    k.torus(1.36, 0.07, GOLD, 0, 1.36, 0, { r: [Math.PI / 2, 0, 0], metal: 1, rough: 0.2, glow: 0.3 })
    for (let i = 0; i < 11; i++) k.box(0.42, 0.42, 0.42, '#c8f0ff', Math.cos(i * 2.4) * 0.35 * Math.sqrt(i / 1.4), 1.35 + (i % 3) * 0.08, Math.sin(i * 2.4) * 0.35 * Math.sqrt(i / 1.4), { ...GLASS, r: [i, i * 2, i * 3], glow: 0.25 })
    k.at({ p: [0.1, 0.75, 0], r: [0.15, 0, -0.32], s: 1.6 }, () => bottle(k))
  })
  put(k, 'cocktail', -8.2, 7.6, 1.1, 2.8, 0, () => {
    k.cyl(0.62, 0.68, 0.08, '#dff4ff', 0, 0.06, 0, GLASS, 20), k.cyl(0.07, 0.07, 1.2, '#dff4ff', 0, 0.65, 0, GLASS)
    k.cone(1.05, 1.05, '#ff4fa8', 0, 1.72, 0, { r: [Math.PI, 0, 0], ...GLASS, glow: 0.55 }, 22)
    k.torus(1.07, 0.035, '#ffffff', 0, 2.25, 0, { r: [Math.PI / 2, 0, 0], glow: 1.2 })
    k.model(F + 'cherries', { p: [0.55, 2.2, 0.35], s: 2.4 })
    k.neon([[-0.2, 1.4, 0], [0.7, 2.9, -0.3], [1.2, 3, -0.3]], CYAN, { glow: 1.4 }, 0.06)
  })
  put(k, 'bar counter', -31, 3.2, 2.6, 3.4, 1.35, () => {
    k.box(6, 1.1, 0.9, '#3a1030', 0, 0.55, 1.2, { rough: 0.2 }), k.box(6.3, 0.12, 1.2, GOLD, 0, 1.14, 1.2, { metal: 1, rough: 0.22 })
    k.box(6, 0.07, 0.05, PINK, 0, 0.25, 1.68, { glow: 2 }), k.box(6, 0.07, 0.05, GOLD, 0, 0.85, 1.68, { glow: 1.8 })
    k.box(6, 3.2, 0.4, DARK, 0, 1.6, -0.9)
    for (let j = 0; j < 3; j++) {
      k.box(5.7, 0.06, 0.5, [PINK, GOLD, CYAN][j], 0, 0.95 + j * 0.75, -0.6, { glow: 1.6 })
      for (let i = 0; i < 11; i++) k.at({ p: [-2.6 + i * 0.52, 0.98 + j * 0.75, -0.55], s: 0.28 }, () => bottle(k, pick(['#0d5a34', '#c42a5c', '#2a5ad0', '#d08a1a', '#7a2ad0']), pick([GOLD, PINK, CYAN]), pick([GOLD, '#d8dcf0'])))
    }
    for (let i = 0; i < 5; i++) k.cyl(0.26, 0.26, 0.12, PINK, -2.3 + i * 1.15, 0.8, 2.3, { rough: 0.3 }), k.cyl(0.05, 0.05, 0.78, '#c8cbe0', -2.3 + i * 1.15, 0.4, 2.3, CHROME, 6)
    ;[-2.2, -0.8, 0.9, 2.1].forEach((x, i) => k.model(F + ['cocktail', 'glass-wine', 'soda-glass', 'cocktail'][i], { p: [x, 1.2, 1.2], s: 1.5, glow: 0.3 }))
  })
  put(k, 'martini sign', -14.2, 9.4, 1.1, 2.6, 0.15, () =>
    neonSign(k, [
      { c: PINK, round: false, pts: flat([[-0.75, 1.75], [0.75, 1.75], [0, 0.95]], true) },
      { c: CYAN, round: false, pts: flat([[0, 0.95], [0, 0.25]]) }, { c: CYAN, round: false, pts: flat([[-0.4, 0.22], [0.4, 0.22]]) },
      { c: GREEN, pts: flat([[0.05, 1.3], [0.3, 1.5], [0.75, 2]]) },
    ], 2, 2.1, 0.5))
}
function arcade(k: Kit) {
  ;['arcade-machine', 'pinball', 'claw-machine', 'arcade-machine'].forEach((n, i) =>
    put(k, n, -7.6 + i * 1.75, 11.2 + i * 0.28, 0.75, 1.9, 0, () => {
      k.model(A + n, { s: 2.5, glow: 0.3 })
      k.box(1.5, 0.06, 1.9, [CYAN, PINK, GREEN, GOLD][i], 0, 0.03, 0, { glow: 1.1 })
    }))
  // a pixel invader made of light cubes
  put(k, 'invader', -6.3, 8.9, 1.2, 1.4, 0.15, () =>
    k.at({ p: [0, 0.12, 0], r: [-0.6, 0, 0], s: 0.24 }, () =>
      ['..X.....X..', '...X...X...', '..XXXXXXX..', '.XX.XXX.XX.', 'XXXXXXXXXXX', 'X.XXXXXXX.X', 'X.X.....X.X', '...XX.XX...'].forEach((r, y) =>
        [...r].forEach((c, x) => c === 'X' && k.box(0.94, 0.94, 0.94, GREEN, x - 5, 7.5 - y, 0, { glow: 1.15 }))),
    ))
  ;['vending-machine', 'air-hockey', 'basketball-game', 'ticket-machine', 'dance-machine'].forEach((n, i) => put(k, n, -9 + i * 5.2, 22.4, 1, 2, 0, () => k.model(A + n, { s: 2.4, glow: 0.3 })))
}
function casino(k: Kit) {
  put(k, 'slot machine', 13.6, 4.4, 1.6, 4, -0.2, () => {
    k.box(2.6, 3.1, 1.6, RED, 0, 1.6, 0, { rough: 0.2 }), k.box(2.8, 0.3, 1.8, GOLD, 0, 0.15, 0, { metal: 1, rough: 0.2 }), k.box(2.3, 0.95, 0.1, INK, 0, 2, 0.8)
    for (let i = 0; i < 3; i++) k.box(0.66, 0.8, 0.08, WHITE, (i - 1) * 0.74, 2, 0.85, { glow: 0.35 }), k.neon([[-0.18 + (i - 1) * 0.74, 2.24, 0.93], [0.18 + (i - 1) * 0.74, 2.24, 0.93], [-0.05 + (i - 1) * 0.74, 1.75, 0.93]], RED, { glow: 0.9 }, 0.055, false)
    k.box(2.4, 0.12, 0.8, GOLD, 0, 1.3, 0.9, { metal: 1, rough: 0.2, r: [0.35, 0, 0] })
    k.at({ p: [0, 3.15, 0] }, () => (k.cyl(1.3, 1.3, 1.5, GOLD, 0, 0, 0, { r: [Math.PI / 2, 0, 0], metal: 1, rough: 0.2 }, 24), k.cyl(1.05, 1.05, 1.56, RED, 0, 0, 0, { r: [Math.PI / 2, 0, 0], glow: 0.5 }, 24)))
    for (let i = 0; i < 9; i++) k.ball(0.09, GOLD, Math.cos((i / 8) * Math.PI) * 1.18, 3.15 + Math.sin((i / 8) * Math.PI) * 1.18, 0.8, { glow: 2.4, phase: i / 4 + 0.02 }, 6)
    k.cyl(0.06, 0.06, 1.2, '#d8dcf0', 1.55, 2.2, 0.2, CHROME, 6), k.ball(0.2, RED, 1.55, 2.85, 0.2, { rough: 0.15, glow: 0.4 })
  })
  const chips = (x: number, z: number, n: number, c: string) => {
    for (let i = 0; i < n; i++) k.cyl(0.55, 0.55, 0.14, i % 2 ? c : WHITE, x + ((i * 7) % 3) * 0.04, 0.08 + i * 0.15, z, { rough: 0.3 }, 18)
    k.torus(0.4, 0.03, c, x, 0.09 + n * 0.15, z, { r: [Math.PI / 2, 0, 0], glow: 0.6 })
  }
  put(k, 'chips', 9.8, 5.6, 1.4, 1.5, 0, () => (chips(0, 0, 9, RED), chips(1.15, 0.3, 5, '#1f5bff'), chips(0.4, 1.05, 3, '#0fae5a'), chips(-0.95, 0.7, 4, '#241a3a')))
  put(k, 'cards', 16.9, 1.4, 1.1, 2.4, -0.2, () =>
    [[-0.55, 0.35, RED], [0.1, 0, INK], [0.75, -0.35, RED]].forEach(([x, r, c], i) =>
      k.at({ p: [x as number, 0.15, i * 0.12], r: [-0.4, 0, r as number] }, () => {
        k.box(1.2, 1.75, 0.06, WHITE, 0, 0.95, 0, { rough: 0.4, glow: 0.12 })
        i === 1 ? (k.cone(0.3, 0.5, INK, 0, 1.12, 0.06, { s: [1, 1, 0.2] }), k.cyl(0.05, 0.12, 0.25, INK, 0, 0.75, 0.06)) : k.neon(heart(0.3, 0.98), c as string, { glow: 0.8 }, 0.07)
      })))
  put(k, 'prize wheel', 11.4, 1.2, 1, 2.6, -0.3, () => k.model(A + 'prize-wheel', { p: [0, 0.75, 0], s: 2.3, glow: 0.35 }))
  ;[0, 1, 2].forEach((i) => put(k, 'slots', 25.6 + i * 1.5, 15.8 - i * 1.6, 0.8, 1.9, -0.5, () => k.model(A + 'gambling-machine', { s: 2.3, glow: 0.35 })))
  for (const [x, z, c] of [[8.2, 2.6, WHITE], [9.1, 3.1, RED]] as const) put(k, 'dice', x, z, 0.5, 0.9, x, () => {
    k.box(0.8, 0.8, 0.8, c, 0, 0.42, 0, { rough: 0.2 })
    for (const s of [-0.2, 0.2]) k.cyl(0.08, 0.08, 0.02, c === RED ? WHITE : INK, s, 0.83, s), k.cyl(0.08, 0.08, 0.02, c === RED ? WHITE : INK, -s, 0.83, s)
  })
}
function roller(k: Kit) {
  // the rink: a glossy oval behind rails, wheel tracks and a disco sign
  put(k, 'rink', 32.5, -13.5, 5.6, 1.1, 0, () => {
    k.at({ s: [1.35, 1, 1] }, () => {
      k.cyl(4.4, 4.4, 0.1, '#5a24b0', 0, 0.05, 0, { rough: 0.08, metal: 0.3 }, 40)
      ;[4.4, 3.2, 1.9].forEach((r, i) => k.torus(r, 0.05, [PINK, CYAN, GOLD][i], 0, 0.12, 0, { r: [Math.PI / 2, 0, 0], glow: 1.6 }))
      k.torus(4.4, 0.06, '#d8dcf0', 0, 0.95, 0, { r: [Math.PI / 2, 0, 0], ...CHROME }), k.torus(4.4, 0.04, PINK, 0, 0.6, 0, { r: [Math.PI / 2, 0, 0], glow: 1.5 })
      for (let i = 0; i < 20; i++) k.cyl(0.05, 0.05, 0.95, '#d8dcf0', Math.cos((i / 20) * 6.283) * 4.4, 0.48, Math.sin((i / 20) * 6.283) * 4.4, CHROME, 5)
    })
  })
  // a giant boot on wheels
  put(k, 'skate', 13.2, -3.6, 1.7, 3, -0.7, () => {
    k.box(2.5, 0.2, 0.9, PINK, 0.25, 0.85, 0, { glow: 0.4 }), k.box(2.4, 0.62, 0.85, WHITE, 0.25, 1.25, 0, { rough: 0.2 }), k.ball(0.45, WHITE, 1.35, 1.2, 0, { s: [1, 0.85, 0.95], rough: 0.2 })
    k.cyl(0.55, 0.48, 1.4, WHITE, -0.5, 2.1, 0, { rough: 0.2 }, 14), k.torus(0.55, 0.1, CYAN, -0.5, 2.8, 0, { r: [Math.PI / 2, 0, 0], glow: 1 })
    k.neon([[1.1, 1.62, 0.44], [0.3, 1.45, 0.45], [-0.6, 1.7, 0.5]], PURPLE, { glow: 1.2 }, 0.09)
    for (let i = 0; i < 4; i++) k.neon([[0.1 + i * 0.03, 1.7 + i * 0.26, 0.3], [0.12, 1.75 + i * 0.26, 0], [0.1 + i * 0.03, 1.7 + i * 0.26, -0.3]], GOLD, { glow: 1.1 }, 0.045)
    for (const x of [-0.55, 1.05]) for (const z of [-0.45, 0.45]) k.cyl(0.42, 0.42, 0.3, CYAN, x, 0.42, z, { r: [Math.PI / 2, 0, 0], rough: 0.25, glow: 0.45 }, 18), k.cyl(0.17, 0.17, 0.34, GOLD, x, 0.42, z, { r: [Math.PI / 2, 0, 0], ...CHROME })
  })
  put(k, 'bolt sign', 9.4, -3.7, 1, 2, -0.15, () =>
    neonSign(k, [{ c: GOLD, round: false, pts: flat([[0.35, 1.75], [-0.45, 0.85], [0, 0.85], [-0.3, 0.12], [0.5, 1.05], [0.05, 1.05]], true) }], 1.6, 1.9, 0.35))
  ;[[36.5, -5.5, 0.9], [27.4, -18.2, 0.1]].forEach(([x, z, r]) => put(k, 'bench', x, z, 1, 1, r, () => k.model(S + 'bench', { s: 2, glow: 0.1 })))
  put(k, 'skateboard', 35.6, -3, 0.8, 0.6, 2, () => k.model(S + 'skateboard', { s: 2.4 }))
  palm(k, 38.5, -9.5, 4.4, PURPLE, CYAN)
}
/** A tower with lit windows, mostly on the face the camera sees. */
function tower(k: Kit, x: number, z: number, w: number, d: number, h: number, y = 0, c = '#140c2c') {
  k.box(w, h, d, c, x, y + h / 2, z, { rough: 0.35, metal: 0.35 })
  const lit = pick([GOLD, '#ffb0e0', '#8ad8ff', '#ffd9a0'])
  for (let i = 0; i < Math.floor(w / 0.75); i++)
    for (let j = 0; j < Math.floor(h / 1.05); j++)
      if (rnd() < 0.5) k.add(QUAD, lit, { p: [x - w / 2 + 0.55 + i * 0.75, y + 0.75 + j * 1.05, z + d / 2 + 0.03], s: [0.4, 0.55, 1], glow: 0.35 + rnd() * 0.75 })
}
const QUAD = new BufferGeometry()
QUAD.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3))
QUAD.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: 18 }, (_, i) => +(i % 3 === 2))), 3))

function rooftop(k: Kit) {
  // the buildings that carry the raised part of the road
  for (const p of tiles) if (p.y > 0.5) tower(k, p.x, p.z - 0.1, 1.75, 1.7, p.y - 0.14)
  // and the terrace behind it
  const Y = 2.55
  tower(k, 0, -25.6, 21, 9.6, Y, 0, '#1c1238')
  k.box(21.4, 0.1, 10, '#2a1c50', 0, Y, -25.6, { rough: 0.15, metal: 0.4 })
  for (let i = 0; i < 43; i++) k.ball(0.08, GOLD, -10.5 + i * 0.5, Y + 0.12, -20.75, { glow: 2.2, phase: i / 6 + 0.01 }, 6)
  k.at({ p: [0, Y + 0.05, -25] }, () => {
    // champagne tower
    k.cyl(1.7, 1.9, 0.5, WHITE, 0, 0.25, 0, { rough: 0.3 }, 24), k.torus(1.75, 0.05, GOLD, 0, 0.5, 0, { r: [Math.PI / 2, 0, 0], glow: 1.2 })
    let y = 0.5
    ;[13, 9, 5, 1].forEach((n, l) => {
      const R = [1.35, 0.9, 0.45, 0][l]
      for (let i = 0; i < n; i++) coupe(k, Math.cos((i / n) * 6.283) * R, y, Math.sin((i / n) * 6.283) * R, 1.45)
      y += 0.53
    })
    for (const s of [-1, 1]) {
      k.at({ p: [s * 3, 0, 0.6], r: [0, 0, s * -0.12], s: 1.3 }, () => bottle(k, s > 0 ? '#0d5a34' : '#b01850'))
      // parasols and sofas
      k.at({ p: [s * 7, 0, -0.5] }, () => {
        k.cyl(0.05, 0.05, 2.4, '#d8dcf0', 0, 1.2, 0, CHROME, 6), k.cone(1.6, 0.6, s > 0 ? CYAN : PINK, 0, 2.5, 0, { glow: 0.3 }, 10)
        k.box(2.4, 0.45, 0.8, WHITE, 0, 0.35, 1.7), k.box(2.4, 0.5, 0.25, s > 0 ? PURPLE : PINK, 0, 0.75, 1.35), k.cyl(0.4, 0.4, 0.06, GOLD, 0, 0.6, 2.8, { metal: 1, rough: 0.2 }), k.cyl(0.05, 0.05, 0.55, GOLD, 0, 0.3, 2.8, CHROME)
        coupe(k, 0, 0.62, 2.8)
      })
      balloons(k, s * 9.6, 3.6, 5, 1.8)
    }
  })
  // skyline and a synthwave sunset, for the low cameras
  const sky = [PINK, PURPLE, CYAN]
  for (let i = 0; i < 26; i++) {
    const x = -62 + i * 5 + rnd() * 2, h = 6 + rnd() * 13 + Math.max(0, 8 - Math.abs(Math.abs(x) - 24) * 0.5), w = 3 + rnd() * 2.4
    tower(k, x, -46 - rnd() * 14, w, 3, h, 0, pick(['#120a28', '#1a0f38', '#0e0a24']))
    if (i % 3 === 0) k.box(w + 0.1, 0.12, 3.1, sky[i % 3 === 0 ? (i / 3) % 3 : 0], x, h, -46, { glow: 1.6 })
  }
  for (let i = 0; i < 13; i++) {
    const y = i / 13, half = Math.sqrt(1 - y * y) * 17
    k.box(half * 2, 1.3 - (1 - y) * 0.85, 0.2, `#${new Color('#ff2f9a').lerp(new Color('#ffd23f'), y).getHexString()}`, 0, 3 + y * 17, -74, { glow: 1.15 })
  }
}
/** Small life along the empty parts: bulbs, balloons, mini mirror balls. Only where the road stays visible. */
function filler(k: Kit) {
  let n = 0
  for (let i = 0; i < 900 && n < 34; i++) {
    const x = (rnd() - 0.5) * 66, z = (rnd() - 0.5) * 42 - 1, d = Math.hypot(x, z * 1.3)
    if (d < 9 || (Math.abs(x) < 9 && z > 3) || hides(x, z, 0.7, 1.3) || taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 1)) continue
    taken.push([x, z, 1.6])
    n++
    const c = pick([PINK, CYAN, GOLD, PURPLE])
    if (n % 3 === 0) k.at({ p: [x, 0.5, z] }, () => (mirrors(k, 0.45, 9), k.torus(0.4, 0.05, c, 0, -0.42, 0, { r: [Math.PI / 2, 0, 0], glow: 1.8 })))
    else if (n % 3 === 1) {
      k.cyl(0.06, 0.3, 0.12, '#d8dcf0', x, 0.06, z, CHROME), k.cyl(0.035, 0.035, 1, '#d8dcf0', x, 0.55, z, CHROME, 5)
      k.ball(0.32, c, x, 1.15, z, { glow: 1.5 })
    } else k.torus(0.5, 0.06, c, x, 0.55, z, { glow: 1.7 }), k.torus(0.3, 0.045, WHITE, x, 0.55, z, { glow: 1 })
  }
}
/** Room for something of radius `r` at x, z? Books it when there is. */
export function freeAt(x: number, z: number, r: number, h: number) {
  if (hides(x, z, r, h) || taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)) return false
  taken.push([x, z, r])
  return true
}
/** The nearest place to x, z where something that wide and tall stands clear of roads and props. Books it. */
export function freeSpot(x: number, z: number, r: number, h: number) {
  for (let R = 2; R < 14; R += 0.4)
    for (let a = 0; a < 24; a++) {
      const px = x + Math.cos((a / 12) * Math.PI) * R, pz = z + Math.sin((a / 12) * Math.PI) * R
      if (Math.abs(px) + r > 29 - pz * 0.25 || Math.hypot(px, pz) < 5.5 + r * 0.6 || hides(px, pz, r, h, 0.4) || taken.some(([a, b, q]) => Math.abs(a - px) < q + r && Math.abs(b - pz) < q + 0.7)) continue
      taken.push([px, pz, r])
      return [px, pz] as const
    }
  if (import.meta.env.DEV) console.warn('disco: no free spot near', x, z)
}
const taken: [number, number, number][] = [
  [-29.5, -13, 5], [-10.6, -3.4, 1.8], [-9.4, -9, 2], [-13.2, -7, 1.5], [-12, 5.6, 2], [-8.2, 7.6, 1.5], [-31, 3.2, 4], [-14.2, 9.4, 1.4], [-5, 11.5, 4], [-6.3, 8.9, 1.4],
  [13.6, 4.4, 2], [10.2, 6, 2], [16.9, 1.4, 1.6], [11.4, 1.2, 1.4], [32.5, -13.5, 6.5], [13.2, -3.6, 2.2], [9.4, -3.7, 1.4], [8.6, 2.8, 1.2], [0, -25, 14], [27, 14, 3],
]

export function props() {
  const k = new Kit()
  for (const f of [stage, dancefloor, bar, arcade, casino, roller, rooftop, filler]) f(k)
  const mesh = k.mesh()
  mesh.frustumCulled = false
  return mesh
}

/** The big mirror ball: hundreds of little mirrors, each tilted a hair differently, so they flash one by one. */
export function mirrors(k: Kit, R: number, rows: number) {
  const n = new Vector3(), q = new Quaternion(), z = new Vector3(0, 0, 1), e = new Matrix4()
  k.ball(R * 0.965, '#2a2440', 0, 0, 0, { rough: 0.4, metal: 0.8 }, 24)
  for (let i = 0; i < rows; i++) {
    const lat = ((i + 0.5) / rows) * Math.PI, count = Math.max(4, Math.round(Math.sin(lat) * rows * 2)), size = (Math.PI * R) / rows
    for (let j = 0; j < count; j++) {
      const lon = (j / count) * Math.PI * 2
      n.set(Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon))
      q.setFromUnitVectors(z, n)
      const g = QUAD.clone().scale(size * 0.92, size * 0.92, 1).applyMatrix4(e.makeRotationFromQuaternion(q)).translate(n.x * R, n.y * R, n.z * R)
      const nn = n.clone().add(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.28)).normalize()
      const normals = g.attributes.normal
      for (let v = 0; v < 6; v++) normals.setXYZ(v, nn.x, nn.y, nn.z)
      k.add(g, ['#ffffff', '#f0e8ff', '#dff2ff', '#ffe6f4'][Math.floor(rnd() * 4)], { metal: 1, rough: 0.06, glow: rnd() < 0.08 ? 0.7 : 0.03, phase: rnd() })
    }
  }
}
export function mirrorBall(R = 1.7) {
  const k = new Kit()
  mirrors(k, R, 22)
  k.cyl(0.18, 0.24, 0.24, GOLD, 0, R + 0.06, 0, CHROME), k.cyl(0.035, 0.035, 6, '#c8cbe0', 0, R + 3, 0, CHROME, 5)
  return k.mesh()
}

/** Moving heads around the club: soft additive cones swinging on the beat. */
export function beams() {
  const spots: V3[] = [[-27, 0.5, -16], [-33, 0.5, -4], [-9, 2.6, -28], [9, 2.6, -28], [27, 0.5, -16], [35, 0.5, -4], [-5.8, 1.8, -4], [5.8, 1.8, -4]]
  const geo = new ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(Math.PI) // apex at the lamp, opening along +y
  const gain = { value: 0 }
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uGain: gain },
    vertexShader: `varying float vL; varying float vE; varying vec3 vC;
      void main() {
        vL = position.y; vC = instanceColor;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(mat3(instanceMatrix) * vec3(position.x, 0., position.z) / max(vL, .001));
        vE = abs(dot(n, normalize(cameraPosition - w.xyz)));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `varying float vL; varying float vE; varying vec3 vC; uniform float uGain;
      void main() { gl_FragColor = vec4(vC * pow(vE, 2.2) * pow(1. - vL, 1.6) * .42 * uGain, 1.); }`,
  })
  const object = new InstancedMesh(geo, mat, spots.length)
  object.instanceMatrix.setUsage(DynamicDrawUsage)
  object.frustumCulled = false
  object.renderOrder = 6
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), d = new Vector3(), s = new Vector3(), c = new Color()
  spots.forEach((_, i) => object.setColorAt(i, c.set(PINK)))
  return {
    object,
    update(b: number, power: number, mood: Mood) {
      gain.value = power
      object.visible = power > 0.02
      const pal = SHOWS[mood].colors ?? [PINK, CYAN, GOLD, PURPLE]
      spots.forEach((p, i) => {
        const t = b * 0.19 + i * 1.3
        d.set(-Math.sign(p[0]) * 0.35 + Math.sin(t) * 0.55, 1, 0.15 + Math.sin(t * 0.77 + i) * 0.45).normalize()
        s.set(2.6, 22, 2.6)
        object.setMatrixAt(i, m.compose(new Vector3(...p), q.setFromUnitVectors(up, d), s))
        object.setColorAt(i, c.set(pal[(i + Math.floor(b / 8)) % pal.length]))
      })
      object.instanceMatrix.needsUpdate = object.instanceColor!.needsUpdate = true
    },
  }
}
