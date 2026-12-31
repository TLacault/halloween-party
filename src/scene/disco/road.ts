// The road and what lies on it, as geometry: ribbons with neon rails, light tiles, gift boxes, bombs, stars, arrows, signs.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DynamicDrawUsage, ExtrudeGeometry, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial, Shape, SRGBColorSpace, Vector3, type CatmullRomCurve3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BOARD, LOOP, QUEST_AT, TILE_INFO, ZONES, ZONE_INFO, questTiles, type Quest, type TileKind } from '../../lib/rules'
import { curve, questCurves, tiles } from '../../lib/layout'
import { iconCanvas } from '../../lib/icons'
import { tx } from '../../lib/settings.svelte'
import { starGeometry } from '../xmas'
import { DOTS, gloss, Kit, uniforms } from './kit'
import { freeSpot } from './props'

const MAIN = '#ff2f9a'
export const QUEST_COLOR: Record<Quest['id'], string> = { vip: '#ffc531', backstage: '#ff7a1a', secret: '#2bff9a', alley: '#ff3344', express: '#00d5ff' }
const up = new Vector3(0, 1, 0)

// ─── ribbons ───
/** Points along a road, `side` units to its left (negative) or right. */
function along(c: CatmullRomCurve3, n: number, side: number, lift: number) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = c.closed ? (i / n) % 1 : i / n
    const p = c.getPointAt(u), d = c.getTangentAt(u).setY(0).normalize()
    return new Vector3(p.x - d.z * side, p.y + lift, p.z + d.x * side)
  })
}
function ribbon(c: CatmullRomCurve3, n: number, w: number, lift: number) {
  const L = along(c, n, -w, lift), R = along(c, n, w, lift), pos: number[] = []
  for (let i = 0; i < n; i++) for (const p of [L[i], R[i + 1], R[i], L[i], L[i + 1], R[i + 1]]) pos.push(p.x, p.y, p.z)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  if (g.attributes.normal.getY(0) < 0) for (let i = 0; i < pos.length / 3; i++) g.attributes.normal.setXYZ(i, 0, 1, 0)
  return g
}
const mainPts = curve.getSpacedPoints(300)
const offMain = (p: Vector3) => mainPts.every((m) => Math.hypot(m.x - p.x, m.z - p.z) > 1.15)

export function roadMesh() {
  const k = new Kit()
  const rails = (c: CatmullRomCurve3, n: number, w: number, color: string, bulb: string, gap: number, side: boolean) => {
    for (const s of [-w, w]) {
      const pts = along(c, n, s, 0.07)
      // Where a side road meets the main one, its rails stop at the main road's edge.
      let run: Vector3[] = []
      const flush = () => {
        if (run.length > 2) k.add(tube(run), color, { glow: side ? 1.5 : 1.7 })
        run = []
      }
      for (const p of pts) !side || offMain(p) ? run.push(p) : flush()
      flush()
      const m = Math.round(c.getLength() / gap)
      along(c, m, s * 1.13, 0.09).forEach((p, i) => (side && !offMain(p)) || (c.closed && i === m) || k.ball(side ? 0.06 : 0.085, bulb, p.x, p.y, p.z, { glow: 2.6, phase: (side ? i / 3 : i / 4) + 0.02 }, 5))
    }
  }
  k.add(ribbon(curve, 420, 1.12, 0.03), '#1b1036', { rough: 0.16, metal: 0.55 })
  rails(curve, 420, 1.12, MAIN, '#ffe2a0', 0.93, false)
  for (const { quest, curve: c } of questCurves) {
    const col = QUEST_COLOR[quest.id], dark = '#' + new Color(col).multiplyScalar(0.1).getHexString()
    k.add(ribbon(c, 90, 0.9, 0.015), dark, { rough: 0.2, metal: 0.4, glow: 0.35 })
    rails(c, 90, 0.9, col, '#ffffff', 0.62, true)
  }
  // little arrow heads between the tiles: which way the road runs
  const head = (c: CatmullRomCurve3, u: number, col: string, i: number) => {
    const p = c.getPointAt(u), d = c.getTangentAt(u)
    k.cone(0.17, 0.3, col, p.x, p.y + 0.1, p.z, { r: [Math.PI / 2, 0, -Math.atan2(d.x, d.z)], s: [1, 1, 0.35], glow: 1.8, phase: -i / 4 + 0.03 }, 3)
  }
  for (let i = 0; i < LOOP; i++) head(curve, (i + 0.5) / LOOP, '#ffd0ea', i)
  for (const { quest, curve: c } of questCurves) {
    const n = questTiles(quest).length + 1
    for (let i = 0; i < n; i++) if (offMain(c.getPointAt((i + 0.5) / n))) head(c, (i + 0.5) / n, QUEST_COLOR[quest.id], i)
    // the gate over its first tile
    const u = 1 / n, p = c.getPointAt(u), d = c.getTangentAt(u)
    k.at({ p: [p.x, p.y, p.z], r: [0, Math.atan2(d.x, d.z), 0] }, () => {
      const col = QUEST_COLOR[quest.id]
      for (const [r, g] of [[1.28, 2], [1.12, 1.2]]) k.neon([[-r, 0, 0], [-r, 1.1, 0], [-r * 0.72, 1.85, 0], [0, 2.2 + r * 0.2, 0], [r * 0.72, 1.85, 0], [r, 1.1, 0], [r, 0, 0]], g > 1.5 ? col : '#ffffff', { glow: g }, g > 1.5 ? 0.085 : 0.03)
      for (const s of [-1, 1]) k.cyl(0.2, 0.26, 0.16, '#241a3a', s * 1.2, 0.08, 0, { metal: 0.8 })
    })
  }
  const mesh = k.mesh()
  mesh.frustumCulled = false
  return mesh
}
/** A neon rail through evenly spaced points. */
function tube(p: Vector3[]) {
  const g = new BufferGeometry(), pos: number[] = [], nor: number[] = [], R = 0.05
  const ring = p.map((c, i) => {
    const d = new Vector3().subVectors(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)]).normalize(), s = new Vector3().crossVectors(d, up).normalize()
    return Array.from({ length: 5 }, (_, j) => {
      const a = (j / 5) * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a))
      return { p: c.clone().addScaledVector(n, R), n }
    })
  })
  for (let i = 0; i < ring.length - 1; i++)
    for (let j = 0; j < 5; j++) {
      const a = ring[i][j], b = ring[i][(j + 1) % 5], c = ring[i + 1][j], d = ring[i + 1][(j + 1) % 5]
      for (const v of [a, c, b, b, c, d]) pos.push(...v.p.toArray()), nor.push(...v.n.toArray())
    }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  return g
}

// ─── tiles ───
const ICON: Record<TileKind, string> = {
  start: 'house', gift: 'gift', punch: 'wine', krampus: 'venetian-mask', duel: 'swords', chimney: 'brick-wall', naughty: 'scroll-text', party: 'party-popper',
  shop: 'shopping-bag', game: 'gamepad-2', jackpot: 'gem', trap: 'bomb',
}
const KINDS = Object.keys(ICON) as TileKind[]
/** Tuned to glow side by side: no two kinds alike, dark enough for the icon's light rim. */
const TILE_COLOR: Partial<Record<TileKind, string>> = { start: '#ffffff', naughty: '#8f86c4', punch: '#ff2f4f' }
const SIZE = 1.42

export function tileMesh() {
  const cell = 192, atlas = document.createElement('canvas')
  atlas.width = cell * 4
  atlas.height = cell * 3
  const g = atlas.getContext('2d')!
  KINDS.forEach((kind, i) => g.drawImage(iconCanvas(ICON[kind], '#ffffff', cell - 24, 2.5), (i % 4) * cell + 12, Math.floor(i / 4) * cell + 12))
  const map = new CanvasTexture(atlas)
  map.anisotropy = 8
  const geo = new RoundedBoxGeometry(SIZE, 0.26, SIZE, 2, 0.07)
  const n = tiles.length, col = new Float32Array(n * 3), edge = new Float32Array(n * 3), icon = new Float32Array(n), c = new Color()
  BOARD.forEach((kind, i) => {
    c.set(TILE_COLOR[kind] ?? TILE_INFO[kind].color).toArray(col, i * 3)
    c.set(QUEST_AT[i] ? QUEST_COLOR[QUEST_AT[i]!.id] : '#ffffff').toArray(edge, i * 3)
    icon[i] = KINDS.indexOf(kind)
  })
  const pulse = new InstancedBufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage)
  geo.setAttribute('iCol', new InstancedBufferAttribute(col, 3))
  geo.setAttribute('iEdge', new InstancedBufferAttribute(edge, 3))
  geo.setAttribute('iIcon', new InstancedBufferAttribute(icon, 1))
  geo.setAttribute('iPulse', pulse)
  const mat = new ShaderMaterial({
    uniforms: { ...uniforms(), uMap: { value: map } },
    vertexShader: /* glsl */ `
      attribute vec3 iCol, iEdge; attribute float iIcon, iPulse;
      varying vec3 vCol, vEdge, vN, vW; varying vec2 vP, vQ; varying float vIcon, vPulse, vY, vSeed;
      void main() {
        vCol = iCol; vEdge = iEdge; vIcon = iIcon; vPulse = iPulse; vP = position.xz / ${SIZE}; vY = position.y; vSeed = instanceMatrix[3].x + instanceMatrix[3].z;
        vec3 p = position; p.y -= .07 * min(1., iPulse);
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vW = w.xyz;
        vQ = w.xz - (modelMatrix * instanceMatrix[3]).xz; // icons stay upright whichever way the road turns
        vN = mat3(instanceMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uBeat, uLights;
      varying vec3 vCol, vEdge, vN, vW; varying vec2 vP, vQ; varying float vIcon, vPulse, vY, vSeed;
      ${DOTS}
      float ink(vec2 q) {
        vec2 u = q / 1.02 + .5;
        if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.;
        return texture2D(uMap, vec2((mod(vIcon, 4.) + u.x) / 4., 1. - (floor(vIcon / 4.) + u.y) / 3.)).a;
      }
      void main() {
        float beat = 1. - fract(uBeat), m = max(abs(vP.x), abs(vP.y)) * 2.;
        vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
        float light = .5 + .5 * min(1.2, uLights);
        vec3 col;
        if (n.y > .7) {
          float glow = .62 + .3 * exp(-dot(vP, vP) * 5.) + .08 * beat;
          col = vCol * glow * light;
          col += vCol * .16 * smoothstep(.02, .0, abs(fract((vP.x + vP.y) * 1.1 + .2) - .5) - .16); // a sheen across the glass
          float rim = smoothstep(.8, .84, m);
          col = mix(col, vEdge * (.75 + .35 * step(.5, fract((vP.x + vP.y) * 1. - uBeat * .5))) * light, rim * .85);
          float a = ink(vQ), hi = ink(vQ + vec2(.022, .026)), lo = ink(vQ - vec2(.022, .026));
          col = mix(col, vec3(.035, .015, .06), max(a, lo * .35) * .93);
          col += (vec3(1.) * .5 + vCol * .3) * max(0., hi - a) * .8;
        } else col = mix(vCol * .28, vCol * 1.2, smoothstep(.02, .1, vY)) * light;
        col += ballDots(vW) * .22;
        col *= 1. + vPulse * .9;
        col += vCol * vPulse * .25;
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new InstancedMesh(geo, mat, n)
  const m = new Matrix4(), q = new Quaternion(), one = new Vector3(1, 1, 1)
  const place = (i: number, s: number) => {
    const p = tiles[i], quest = questCurves.find((x) => x.quest === QUEST_AT[i])
    const u = quest ? (questTiles(quest.quest).indexOf(i) + 1) / (questTiles(quest.quest).length + 1) : i / LOOP
    const d = (quest?.curve ?? curve).getTangentAt(u)
    mesh.setMatrixAt(i, m.compose(new Vector3(p.x, p.y + 0.12, p.z), q.setFromAxisAngle(up, Math.atan2(d.x, d.z)), one.setScalar(s * (quest ? 0.9 : 1))))
    mesh.instanceMatrix.needsUpdate = true
  }
  tiles.forEach((_, i) => place(i, 1))
  mesh.frustumCulled = false
  return { mesh, pulse, place }
}

// ─── pickups ───
function gift(k: Kit, s: number, box: string, ribbon: string, x = 0, y = 0, z = 0, yaw = 0) {
  k.at({ p: [x, y, z], r: [0, yaw, 0], s }, () => {
    k.box(0.8, 0.62, 0.8, box, 0, 0.31, 0, { metal: 0.75, rough: 0.22, glow: 0.4 })
    k.box(0.88, 0.17, 0.88, box, 0, 0.66, 0, { metal: 0.75, rough: 0.18, glow: 0.55 })
    k.box(0.17, 0.78, 0.9, ribbon, 0, 0.38, 0, { rough: 0.3, glow: 0.8 }), k.box(0.9, 0.78, 0.17, ribbon, 0, 0.38, 0, { rough: 0.3, glow: 0.8 })
    for (const t of [-1, 1]) k.torus(0.17, 0.055, ribbon, t * 0.2, 0.9, 0, { r: [0, 0, t * 0.5], s: [1.25, 0.8, 1.4], glow: 0.9 })
    k.ball(0.09, ribbon, 0, 0.82, 0, { glow: 1 })
  })
}
const instanced = (k: Kit, n: number) => {
  const mesh = new InstancedMesh(k.geometry(), gloss, n)
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  return mesh
}
/** Three sizes of present (1-2, 3-4, 5 and more) and the bomb nobody wants. */
export function pickups() {
  const small = new Kit(), mid = new Kit(), big = new Kit(), bad = new Kit()
  gift(small, 1, '#ff3fa4', '#ffe27a')
  gift(mid, 1.05, '#00c8ff', '#ffffff')
  gift(mid, 0.62, '#ff3fa4', '#ffe27a', 0.08, 0.8, 0, 0.6)
  gift(big, 1.2, '#ffb81f', '#ff2f9a')
  gift(big, 0.75, '#a04bff', '#ffffff', -0.1, 0.92, 0, 0.5)
  gift(big, 0.5, '#00c8ff', '#ffe27a', 0.62, 0, 0.55, 0.9)
  bad.ball(0.42, '#160509', 0, 0.5, 0, { rough: 0.18, metal: 0.5 }, 14)
  for (let i = 0; i < 14; i++) {
    const y = 1 - ((i + 0.5) / 14) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, d = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
    const e = new Quaternion().setFromUnitVectors(up, d)
    bad.add(cone(e, d), '#ff1f2f', { p: [0, 0.5, 0], glow: 1.5 })
  }
  bad.torus(0.43, 0.035, '#ff1f2f', 0, 0.5, 0, { r: [Math.PI / 2, 0, 0], glow: 2.4 })
  for (const s of [-1, 1]) bad.box(0.17, 0.07, 0.05, '#ff3a2a', s * 0.15, 0.58, 0.39, { r: [0, 0, s * 0.45], glow: 2.6 })
  return [small, mid, big, bad].map((k) => instanced(k, tiles.length))
}
const cone = (q: Quaternion, d: Vector3) =>
  new CylinderGeometry(0, 0.1, 0.24, 5).applyMatrix4(new Matrix4().makeRotationFromQuaternion(q)).translate(d.x * 0.5, d.y * 0.5, d.z * 0.5)

const horn = (s: number) => new CylinderGeometry(0, 0.13, 0.55, 6).rotateZ(-s * 0.45).translate(s * 0.42, 0.72, 0)

const MAX_STARS = 16
/** Golden stars paved with little mirrors, and the pillar of light over each. */
export function stars() {
  const k = new Kit()
  k.add(starGeometry(1, 0.46, 0.24), '#ffc02a', { metal: 1, rough: 0.14, glow: 0.55 })
  k.add(starGeometry(0.72, 0.33, 0.36), '#ffe9a0', { metal: 1, rough: 0.05, glow: 0.35 })
  for (const z of [-0.24, 0.24]) k.ball(0.2, '#ffffff', 0, 0, z, { metal: 1, rough: 0.05, glow: 0.3 }, 8)
  for (let i = 0; i < 5; i++) for (const s of [-0.17, 0.17]) k.ball(0.075, '#ffffff', Math.sin((i / 5) * 6.283) * 0.8, Math.cos((i / 5) * 6.283) * 0.8, s, { glow: 2.4, phase: i / 5 + 0.05 }, 6)
  const mesh = instanced(k, MAX_STARS)
  // Cursed: the same star gone red and spiky, with horns.
  const e = new Kit()
  e.add(starGeometry(1.08, 0.3, 0.24), '#d6001c', { metal: 0.6, rough: 0.25, glow: 0.9 })
  e.add(starGeometry(0.62, 0.2, 0.38), '#1a0006', { metal: 0.4, rough: 0.3 })
  for (const s of [-1, 1]) e.add(horn(s), '#ff5a3a', { glow: 0.8 })
  for (const z of [-0.21, 0.21]) for (const s of [-1, 1]) e.ball(0.085, '#ffd23f', s * 0.17, 0.06, z, { glow: 3 }, 6)
  const bad = instanced(e, MAX_STARS)
  const beam = new InstancedMesh(
    new CylinderGeometry(0.34, 0.62, 13, 20, 1, true).translate(0, 6.5, 0),
    new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...uniforms(), uBad: { value: 0 } },
      vertexShader: `varying float vL, vE; void main() { vL = uv.y; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vE = abs(dot(normalize(mat3(instanceMatrix) * normal), normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying float vL, vE; uniform float uTime, uBad; void main() {
        float s = .75 + .25 * sin(vL * 30. - uTime * 5.); gl_FragColor = vec4(mix(vec3(1., .74, .22), vec3(1., .05, .08), uBad) * pow(vE, 1.6) * pow(1. - vL, 1.7) * .85 * s, 1.); }`,
    }),
    MAX_STARS,
  )
  beam.count = 0
  beam.frustumCulled = false
  beam.renderOrder = 5
  return { mesh, bad, beam }
}

/** The arrow that floats over each way out of a fork. Points along +z. */
export function arrows() {
  const s = new Shape()
  ;[[0, 1.1], [0.85, 0.1], [0.36, 0.1], [0.36, -0.9], [-0.36, -0.9], [-0.36, 0.1], [-0.85, 0.1]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  const k = new Kit()
  const plate = new ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }).rotateX(Math.PI / 2)
  k.add(plate, '#ffffff', { glow: 0.85, rough: 0.2 })
  const mesh = instanced(k, 2)
  mesh.setColorAt(0, new Color())
  mesh.setColorAt(1, new Color())
  return mesh
}

// ─── signs ───
// Placed as the module loads, before the small decor (props.ts, filler) takes what room is left.
const SIGNS = [
  ...[...new Set(ZONES)].filter((z) => !!z).map((z) => {
    const i = ZONES.indexOf(z) + 6
    return { icon: ZONE_INFO[z!].icon, name: ZONE_INFO[z!].name, color: ZONE_INFO[z!].color, at: tiles[i], w: 6.4 }
  }),
  ...questCurves.map(({ quest }) => ({ icon: quest.icon, name: quest.name, color: QUEST_COLOR[quest.id], at: tiles[questTiles(quest)[0]], w: 5 })),
].map((s) => ({ ...s, spot: freeSpot(s.at.x, s.at.z, s.w / 2, s.w * 0.155 + 0.3) }))
/** Name boards: one per district and per side road, all on one texture. `draw` repaints them (language change). */
export function signs() {
  const W = 1024, ROW = 176, c = document.createElement('canvas')
  c.width = W
  c.height = ROW * SIGNS.length
  const g = c.getContext('2d')!
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const k = new Kit(), pos: number[] = [], uv: number[] = []
  SIGNS.forEach((s, i) => {
    const h = (s.w * ROW) / W, spot = s.spot
    if (!spot) return
    const m = new Matrix4().compose(new Vector3(spot[0], 0.35, spot[1]), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.75), new Vector3(1, 1, 1))
    k.at({ p: [spot[0], 0.35, spot[1]], r: [-0.75, 0, 0] }, () => {
      k.box(s.w + 0.2, h + 0.2, 0.14, '#0b0716', 0, h / 2, -0.1, { rough: 0.25, metal: 0.3 })
      const x = s.w / 2 + 0.08
      k.neon([[-x, -0.08, 0], [x, -0.08, 0], [x, h + 0.08, 0], [-x, h + 0.08, 0], [-x, -0.08, 0]], s.color, { glow: 1.9 }, 0.045, false)
    })
    const v = (x: number, y: number) => pos.push(...new Vector3(x, y, 0.01).applyMatrix4(m).toArray()), y0 = 1 - (i + 1) / SIGNS.length, y1 = 1 - i / SIGNS.length
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) v((a - 0.5) * s.w, b * h), uv.push(a, b ? y1 : y0)
  })
  const text = new BufferGeometry()
  text.setAttribute('position', new Float32BufferAttribute(pos, 3))
  text.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const mesh = k.mesh()
  mesh.add(new Mesh(text, mat))
  function draw() {
    g.clearRect(0, 0, c.width, c.height)
    SIGNS.forEach((s, i) => {
      const y = i * ROW + ROW / 2, label = tx(...s.name).toUpperCase()
      let size = 92
      do g.font = `800 ${size}px Unbounded, sans-serif`
      while (g.measureText(label).width > W - 210 && (size -= 4) > 30)
      const w = g.measureText(label).width + 130, x = (W - w) / 2
      g.textBaseline = 'middle'
      g.drawImage(iconCanvas(s.icon, s.color, 104, 2.4), x, y - 52)
      g.shadowColor = s.color
      g.shadowBlur = 22
      g.fillStyle = '#ffffff'
      for (let n = 0; n < 2; n++) g.fillText(label, x + 130, y + 4)
      g.shadowBlur = 0
    })
    map.needsUpdate = true
  }
  return { mesh, mat, draw }
}
