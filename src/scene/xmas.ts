// Procedural Christmas props in the Kenney low-poly look: flat shading, few faces, bold colours.
import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DodecahedronGeometry, ExtrudeGeometry, Group, Mesh,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Object3D,
} from 'three'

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

/** Where the hat goes on each Kenney monster: the node it rides on, the top of that node's mesh, the hat radius. */
const HAT: Record<string, [string, number, number]> = {
  'character-vampire': ['head', 0.33, 0.2],
  'character-skeleton': ['head', 0.26, 0.16],
  'character-zombie': ['head', 0.38, 0.2],
  'character-ghost': ['torso', 0.5, 0.2],
  'character-keeper': ['head', 0.42, 0.24],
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
/** Puts a Santa hat on a cloned character so it follows the head when animated. */
export function wearHat(avatar: string, root: Object3D) {
  const spec = HAT[avatar]
  if (!spec) return
  const node = root.getObjectByName(spec[0])
  if (!node) return
  const hat = santaHat(spec[2])
  hat.position.y = spec[1]
  hat.rotation.z = 0.12
  node.add(hat)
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

export function snowman() {
  const g = new Group()
  const snow = mat('#f2f6ff')
  g.add(mesh(new SphereGeometry(0.55, 10, 8), snow, 0, 0.5, 0))
  g.add(mesh(new SphereGeometry(0.4, 10, 8), snow, 0, 1.2, 0))
  g.add(mesh(new SphereGeometry(0.28, 10, 8), snow, 0, 1.72, 0))
  const nose = mesh(new ConeGeometry(0.06, 0.3, 6), mat('#ff7a1a'), 0, 1.72, 0.38)
  nose.rotation.x = Math.PI / 2
  g.add(nose)
  for (const x of [-0.1, 0.1]) g.add(mesh(new SphereGeometry(0.035, 5, 4), mat('#111'), x, 1.8, 0.25))
  for (const y of [1.05, 1.25, 1.45]) g.add(mesh(new SphereGeometry(0.04, 5, 4), mat('#111'), 0, y, 0.39 - Math.abs(y - 1.25) * 0.2))
  g.add(mesh(new CylinderGeometry(0.2, 0.2, 0.3, 10), mat('#1a1a22'), 0, 2.05, 0))
  g.add(mesh(new CylinderGeometry(0.32, 0.32, 0.04, 12), mat('#1a1a22'), 0, 1.92, 0))
  const scarf = mesh(new TorusGeometry(0.3, 0.07, 5, 12), mat('#d8162f'), 0, 1.5, 0)
  scarf.rotation.x = Math.PI / 2
  g.add(scarf)
  return g
}

let caneTex: CanvasTexture | null = null
function stripes() {
  if (caneTex) return caneTex
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const x = c.getContext('2d')!
  x.fillStyle = '#fff'
  x.fillRect(0, 0, 64, 64)
  x.fillStyle = '#d8162f'
  for (let i = -64; i < 128; i += 22) {
    x.beginPath()
    x.moveTo(i, 0)
    x.lineTo(i + 10, 0)
    x.lineTo(i + 10 + 64, 64)
    x.lineTo(i + 64, 64)
    x.fill()
  }
  caneTex = new CanvasTexture(c)
  caneTex.colorSpace = SRGBColorSpace
  caneTex.wrapS = caneTex.wrapT = RepeatWrapping
  caneTex.repeat.set(8, 1)
  return caneTex
}
export function candyCane(h = 2) {
  const path = new CatmullRomCurve3([
    new Vector3(0, 0, 0), new Vector3(0, h * 0.7, 0), new Vector3(0, h * 0.92, 0), new Vector3(h * 0.12, h, 0), new Vector3(h * 0.25, h * 0.92, 0), new Vector3(h * 0.27, h * 0.8, 0),
  ])
  return mesh(new TubeGeometry(path, 40, h * 0.05, 8), new MeshStandardMaterial({ map: stripes(), roughness: 0.35 }))
}

/** A big decorated fir: stacked cones, baubles, and the gold star on top. */
export function bigTree() {
  const g = new Group()
  g.add(mesh(new CylinderGeometry(0.35, 0.45, 1, 8), mat('#5a3a22'), 0, 0.5, 0))
  const green = mat('#17733f')
  const tiers = [[2.6, 2.4, 1.6], [2.1, 2.2, 2.9], [1.6, 2, 4.1], [1.05, 1.7, 5.2]] as const
  const baubleCols = ['#d8162f', '#ffc531', '#2f6bff', '#f6f1e4', '#ff4fd8']
  tiers.forEach(([r, h, y], t) => {
    g.add(mesh(new ConeGeometry(r, h, 9), green, 0, y, 0))
    g.add(mesh(new ConeGeometry(r * 0.98, h * 0.18, 9), mat('#f2f6ff'), 0, y + h * 0.42, 0))
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + t
      const rr = r * 0.82
      g.add(mesh(new SphereGeometry(0.14, 8, 6), mat(baubleCols[(i + t) % baubleCols.length], 0.6), Math.cos(a) * rr, y - h * 0.3, Math.sin(a) * rr))
    }
  })
  const star = mesh(starGeometry(0.55, 0.22, 0.15), mat('#ffd23f', 1.4), 0, 6.45, 0)
  g.add(star)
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

export function coal() {
  return mesh(new DodecahedronGeometry(0.22, 0), mat('#1d1d24'))
}

/** Santa's sleigh, sized for `seats` rows of two. Faces +z. */
export function sleigh(rows: number) {
  const g = new Group()
  const L = 1.1 + rows * 0.95
  const red = mat('#c3102b')
  const gold = mat('#ffc531', 0.25)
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
  for (let i = 0; i < rows; i++) g.add(mesh(new BoxGeometry(1.5, 0.12, 0.6), mat('#1fbf5f'), 0, 0.88, L / 2 - 0.75 - i * 0.95))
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

/** A low-poly reindeer facing +z. Returns the legs so they can gallop. */
export function reindeer(redNose = false) {
  const g = new Group()
  const fur = mat('#8a5a33')
  const light = mat('#d9b48a')
  g.add(mesh(new BoxGeometry(0.55, 0.55, 1.2), fur, 0, 1.05, 0))
  g.add(mesh(new BoxGeometry(0.45, 0.25, 0.9), light, 0, 0.82, 0))
  const neck = mesh(new BoxGeometry(0.3, 0.6, 0.3), fur, 0, 1.45, 0.55)
  neck.rotation.x = 0.5
  g.add(neck)
  g.add(mesh(new BoxGeometry(0.36, 0.36, 0.55), fur, 0, 1.75, 0.8))
  g.add(mesh(new SphereGeometry(0.09, 8, 6), redNose ? mat('#ff2030', 2) : mat('#1a1010'), 0, 1.72, 1.09))
  for (const s of [-1, 1]) {
    g.add(mesh(new SphereGeometry(0.04, 5, 4), mat('#111'), s * 0.13, 1.85, 1.05))
    const ear = mesh(new BoxGeometry(0.2, 0.06, 0.1), fur, s * 0.25, 1.9, 0.7)
    ear.rotation.z = s * 0.4
    g.add(ear)
    // antlers: a main beam and two tines
    const beam = mesh(new CylinderGeometry(0.03, 0.04, 0.6, 5), mat('#e8d6b0'), s * 0.2, 2.15, 0.7)
    beam.rotation.z = -s * 0.5
    const t1 = mesh(new CylinderGeometry(0.025, 0.03, 0.3, 5), mat('#e8d6b0'), s * 0.32, 2.3, 0.82)
    t1.rotation.x = 0.6
    const t2 = mesh(new CylinderGeometry(0.025, 0.03, 0.25, 5), mat('#e8d6b0'), s * 0.42, 2.38, 0.66)
    g.add(beam, t1, t2)
  }
  const tail = mesh(new SphereGeometry(0.1, 6, 5), light, 0, 1.15, -0.62)
  g.add(tail)
  const legs: Group[] = []
  for (const [x, z] of [[-0.18, 0.45], [0.18, 0.45], [-0.18, -0.45], [0.18, -0.45]]) {
    const pivot = new Group()
    pivot.position.set(x, 0.85, z)
    pivot.add(mesh(new BoxGeometry(0.12, 0.85, 0.12), fur, 0, -0.42, 0))
    pivot.add(mesh(new BoxGeometry(0.14, 0.1, 0.16), mat('#2a1a10'), 0, -0.82, 0.02))
    g.add(pivot)
    legs.push(pivot)
  }
  // a red harness with a bell
  const harness = mesh(new TorusGeometry(0.33, 0.05, 5, 12), mat('#c3102b'), 0, 1.25, 0.45)
  g.add(harness)
  g.add(mesh(new SphereGeometry(0.08, 8, 6), mat('#ffc531', 0.5), 0, 0.98, 0.5))
  return { group: g, legs }
}
