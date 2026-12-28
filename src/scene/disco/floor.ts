// The dance floor is a screen: one colour per tile, drawn here on the CPU in time with the beat and sent
// to the shader as a small texture. Cells near the road stay dark, so the way always reads at a glance.
import { Color, DataTexture, LinearFilter, RGBAFormat, ShaderMaterial } from 'three'
import type { Mood } from '../../lib/rules'
import { curve, questCurves } from '../../lib/layout'
import { DOTS, uniforms } from './kit'

export const W = 96
export const H = 72
const N = W * H

/** Four colours per district, in the order of ZONES. */
const PALETTES = [
  ['#ff1f8f', '#a020ff', '#ff5ad0', '#4a1fff'],
  ['#ff9a1f', '#ffc531', '#ff4a2a', '#d81f6a'],
  ['#00d5ff', '#1f5bff', '#20ffb0', '#ff2fd0'],
  ['#ff1f35', '#ffb01f', '#ff1f35', '#0fae5a'],
  ['#a35cff', '#ff5ad0', '#3d6bff', '#20e0d0'],
  ['#3d7bff', '#7ab0ff', '#ffd25a', '#8a3dff'],
]
type Show = { colors?: string[]; gain?: number; speed?: number; only?: Pattern[] }
type Cell = (x: number, z: number, b: number, h: number) => void
let v = 0 // brightness of the cell being drawn…
let k = 0 // …and where it falls in its palette

const mod = (a: number, n: number) => ((a % n) + n) % n
const hash = (x: number, y: number) => mod(Math.sin(x * 127.1 + y * 311.7) * 43758.5453, 1)

/** Text and shapes as bitmaps, one pixel per floor tile. */
function bitmap(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d')!
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  draw(g)
  const px = g.getImageData(0, 0, w, h).data
  return (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && px[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 110
}
const rows = (art: string) => art.trim().split('\n').map((r) => r.trim())
const HEART = rows(`
  .XX...XX.
  XXXX.XXXX
  XXXXXXXXX
  XXXXXXXXX
  .XXXXXXX.
  ..XXXXX..
  ...XXX...
  ....X....`)
const STAR = rows(`
  ....X....
  ....X....
  ...XXX...
  XXXXXXXXX
  .XXXXXXX.
  ..XXXXX..
  ..XXXXX..
  .XX...XX.
  .X.....X.`)
const now = new Date()
const year = now.getFullYear() + (now.getMonth() > 5 ? 1 : 0)
const word = (s: string, size = 17) => {
  const w = Math.ceil(s.length * size * 0.72)
  return { w, at: bitmap(w, 18, (g) => ((g.font = `900 ${size}px "Arial Black", Arial, sans-serif`), g.fillText(s, w / 2, 10))) }
}
const MARQUEE = word(`DISCO  ${year}  80's  `, 16)
const COUNT = ['4', '3', '2', '1'].map((s) => word(s, 19))

const sprite = (art: string[], step: number): Cell => (x, z, b, h) => {
  const gx = mod(x + 48 + Math.floor(b / 4) * 3, step), gz = mod(z + 36, step)
  const on = art[gz]?.[gx] === 'X'
  const id = Math.floor((x + 48) / step) + Math.floor((z + 36) / step)
  const beat = 1 - mod(b, 1)
  v = on ? 0.55 + 0.45 * beat * +(mod(id + Math.floor(b), 2) === 0) : 0.05 + 0.04 * h
  k = id
}
const PATTERNS = {
  checker: (x, z, b) => ((v = mod(x + z + Math.floor(b), 2) ? 0.95 : 0.1), (k = Math.floor(x / 2) + Math.floor(z / 2) + Math.floor(b / 4))),
  rings: (x, z, b) => {
    const r = Math.hypot(x, z * 1.35) / 6 - b / 4
    ;(v = 0.08 + 0.92 * mod(-r, 1) ** 2), (k = -Math.floor(r))
  },
  sweep: (x, z, b) => {
    const r = (x + z * 1.2) / 12 - b / 4
    ;(v = 0.07 + 0.9 * mod(-r, 1) ** 1.6), (k = -Math.floor(r))
  },
  plasma: (x, z, b) => {
    const p = Math.sin(x * 0.27 + b * 0.35) + Math.sin(z * 0.31 - b * 0.27) + Math.sin((x + z) * 0.17 + b * 0.2)
    ;(v = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(p * 3))), (k = p * 1.1 + 4)
  },
  equalizer: (x, z, b) => {
    const c = Math.floor((x + 48) / 3)
    const up = 3 + 19 * Math.abs(Math.sin(c * 1.9 + Math.floor(b) * 2.4)) * (1 - 0.6 * mod(b, 1))
    ;(v = mod(x + 48, 3) < 2 && 13 - z < up ? 0.95 : 0.07), (k = (13 - z) / 7)
  },
  hearts: sprite(HEART, 11),
  stars: sprite(STAR, 11),
  marquee: (x, z, b) => {
    const on = MARQUEE.at(mod(x + b * 3, MARQUEE.w), z + 10)
    ;(v = on ? 1 : 0.09 + 0.05 * +(mod(x + z, 2) === 0)), (k = on ? x / 9 + 40 : 1)
  },
  countdown: (x, z, b) => {
    const c = COUNT[mod(Math.floor(b / 2), 4)]
    const on = c.at(x + c.w / 2, z + 10) || c.at(x + c.w / 2 + 22, z + 10) || c.at(x + c.w / 2 - 22, z + 10)
    ;(v = on ? 1 - 0.5 * mod(b / 2, 1) : 0.1 * (1 - mod(b, 1))), (k = Math.floor(b / 2) + +!on)
  },
  twinkle: (x, z, b, h) => {
    const s = b * 0.5 + h * 7
    ;(v = hash(x + Math.floor(s) * 7, z) > 0.62 ? 1 - mod(s, 1) : 0.05), (k = h * 4)
  },
  spiral: (x, z, b) => {
    const a = (Math.atan2(z * 1.35, x) / Math.PI) * 2 + Math.hypot(x, z * 1.35) / 9 - b / 4
    ;(v = 0.08 + 0.9 * mod(a, 1) ** 1.5), (k = Math.floor(a) + 8)
  },
  squares: (x, z, b) => {
    const r = Math.max(Math.abs(mod(x + 6, 12) - 6), Math.abs(mod(z + 6, 12) - 6))
    ;(v = mod(r - Math.floor(b), 3) === 0 ? 0.95 : 0.08), (k = Math.floor(x / 12) + Math.floor(z / 12) + r)
  },
} satisfies Record<string, Cell>
type Pattern = keyof typeof PATTERNS

/** What the floor plays in each mood: all its patterns in the districts' colours, unless said otherwise. */
export const SHOWS: Record<Mood, Show> = {
  night: {},
  mulled: { colors: ['#ff8a1f', '#ffc531', '#ff3d7a', '#ffdf8a'], only: ['plasma', 'rings', 'twinkle', 'spiral'], speed: 0.75 },
  blizzard: { colors: ['#bfe4ff', '#6aa8ff', '#ffffff', '#3d6bff'], only: ['twinkle', 'sweep', 'plasma'], gain: 0.75 },
  aurora: { colors: ['#ff2fd0', '#20ffb0', '#00d5ff', '#a35cff', '#ffe14a', '#ff5a3d'], only: ['plasma', 'spiral', 'checker', 'rings', 'squares'], gain: 1.15, speed: 1.5 },
  fever: { colors: ['#ffb51f', '#ffd76a', '#ff8a00', '#fff0b0'], only: ['stars', 'rings', 'checker', 'marquee', 'spiral'], gain: 1.1 },
  evil: { colors: ['#ff0a1f', '#b00012', '#ff2a10', '#600008'], only: ['sweep', 'rings', 'squares'], gain: 0.8, speed: 1.4 },
  blackout: { colors: ['#1a2f7a', '#2a1a6a', '#10204a', '#301a70'], only: ['twinkle'], gain: 0.16, speed: 0.5 },
  rush: { colors: ['#00e5ff', '#ffe14a', '#ffffff', '#00a0ff'], only: ['sweep', 'checker', 'equalizer', 'spiral'], speed: 2 },
}
const TOUR = Object.keys(PATTERNS) as Pattern[]

const lin = (hex: string) => new Color(hex).toArray() as [number, number, number]
const zones = PALETTES.map((p) => p.map(lin))
const shows = Object.fromEntries(Object.entries(SHOWS).map(([m, s]) => [m, s.colors?.map(lin)])) as Record<Mood, [number, number, number][] | undefined>

const X = new Int8Array(N), Z = new Int8Array(N), zone = new Uint8Array(N)
const keep = new Float32Array(N), rnd = new Float32Array(N)
const all = [curve, ...questCurves.map((q) => q.curve)].flatMap((c) => c.getSpacedPoints(400))
for (let i = 0; i < N; i++) {
  const x = (X[i] = (i % W) - W / 2), z = (Z[i] = Math.floor(i / W) - H / 2)
  rnd[i] = hash(x, z)
  let d = 99
  for (const p of all) d = Math.min(d, Math.hypot(p.x - x - 0.5, p.z - z - 0.5))
  // the road's surroundings are dim, and the light dies out towards the walls of the club
  const near = Math.min(1, Math.max(0, (d - 1.1) / 1.8))
  const edge = Math.min(1, Math.max(0, (1.62 - Math.hypot(x / 25, z / 17.5)) / 0.5))
  keep[i] = (0.12 + 0.88 * near) * edge * edge * (3 - 2 * edge) * (Math.hypot(x + 0.5, z + 0.5) < 4.4 ? 0 : 1)
  const a = mod((Math.atan2(x * 0.68, z) / Math.PI) * 180 - 210 + (rnd[i] - 0.5) * 9, 360)
  zone[i] = Math.floor(a / 60)
}

const ripples: { x: number; z: number; b: number; c: [number, number, number]; big: number }[] = []
/** A ring of light running outwards from a point: a step on a tile, a star bought. */
export function ripple(x: number, z: number, color: string, beat: number, big = 1) {
  ripples.push({ x, z, b: beat, c: lin(color), big })
  if (ripples.length > 6) ripples.shift()
}

const data = new Uint8Array(N * 4)
export const ledTexture = new DataTexture(data, W, H, RGBAFormat)
ledTexture.magFilter = ledTexture.minFilter = LinearFilter

let shown: Pattern = 'plasma', next: Pattern = 'plasma', since = 0, slot = -1, clock = 0, last = 0, tour = 0, wasMood: Mood = 'night'
let gain = 1
/** Draws the floor for this beat. Every 16 beats another pattern spreads from the centre. */
export function drawFloor(beat: number, mood: Mood, dim: number) {
  const show = SHOWS[mood]
  clock += Math.max(0, Math.min(1, beat - last)) * (show.speed ?? 1)
  last = beat
  gain += ((show.gain ?? 1) * dim - gain) * 0.08
  const s = Math.floor(beat / 16)
  if (s !== slot || mood !== wasMood) {
    slot = s
    wasMood = mood
    shown = next
    const list = show.only ?? TOUR
    next = list[tour++ % list.length]
    since = beat
  }
  const spread = (beat - since) * 14
  const own = shows[mood]
  const pump = 0.72 + 0.28 * (1 - mod(beat, 1)) ** 2
  const was = PATTERNS[shown] as Cell, is = PATTERNS[next] as Cell
  while (ripples.length && beat - ripples[0].b > 7) ripples.shift()
  for (let i = 0; i < N; i++) {
    const q = keep[i]
    if (q < 0.004) continue
    const x = X[i], z = Z[i]
    ;(spread > Math.sqrt(x * x + z * z) + rnd[i] * 5 ? is : was)(x, z, clock, rnd[i])
    const pal = own ?? zones[zone[i]]
    const c = pal[Math.floor(mod(k, pal.length))]
    const e = (0.1 + 0.9 * v) * pump * gain * q
    let r = c[0] * e, g = c[1] * e, bl = c[2] * e
    for (const o of ripples) {
      const age = beat - o.b, dx = x + 0.5 - o.x, dz = z + 0.5 - o.z, w = Math.sqrt(dx * dx + dz * dz) - age * 5 * o.big
      if (w > -2.4 * o.big && w < 0.6) {
        const a = (1 - age / 7) * (1 + w / (2.6 * o.big)) * 0.9 * o.big
        if (a > 0) (r += o.c[0] * a), (g += o.c[1] * a), (bl += o.c[2] * a)
      }
    }
    data[i * 4] = Math.min(255, r * 255)
    data[i * 4 + 1] = Math.min(255, g * 255)
    data[i * 4 + 2] = Math.min(255, bl * 255)
  }
  ledTexture.needsUpdate = true
}

// ─── the screen itself ───
export const floorMaterial = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    ...uniforms(), uLed: { value: ledTexture }, uFog: { value: new Color('#07030f') }, uDensity: { value: 0.008 },
    uSolid: { value: 0.8 }, uSpot: { value: [new Color(), new Color(), new Color(), new Color()] }, uSpots: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vW;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uLed; uniform vec3 uFog, uSpot[4]; uniform float uDensity, uSolid, uSpots;
    varying vec3 vW;
    ${DOTS}
    void main() {
      vec2 g = vW.xz + vec2(${W / 2}., ${H / 2}.);
      vec2 f = fract(g) - .5;
      float aa = max(fwidth(g.x), fwidth(g.y));
      vec3 led = texelFetch(uLed, ivec2(clamp(g, vec2(0.), vec2(${W - 1}., ${H - 1}.))), 0).rgb;
      led *= .75;
      vec3 spill = texture2D(uLed, g / vec2(${W}., ${H}.)).rgb;
      float m = max(abs(f.x), abs(f.y));
      float pane = 1. - smoothstep(.455 - aa, .455 + aa, m);
      float bevel = smoothstep(.34, .455, m) * pane;
      // a lamp under frosted glass: bright in the middle, a lit edge where the light catches the bevel
      vec3 col = led * pane * (.5 + .75 * exp(-dot(f, f) * 7.)) + led * bevel * .35 + spill * (.22 + .3 * (1. - pane));
      vec3 v = normalize(cameraPosition - vW);
      float fres = pow(1. - v.y, 3.);
      col += ballDots(vW) * .5 * (.35 + .65 * pane);
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 c = vec2(cos(uTime * (.21 + fi * .05) + fi * 1.7) * 19., sin(uTime * (.27 - fi * .03) + fi * 2.4) * 12.);
        float d = length(vW.xz - c) / 4.2;
        col += uSpot[i] * (1. - smoothstep(.8, 1.05, d)) * (.35 + .65 * pane) * uSpots;
      }
      col += vec3(.012, .008, .022) * (pane + bevel);
      // per pixel: the plane is two huge triangles, a distance interpolated between their corners fogs everything
      float vD = distance(cameraPosition, vW), fog = 1. - exp(-uDensity * uDensity * vD * vD);
      gl_FragColor = vec4(mix(col, uFog, fog), mix(uSolid - fres * .35 * step(uSolid, .99), 1., fog));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})
