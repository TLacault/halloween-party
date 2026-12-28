// The disco cast and its ride: ten dancers and a convertible, each one merged mesh in the shared glossy material.
import { Box3, BufferGeometry, ConeGeometry, Group, type Mesh, TorusGeometry, Vector3 } from 'three'
import { clips } from '../cast'
import { Kit, type Look } from './kit'
import { mirrors } from './props'

const GOLD = '#ffc02a', CHROME: Look = { metal: 1, rough: 0.12 }, MATT: Look = { rough: 0.6 }, LIT: Look = { glow: 2 }
const flat = (g: BufferGeometry) => ((g = g.toNonIndexed()), g.computeVertexNormals(), g)

type Pose = 'down' | 'up' | 'hip' | 'out'
type Body = { skin: string; top: string; legs?: string; shoes?: string; flare?: boolean; sleeve?: string; left?: Pose; right?: Pose; cloth?: Look; bare?: boolean }

/** A chunky dancer, about 1.2 tall, facing +z: feet at 0, hips at .34, shoulders at .7, head 0.48 wide around y = .96. */
function dancer(k: Kit, b: Body) {
  const cloth = b.cloth ?? { rough: 0.45 }, legs = b.legs ?? b.top
  for (const x of [-0.12, 0.12]) {
    b.flare
      ? k.cyl(0.085, 0.145, 0.3, legs, x, 0.21, 0, cloth, 10)
      : k.box(0.17, 0.3, 0.19, legs, x, 0.21, 0, cloth)
    k.box(0.17, 0.09, 0.27, b.shoes ?? '#ffffff', x, 0.045, 0.035, { rough: 0.25 })
  }
  k.box(0.44, 0.38, 0.29, b.top, 0, 0.52, 0, cloth)
  const arm = (s: number, pose: Pose) => {
    // hinge at the shoulder; the arm hangs along -y before it turns
    const r = { down: 0.16, up: 2.45, hip: 0.75, out: 1.45 }[pose]
    k.at({ p: [s * 0.23, 0.66, 0], r: [pose === 'up' ? -0.25 : pose === 'out' ? -0.5 : 0, 0, s * r] }, () => {
      k.box(0.13, 0.3, 0.14, b.sleeve ?? b.top, 0, -0.13, 0, cloth)
      k.ball(0.075, b.skin, 0, -0.31, 0, MATT, 8)
    })
  }
  arm(-1, b.right ?? 'down')
  arm(1, b.left ?? 'down')
  if (!b.bare) {
    k.box(0.48, 0.42, 0.42, b.skin, 0, 0.94, 0, MATT)
    for (const s of [-1, 1]) k.ball(0.055, b.skin, s * 0.245, 0.93, 0, MATT, 7)
  }
}
/** Big eyes and a smile; `y` is the middle of the face, `z` its front. */
function face(k: Kit, z = 0.212, y = 0.94, o: { eyes?: boolean; lips?: string } = {}) {
  if (o.eyes !== false)
    for (const s of [-1, 1]) {
      k.ball(0.052, '#1a0f22', s * 0.115, y + 0.02, z, { s: [0.85, 1.25, 0.35], rough: 0.15 }, 10)
      k.ball(0.018, '#ffffff', s * 0.115 + 0.016, y + 0.05, z + 0.018, { glow: 0.8 }, 6)
    }
  k.add(new TorusGeometry(0.062, 0.016, 5, 10, Math.PI), o.lips ?? '#5a1a2a', { p: [0, y - 0.09, z], r: [0, 0, Math.PI], rough: 0.4 })
}
function shades(k: Kit, color: string, frame: string, z = 0.225, y = 0.975, star = false) {
  for (const s of [-1, 1]) {
    if (star) {
      for (let i = 0; i < 5; i++) k.add(new ConeGeometry(0.05, 0.12, 4), frame, { p: [s * 0.125 + Math.sin(i * 1.2566) * 0.075, y + Math.cos(i * 1.2566) * 0.075, z], r: [0, 0, -i * 1.2566], s: [1, 1, 0.45], glow: 0.7, rough: 0.2 })
      k.ball(0.075, color, s * 0.125, y, z + 0.012, { s: [1, 1, 0.35], ...CHROME })
    } else k.box(0.19, 0.125, 0.045, frame, s * 0.112, y, z, { glow: 0.3, rough: 0.2 }), k.box(0.15, 0.088, 0.03, color, s * 0.112, y, z + 0.016, { metal: 0.9, rough: 0.08 })
    k.box(0.02, 0.03, 0.26, frame, s * 0.245, y, z - 0.12)
  }
  k.box(0.08, 0.025, 0.03, frame, 0, y + 0.01, z)
}

const CAST: Record<string, (k: Kit) => void> = {
  'disco-afro': (k) => {
    dancer(k, { skin: '#8a5230', top: '#ff7a1a', legs: '#ff2f9a', shoes: '#ffffff', flare: true, right: 'up', left: 'hip' })
    k.box(0.17, 0.3, 0.02, '#8a5230', 0, 0.56, 0.143, MATT) // open collar and medallion
    for (const s of [-1, 1]) k.box(0.13, 0.2, 0.035, '#ffd23f', s * 0.11, 0.65, 0.145, { r: [0, 0, s * 0.55] })
    k.cyl(0.055, 0.055, 0.025, GOLD, 0, 0.5, 0.165, { r: [Math.PI / 2, 0, 0], glow: 0.5, ...CHROME })
    k.ball(0.4, '#2a1420', 0, 1.2, -0.05, { rough: 0.9, s: [1.08, 0.98, 0.95] }, 16)
    for (const s of [-1, 1]) k.ball(0.22, '#2a1420', s * 0.27, 1.02, -0.06, { rough: 0.9 }, 10)
    face(k, 0.212, 0.92, { eyes: false })
    shades(k, '#ff2f9a', GOLD, 0.225, 0.95, true)
  },
  'disco-diva': (k) => {
    dancer(k, { skin: '#f0b58a', top: '#ffc02a', legs: '#ffc02a', shoes: '#ff2f9a', left: 'up', right: 'out', sleeve: '#f0b58a', cloth: { metal: 0.9, rough: 0.28, glow: 0.12 } })
    k.add(flat(new ConeGeometry(0.4, 0.52, 14, 4, true)), '#ffb81f', { p: [0, 0.35, 0], metal: 1, rough: 0.2, glow: 0.15 })
    for (let i = 0; i < 16; i++) k.ball(0.085, i % 2 ? '#ff3fa4' : '#ff7ac6', Math.cos(i * 0.42 - 1.6) * 0.34, 0.72 - Math.abs(i - 7.5) * 0.02, Math.sin(i * 0.42 - 1.6) * 0.22, { rough: 0.9, glow: 0.25 }, 6) // feather boa
    for (const [x, y, z, r] of [[0, 1.2, -0.06, 0.3], [-0.24, 1.12, -0.04, 0.2], [0.24, 1.12, -0.04, 0.2], [-0.28, 0.9, -0.1, 0.18], [0.28, 0.9, -0.1, 0.18], [0.1, 1.36, -0.05, 0.17], [-0.12, 1.33, -0.05, 0.17]]) k.ball(r, '#ffe27a', x, y, z, { rough: 0.6 }, 9)
    face(k, 0.212, 0.93, { lips: '#ff1f6a' })
    for (const s of [-1, 1]) k.box(0.1, 0.025, 0.02, '#00d5ff', s * 0.115, 1.03, 0.216, { r: [0, 0, s * 0.25], glow: 0.9 }), k.torus(0.05, 0.014, GOLD, s * 0.25, 0.83, 0.04, CHROME)
  },
  'disco-dj': (k) => {
    dancer(k, { skin: '#c98a5a', top: '#2a1a5a', legs: '#1a1030', shoes: '#00d5ff', left: 'up', right: 'out' })
    ;[0.1, 0.2, 0.14, 0.24, 0.12].forEach((h, i) => k.box(0.045, h, 0.02, ['#ff2f9a', '#ffc531', '#20ffb0', '#00d5ff', '#a35cff'][i], (i - 2) * 0.07, 0.42 + h / 2, 0.15, { glow: 1.8, phase: i / 5 + 0.05 }))
    k.box(0.52, 0.14, 0.46, '#ff2f9a', 0, 1.17, 0), k.box(0.44, 0.04, 0.24, '#ff2f9a', 0, 1.12, 0.3) // cap
    k.torus(0.3, 0.04, '#e8ecff', 0, 0.98, 0, CHROME, Math.PI)
    for (const s of [-1, 1]) k.cyl(0.14, 0.14, 0.09, '#1a1030', s * 0.29, 0.94, 0, { r: [0, 0, Math.PI / 2] }), k.torus(0.1, 0.02, '#00d5ff', s * 0.34, 0.94, 0, { r: [0, Math.PI / 2, 0], glow: 2.2 })
    k.at({ p: [-0.55, 0.62, 0.2], r: [1.1, 0, 0.4] }, () => (k.cyl(0.2, 0.2, 0.02, '#0a0612', 0, 0, 0, { rough: 0.15, metal: 0.4 }, 20), k.cyl(0.075, 0.075, 0.03, '#ffc531', 0, 0, 0, { glow: 0.8 })))
    face(k)
  },
  'disco-skater': (k) => {
    k.at({ p: [0, 0.12, 0] }, () => {
      dancer(k, { skin: '#f2c39b', top: '#20e0d0', legs: '#f2c39b', shoes: '#ffffff', left: 'out', right: 'up', sleeve: '#f2c39b' })
      k.box(0.42, 0.14, 0.27, '#ff7a1a', 0, 0.36, 0)
      for (const s of [-1, 1]) {
        k.box(0.185, 0.13, 0.205, '#ffffff', s * 0.12, 0.15, 0, MATT), k.box(0.19, 0.03, 0.21, '#ff2f9a', s * 0.12, 0.18, 0)
        k.box(0.13, 0.09, 0.03, '#ffc531', s * 0.12, 0.27, 0.1) // knee pads
        for (const z of [-0.07, 0.13]) for (const w of [-0.06, 0.06]) k.cyl(0.06, 0.06, 0.045, '#ff2f9a', s * 0.12 + w, -0.05, z, { r: [0, 0, Math.PI / 2], glow: 0.7 }, 10)
      }
      ;['#ff2f9a', '#ffc531', '#a35cff'].forEach((c, i) => k.box(0.45, 0.045, 0.295, c, 0, 0.6 - i * 0.05, 0, { glow: 0.5 }))
      k.ball(0.27, '#a0401a', 0, 1.13, -0.04, { rough: 0.7, s: [1.02, 0.6, 0.98] })
      k.torus(0.255, 0.035, '#ffc531', 0, 1.06, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.9, 1], glow: 0.8 })
      for (let i = 0; i < 4; i++) k.ball(0.13 - i * 0.02, '#a0401a', 0.06 + i * 0.09, 1.34 + (i === 1 ? 0.03 : -i * 0.035), -0.16 - i * 0.06, { rough: 0.7 }, 8) // ponytail
      face(k)
    })
  },
  'disco-king': (k) => {
    dancer(k, { skin: '#f0b58a', top: '#fff8ea', shoes: '#ffffff', flare: true, right: 'hip', left: 'up', cloth: { rough: 0.35 } })
    k.box(0.2, 0.26, 0.02, '#f0b58a', 0, 0.6, 0.143, MATT)
    for (const s of [-1, 1]) {
      k.box(0.07, 0.24, 0.24, '#fff8ea', s * 0.2, 0.78, -0.03, { r: [0, s * 0.3, -s * 0.35] }) // stand-up collar
      for (let i = 0; i < 4; i++) k.ball(0.022, GOLD, s * 0.15, 0.66 - i * 0.055, 0.15, { glow: 0.7, ...CHROME }, 6), k.ball(0.02, ['#ff1f35', '#2f6bff'][i % 2], s * 0.19, 0.1 + i * 0.065, 0.1, { glow: 0.9 }, 6)
    }
    k.box(0.47, 0.09, 0.32, GOLD, 0, 0.37, 0, { glow: 0.2, ...CHROME }), k.ball(0.06, '#ff1f35', 0, 0.37, 0.165, { glow: 0.6, s: [1, 1, 0.5] })
    k.box(0.52, 0.2, 0.46, '#14101f', 0, 1.15, -0.03, { rough: 0.25 }), k.ball(0.19, '#14101f', 0.03, 1.27, 0.15, { rough: 0.2, s: [1.35, 0.75, 0.8] }, 12) // the quiff
    for (const s of [-1, 1]) k.box(0.04, 0.2, 0.14, '#14101f', s * 0.245, 0.93, 0.1)
    face(k, 0.212, 0.92, { eyes: false })
    shades(k, '#a04b1f', GOLD, 0.225, 0.96)
  },
  'disco-robot': (k) => {
    dancer(k, { skin: '#c8d2e8', top: '#aebad6', legs: '#8896b8', shoes: '#ff2f9a', left: 'out', right: 'up', bare: true, cloth: { metal: 0.95, rough: 0.2 } })
    k.box(0.28, 0.2, 0.03, '#0a0616', 0, 0.55, 0.145, { rough: 0.15 })
    for (let i = 0; i < 9; i++) k.box(0.06, 0.035, 0.02, ['#ff2f9a', '#ffc531', '#20ffb0'][i % 3], ((i % 3) - 1) * 0.08, 0.49 + Math.floor(i / 3) * 0.055, 0.165, { glow: 2, phase: i / 9 + 0.03 })
    k.cyl(0.09, 0.09, 0.08, '#5a6488', 0, 0.75, 0, CHROME)
    k.box(0.54, 0.4, 0.42, '#c8d2e8', 0, 0.98, 0, { metal: 0.95, rough: 0.16 }), k.box(0.44, 0.24, 0.03, '#0a0616', 0, 0.99, 0.21, { rough: 0.1 })
    for (const s of [-1, 1]) {
      k.box(0.1, 0.1, 0.02, '#00e5ff', s * 0.11, 1.02, 0.23, { glow: 2.6 })
      k.cyl(0.07, 0.07, 0.07, '#ff2f9a', s * 0.29, 0.98, 0, { r: [0, 0, Math.PI / 2], glow: 0.7 })
    }
    k.box(0.2, 0.025, 0.02, '#00e5ff', 0, 0.91, 0.23, { glow: 2.2 })
    k.cyl(0.015, 0.015, 0.2, '#c8d2e8', 0, 1.27, 0, CHROME), k.ball(0.055, '#ff2f9a', 0, 1.39, 0, { ...LIT, phase: 0.5 }, 8)
  },
  'disco-punk': (k) => {
    dancer(k, { skin: '#f7d2b5', top: '#1c1426', legs: '#d8162f', shoes: '#1c1426', left: 'up', right: 'hip', cloth: { rough: 0.25, metal: 0.2 } })
    k.box(0.2, 0.34, 0.02, '#ffffff', 0, 0.54, 0.143, MATT), k.box(0.13, 0.13, 0.02, '#ff2f9a', 0, 0.55, 0.152, { r: [0, 0, 0.785], glow: 0.7 })
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) k.add(new ConeGeometry(0.022, 0.06, 5), '#e8ecff', { p: [s * (0.13 + i * 0.05), 0.73, 0.03 - i * 0.02], ...CHROME })
      for (const y of [0.13, 0.21, 0.29]) k.box(0.178, 0.018, 0.197, '#ffc531', s * 0.12, y, 0)
    }
    for (let i = 0; i < 7; i++) k.at({ p: [0, 1.12, 0], r: [(i - 2.6) * 0.42, 0, 0] }, () => k.cone(0.1, 0.4 - Math.abs(i - 2.5) * 0.025, i % 2 ? '#ff2fd0' : '#ff5ae0', 0, 0.2, 0, { s: [0.55, 1, 1], glow: 0.55, rough: 0.5 }, 6))
    face(k)
    for (const s of [-1, 1]) k.box(0.12, 0.028, 0.02, '#1c1426', s * 0.12, 1.045, 0.215, { r: [0, 0, -s * 0.3] })
    k.torus(0.03, 0.01, GOLD, 0.27, 0.87, 0.02, CHROME)
  },
  'disco-astro': (k) => {
    dancer(k, { skin: '#ff7a1a', top: '#f4f6ff', shoes: '#ff7a1a', left: 'up', right: 'out', bare: true, cloth: { rough: 0.4 } })
    k.box(0.36, 0.4, 0.18, '#c4cce6', 0, 0.58, -0.22), k.box(0.26, 0.15, 0.04, '#2a3a7a', 0, 0.55, 0.15)
    ;['#ff2f35', '#20ffb0', '#00d5ff'].forEach((c, i) => k.ball(0.026, c, (i - 1) * 0.075, 0.55, 0.175, { glow: 2.4, phase: i / 3 + 0.1 }, 6))
    k.torus(0.2, 0.045, '#ff7a1a', 0, 0.74, 0, { r: [Math.PI / 2, 0, 0] })
    k.ball(0.34, '#f4f6ff', 0, 1.02, 0, { rough: 0.25 }, 18), k.ball(0.285, '#ffb01f', 0, 1.03, 0.115, { metal: 1, rough: 0.06, s: [1, 0.82, 0.9], glow: 0.08 }, 18)
    for (const s of [-1, 1]) k.cyl(0.08, 0.08, 0.08, '#ff7a1a', s * 0.34, 1.02, 0, { r: [0, 0, Math.PI / 2] })
    k.cyl(0.012, 0.012, 0.16, '#c4cce6', 0.24, 1.36, 0), k.ball(0.04, '#ff2f35', 0.24, 1.45, 0, LIT, 7)
  },
  'disco-ball': (k) => {
    dancer(k, { skin: '#ffffff', top: '#1a1030', shoes: '#0a0612', left: 'hip', right: 'up', bare: true, cloth: { rough: 0.25, metal: 0.3 } })
    k.box(0.17, 0.32, 0.02, '#ffffff', 0, 0.56, 0.143, MATT)
    for (const s of [-1, 1]) k.box(0.06, 0.3, 0.03, '#a35cff', s * 0.11, 0.57, 0.15, { r: [0, 0, s * 0.2], glow: 0.3 }), k.cone(0.065, 0.12, '#ff2f9a', s * 0.06, 0.71, 0.17, { r: [0, 0, s * Math.PI / 2], glow: 0.9 }, 5)
    k.at({ p: [0, 1.06, 0] }, () => mirrors(k, 0.34, 11))
    shades(k, '#1a0f2a', '#ff2f9a', 0.33, 1.08)
    k.torus(0.05, 0.016, GOLD, 0, 1.44, 0, CHROME)
  },
  'disco-bottle': (k) => {
    for (const s of [-1, 1]) {
      k.box(0.13, 0.16, 0.15, '#ffffff', s * 0.13, 0.12, 0), k.box(0.17, 0.09, 0.27, '#ff2f9a', s * 0.13, 0.045, 0.035)
      k.at({ p: [s * 0.3, 0.6, 0], r: [-0.2, 0, s * (s > 0 ? 2.4 : 1.2)] }, () => (k.box(0.09, 0.28, 0.09, '#0f6a42', 0, -0.13, 0), k.ball(0.075, '#ffffff', 0, -0.3, 0, MATT, 8)))
    }
    k.cyl(0.32, 0.29, 0.62, '#0f7a4a', 0, 0.5, 0, { rough: 0.08, metal: 0.35, glow: 0.12 }, 18), k.ball(0.32, '#0f7a4a', 0, 0.8, 0, { rough: 0.08, metal: 0.35, glow: 0.12, s: [1, 0.75, 1] }, 18)
    k.cyl(0.325, 0.31, 0.24, '#fff4d6', 0, 0.4, 0, MATT, 18), k.cyl(0.33, 0.33, 0.025, GOLD, 0, 0.525, 0, CHROME, 18), k.cyl(0.313, 0.313, 0.025, GOLD, 0, 0.275, 0, CHROME, 18)
    k.cyl(0.115, 0.15, 0.34, GOLD, 0, 1.13, 0, { glow: 0.2, ...CHROME }, 14), k.cyl(0.13, 0.13, 0.05, GOLD, 0, 1.28, 0, CHROME, 14)
    k.ball(0.13, '#d8a870', 0, 1.36, 0, { rough: 0.8, s: [1, 0.8, 1] }, 10)
    for (const [x, y, r] of [[0.1, 1.52, 0.05], [-0.08, 1.58, 0.035], [0.02, 1.66, 0.028]]) k.ball(r, '#fff0b0', x, y, 0, { glow: 1.2 }, 6)
    face(k, 0.31, 0.72)
  },
}

/** One merged mesh in the same small rig as the Christmas cast, scaled to stand `height` tall. */
const shared = new Map<string, Mesh>()
export function discoCharacter(name: string, height: number) {
  const key = name + height
  if (!shared.has(key)) {
    const k = new Kit()
    ;(CAST[name] ?? CAST['disco-afro'])(k)
    const m = k.mesh(), size = new Box3().setFromObject(m).getSize(new Vector3())
    m.geometry.scale(...(Array(3).fill((height * 1.2) / Math.min(size.y, 1.5)) as [number, number, number]))
    m.castShadow = m.receiveShadow = false
    shared.set(key, m)
  }
  const body = new Group()
  body.name = 'body'
  body.add(shared.get(key)!.clone())
  const rig = new Group()
  rig.add(body)
  return { object: rig, animations: clips() }
}

/** The crew's ride: a finned convertible in the crew's colour, chrome everywhere, neon underneath. Faces +z, like the sleigh. */
export function convertible(rows: number, color: string) {
  const k = new Kit(), L = 1.1 + rows * 0.95, F = L / 2 + 1.05, B = -L / 2 - 0.75, len = F - B, mid = (F + B) / 2
  const paint: Look = { rough: 0.12, metal: 0.45, glow: 0.18 }
  k.box(1.8, 0.34, len, color, 0, 0.5, mid, paint)
  k.box(1.86, 0.07, len * 0.98, '#f4f0ff', 0, 0.5, mid, CHROME)
  k.box(1.7, 0.26, 1.35, color, 0, 0.74, F - 0.72, paint), k.box(0.28, 0.06, 1.2, '#f4f0ff', 0, 0.88, F - 0.72, CHROME) // bonnet
  k.box(1.7, 0.26, 0.85, color, 0, 0.74, B + 0.45, paint)
  for (const s of [-1, 1]) {
    k.box(0.14, 0.24, L + 0.1, color, s * 0.82, 0.76, 0, paint), k.box(0.15, 0.04, L + 0.1, '#f4f0ff', s * 0.82, 0.89, 0, CHROME)
    k.box(0.12, 0.42, 1.05, color, s * 0.82, 0.93, B + 0.45, { ...paint, r: [0.22, 0, 0] }) // fins, with their two red cones
    for (const y of [0.88, 1.04]) k.cone(0.085, 0.24, '#ff1f3a', s * 0.82, y, B - 0.1, { r: [-Math.PI / 2, 0, 0], glow: 2.2 })
    for (const x of [0.42, 0.68]) k.cyl(0.14, 0.14, 0.1, '#fff4c8', s * x, 0.66, F + 0.01, { r: [Math.PI / 2, 0, 0], glow: 2 }), k.torus(0.15, 0.03, '#f4f0ff', s * x, 0.66, F + 0.05, CHROME)
    k.neon([[s * 0.86, 0.24, B + 0.1], [s * 0.86, 0.24, F - 0.1]], '#00e5ff', { glow: 2.4 }, 0.035)
  }
  k.box(1.9, 0.14, 0.16, '#f4f0ff', 0, 0.42, F + 0.06, CHROME), k.box(1.9, 0.14, 0.16, '#f4f0ff', 0, 0.42, B - 0.05, CHROME)
  for (let i = 0; i < 7; i++) k.box(0.05, 0.13, 0.05, '#f4f0ff', (i - 3) * 0.085, 0.62, F + 0.03, CHROME) // grille
  k.box(1.5, 0.4, 0.045, '#bfe9ff', 0, 1.06, L / 2 - 0.02, { r: [-0.45, 0, 0], metal: 0.9, rough: 0.05, glow: 0.12 }), k.box(1.58, 0.05, 0.07, '#f4f0ff', 0, 1.24, L / 2 - 0.1, CHROME)
  k.at({ p: [0, 1.02, F - 0.35] }, () => mirrors(k, 0.13, 7)) // bonnet ornament
  for (let i = 0; i < rows; i++) {
    const z = L / 2 - 0.75 - i * 0.95
    k.box(1.42, 0.12, 0.6, '#ffffff', 0, 0.74, z), k.box(1.42, 0.42, 0.13, '#ffffff', 0, 0.94, z - 0.36, { r: [-0.15, 0, 0] })
    for (const s of [-1, 0, 1]) k.box(0.05, 0.36, 0.15, '#ff2f9a', s * 0.42, 0.95, z - 0.35, { r: [-0.15, 0, 0] })
  }
  const group = new Group()
  group.add(k.mesh())
  k.cyl(0.36, 0.36, 0.24, '#0d0914', 0, 0, 0, { r: [0, 0, Math.PI / 2], rough: 0.5 }, 18)
  k.cyl(0.29, 0.29, 0.255, '#ffffff', 0, 0, 0, { r: [0, 0, Math.PI / 2], rough: 0.4 }, 18), k.cyl(0.2, 0.2, 0.27, '#ff5ab4', 0, 0, 0, { r: [0, 0, Math.PI / 2], ...CHROME }, 5)
  const wheel = k.mesh()
  const wheels = [[-0.86, F - 0.62], [0.86, F - 0.62], [-0.86, B + 0.55], [0.86, B + 0.55]].map(([x, z]) => {
    const w = new Group().add(wheel.clone())
    w.position.set(x, 0.36, z)
    return w
  })
  group.add(...wheels)
  return { group, length: L, wheels }
}

/** What a player without a crew glides on: a lit disc in their colour. */
export function disc(color: string) {
  const k = new Kit()
  k.cyl(0.46, 0.4, 0.09, '#120a24', 0, 0.045, 0, { rough: 0.15, metal: 0.6 }, 24), k.torus(0.47, 0.045, color, 0, 0.07, 0, { r: [Math.PI / 2, 0, 0], glow: 2.2 })
  k.cyl(0.36, 0.36, 0.02, color, 0, 0.09, 0, { glow: 0.7 }, 24)
  return k.mesh()
}
