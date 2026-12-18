// Procedural Christmas props in the Kenney low-poly look: flat shading, few faces, bold colours.
import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DodecahedronGeometry, ExtrudeGeometry, Group, Mesh,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Object3D,
} from 'three'
import { Box3 } from 'three'
import { cloneModel } from './models'
import { HW } from '../lib/theme'

const mats = new Map<string, MeshStandardMaterial>()
/** Shared flat-shaded material per colour (and glow). */
export function mat(color: string, emissive = 0) {
  const k = color + emissive
  if (!mats.has(k)) mats.set(k, new MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, emissive: emissive ? color : '#000', emissiveIntensity: emissive }))
  return mats.get(k)!
}

function mesh(geo: ConstructorParameters<typeof Mesh>[0], m: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const o = new Mesh(geo, m)
  o.position.set(x, y, z)
  o.castShadow = true
  o.receiveShadow = true
  return o
}

export function santaHat(r = 0.2) {
  const g = new Group()
  const brim = mesh(new TorusGeometry(r, r * 0.28, 6, 14), mat('#f6f1e4'))
  brim.rotation.x = Math.PI / 2
  const cone = mesh(new ConeGeometry(r * 0.95, r * 2.4, 10), mat('#d8162f'), 0, r * 1.1, 0)
  cone.rotation.z = -0.35
  cone.position.x = r * 0.35
  const pom = mesh(new SphereGeometry(r * 0.32, 8, 6), mat('#f6f1e4'), r * 0.75, r * 2.15, 0)
  g.add(brim, cone, pom)
  return g
}
/** Halloween's ride: an open-top vintage hearse on four wheels, a coffin strapped on the back. */
export function hearse(rows: number) {
  const g = new Group()
  const L = 1.1 + rows * 0.95
  const body = mat('#1a1024')
  const trim = mat('#a35cff', 0.5)
  const chrome = new MeshStandardMaterial({ color: '#d8d8e0', metalness: 0.9, roughness: 0.25 })
  g.add(mesh(new BoxGeometry(1.7, 0.5, L), body, 0, 0.62, 0))
  g.add(mesh(new BoxGeometry(1.76, 0.08, L + 0.05), trim, 0, 0.9, 0))
  // long hood with a chrome grille and a skull ornament
  g.add(mesh(new BoxGeometry(1.5, 0.45, 1.1), body, 0, 0.6, L / 2 + 0.5))
  g.add(mesh(new BoxGeometry(1.2, 0.35, 0.06), chrome, 0, 0.6, L / 2 + 1.06))
  g.add(mesh(new SphereGeometry(0.14, 8, 6), mat('#f2ead6'), 0, 0.92, L / 2 + 0.95))
  for (const x of [-0.5, 0.5]) g.add(mesh(new SphereGeometry(0.1, 8, 6), mat('#fff2a8', 1.5), x, 0.62, L / 2 + 1.07))
  // high back with purple lanterns on posts
  g.add(mesh(new BoxGeometry(1.7, 0.8, 0.15), body, 0, 1.15, -L / 2 + 0.08))
  for (const x of [-0.8, 0.8]) {
    g.add(mesh(new CylinderGeometry(0.04, 0.04, 0.9, 6), chrome, x, 1.3, -L / 2 + 0.08))
    g.add(mesh(new BoxGeometry(0.18, 0.24, 0.18), mat('#c77dff', 1.6), x, 1.85, -L / 2 + 0.08))
  }
  // a coffin strapped on the back
  const coffin = mesh(new BoxGeometry(0.7, 0.3, 1.2), mat('#5a3420'), 0, 0.75, -L / 2 - 0.55)
  g.add(coffin, mesh(new BoxGeometry(0.15, 0.32, 0.5), mat('#c9a227'), 0, 0.76, -L / 2 - 0.55))
  for (let i = 0; i < rows; i++) g.add(mesh(new BoxGeometry(1.5, 0.12, 0.6), mat('#5a1030'), 0, 0.92, L / 2 - 0.75 - i * 0.95))
  // wheels: spun by the caller while moving (rotation.x)
  const wheels: Group[] = []
  for (const [x, z] of [[-0.88, L / 2 + 0.5], [0.88, L / 2 + 0.5], [-0.88, -L / 2 + 0.35], [0.88, -L / 2 + 0.35]]) {
    const w = new Group()
    w.position.set(x, 0.38, z)
    const tyre = mesh(new CylinderGeometry(0.38, 0.38, 0.22, 14), mat('#0a0a0f'))
    tyre.rotation.z = Math.PI / 2
    const rim = mesh(new CylinderGeometry(0.22, 0.22, 0.24, 8), chrome)
    rim.rotation.z = Math.PI / 2
    w.add(tyre, rim)
    wheels.push(w)
    g.add(w)
  }
  return { group: g, length: L, wheels }
}

/** A road pickup worth n (Christmas: presents of three sizes; Halloween: candy, lollipop, pumpkin bucket). */
export function pickup(n: number, seed: number) {
  const g = new Group()
  if (!HW) {
    // The pile's value as that many small Holiday Kit presents, the same as the decorations: each
    // scaled to the same footprint and set on a ring wide enough that they never touch.
    const names = ['present-a-cube', 'present-b-round', 'present-a-rectangle', 'present-b-cube']
    const count = Math.min(n, 5)
    const SIZE = 0.24 // widest side of one present
    const ring = count === 1 ? 0 : (SIZE * 0.78) / Math.sin(Math.PI / count) // centre spacing ≈ 1.56 × size: corners never meet
    for (let k = 0; k < count; k++)
      cloneModel(`holiday/${names[(k + Math.floor(seed * 97)) % names.length]}`).then(({ object }) => {
        const box = new Box3().setFromObject(object).getSize(new Vector3())
        object.scale.setScalar(SIZE / Math.max(box.x, box.z))
        const a = (k / count) * Math.PI * 2 + seed * 6
        object.position.set(Math.cos(a) * ring, 0, Math.sin(a) * ring)
        object.rotation.y = seed * 6 + k * 0.4
        g.add(object)
      })
    return g
  }
  const COL = ['#ff4fd8', '#3dff8a', '#ffb000', '#00e5ff']
  const c = COL[Math.floor(seed * 97) % COL.length]
  if (n <= 2) {
    // wrapped candy
    const body = mesh(new SphereGeometry(0.18, 10, 8), mat(c, 0.5), 0, 0.2, 0)
    body.scale.set(1.3, 1, 1)
    g.add(body)
    for (const s of [-1, 1]) {
      const w = mesh(new ConeGeometry(0.12, 0.22, 6), mat(c, 0.5), s * 0.32, 0.2, 0)
      w.rotation.z = s * Math.PI / 2
      g.add(w)
    }
  } else if (n === 3) {
    // lollipop: striped disc on a stick
    g.add(mesh(new CylinderGeometry(0.03, 0.03, 0.55, 6), mat('#f2ead6'), 0, 0.27, 0))
    const disc = mesh(new CylinderGeometry(0.28, 0.28, 0.08, 16), mat(c, 0.5), 0, 0.72, 0)
    disc.rotation.x = Math.PI / 2
    const swirl = mesh(new TorusGeometry(0.16, 0.04, 6, 16), mat('#ffffff', 0.4), 0, 0.72, 0.045)
    g.add(disc, swirl)
  } else {
    // pumpkin bucket overflowing with candy
    g.add(pumpkin(0.32))
    const handle = mesh(new TorusGeometry(0.3, 0.025, 5, 16, Math.PI), mat('#15101c'), 0, 0.45, 0)
    g.add(handle)
    for (let k = 0; k < 3; k++) g.add(mesh(new SphereGeometry(0.08, 6, 5), mat(COL[k], 0.6), Math.cos(k * 2) * 0.12, 0.55, Math.sin(k * 2) * 0.12))
  }
  return g
}

const PAPER = ['#d8162f', '#1fbf5f', '#2f6bff', '#ffc531', '#a35cff', '#f6f1e4', '#ff4fd8']
const RIBBON = ['#ffc531', '#f6f1e4', '#d8162f', '#1fbf5f']
export function present(seed = Math.random(), size = 0.5) {
  const r = (k: number) => Math.abs(Math.sin(seed * 9301 + k * 49297)) % 1
  const w = size * (0.8 + r(1) * 0.5)
  const h = size * (0.6 + r(2) * 0.7)
  const d = size * (0.8 + r(3) * 0.5)
  const paper = mat(PAPER[Math.floor(r(4) * PAPER.length)])
  let rib = mat(RIBBON[Math.floor(r(5) * RIBBON.length)])
  if (rib === paper) rib = mat('#ffc531')
  const g = new Group()
  g.add(mesh(new BoxGeometry(w, h, d), paper, 0, h / 2, 0))
  g.add(mesh(new BoxGeometry(w * 1.02, h * 1.02, d * 0.18), rib, 0, h / 2, 0))
  g.add(mesh(new BoxGeometry(w * 0.18, h * 1.02, d * 1.02), rib, 0, h / 2, 0))
  for (const s of [-1, 1]) {
    const loop = mesh(new TorusGeometry(size * 0.12, size * 0.04, 5, 10), rib, s * size * 0.1, h + size * 0.08, 0)
    loop.rotation.y = Math.PI / 2
    loop.rotation.x = s * 0.5
    g.add(loop)
  }
  return g
}

export function starGeometry(outer = 0.5, inner = 0.2, depth = 0.12) {
  const s = new Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  s.closePath()
  const geo = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 })
  geo.center()
  return geo
}

/** Santa's sleigh, sized for `seats` rows of two. Faces +z. */
/** A low-poly pumpkin (Halloween piles and the golden pumpkin trophy). */
export function pumpkin(size = 0.4, gold = false) {
  const g = new Group()
  const body = new Mesh(new SphereGeometry(size, 10, 8), gold ? new MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb000', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3, flatShading: true }) : mat('#ff7a1a', 0.15))
  body.scale.y = 0.75
  body.position.y = size * 0.75
  body.castShadow = true
  const stem = new Mesh(new CylinderGeometry(size * 0.08, size * 0.12, size * 0.35, 5), mat('#3a6b1f'))
  stem.position.y = size * 1.55
  g.add(body, stem)
  return g
}

export function sleigh(rows: number) {
  const g = new Group()
  const L = 1.1 + rows * 0.95
  const red = mat(HW ? '#1a1024' : '#c3102b')
  const gold = mat(HW ? '#a35cff' : '#ffc531', 0.25)
  // runners: a curl at the front
  for (const x of [-0.75, 0.75]) {
    const path = new CatmullRomCurve3([
      new Vector3(x, 0.08, -L / 2 - 0.2), new Vector3(x, 0.05, 0), new Vector3(x, 0.08, L / 2), new Vector3(x, 0.45, L / 2 + 0.45), new Vector3(x, 0.8, L / 2 + 0.3), new Vector3(x, 0.65, L / 2 + 0.05),
    ])
    g.add(mesh(new TubeGeometry(path, 30, 0.06, 6), gold))
    for (const z of [-L / 3, 0, L / 3]) g.add(mesh(new BoxGeometry(0.08, 0.35, 0.08), gold, x, 0.25, z))
  }
  // body
  g.add(mesh(new BoxGeometry(1.7, 0.45, L), red, 0, 0.6, 0))
  g.add(mesh(new BoxGeometry(1.8, 0.12, L + 0.1), gold, 0, 0.86, 0))
  // high back and curved dash
  g.add(mesh(new BoxGeometry(1.7, 0.9, 0.2), red, 0, 1.1, -L / 2 + 0.1))
  g.add(mesh(new CylinderGeometry(0.85, 0.85, 0.2, 16, 1, false, -Math.PI / 2, Math.PI), red, 0, 0.85, -L / 2 + 0.1).rotateX(Math.PI / 2))
  const dash = mesh(new BoxGeometry(1.7, 0.7, 0.18), red, 0, 1.0, L / 2 - 0.05)
  dash.rotation.x = -0.35
  g.add(dash)
  // seat cushions
  for (let i = 0; i < rows; i++) g.add(mesh(new BoxGeometry(1.5, 0.12, 0.6), mat(HW ? '#5a1030' : '#1fbf5f'), 0, 0.88, L / 2 - 0.75 - i * 0.95))
  // a sack of presents in the back
  g.add(mesh(new SphereGeometry(0.55, 9, 7), mat('#8a5a33'), 0, 1.35, -L / 2 - 0.35))
  for (let i = 0; i < 3; i++) {
    const p = present(i * 0.37 + 0.1, 0.35)
    p.position.set(-0.3 + i * 0.3, 1.6, -L / 2 - 0.35)
    p.rotation.y = i
    g.add(p)
  }
  return { group: g, length: L }
}
