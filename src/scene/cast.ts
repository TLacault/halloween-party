// The Christmas cast. Same five player slots as the Halloween monsters (so dice and saves are shared),
// different characters: Santa and an elf built here, Kenney Holiday Kit's snowman, gingerbread man and
// reindeer. None of them are rigged, so each sits in a small rig with generated clips named like the
// monsters' ones (idle, jump, emote-yes): the pawn, lobby and portrait code plays them unchanged.
import {
  AnimationClip, Box3, BoxGeometry, ConeGeometry, Group, Mesh, MeshStandardMaterial, type Object3D,
  Quaternion, QuaternionKeyframeTrack, SphereGeometry, Vector3, VectorKeyframeTrack,
} from 'three'
import { santaHat } from './xmas'

const m = (c: string, e = 0) => new MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7, emissive: e ? c : '#000', emissiveIntensity: e })
function box(w: number, h: number, d: number, mat: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const o = new Mesh(new BoxGeometry(w, h, d), mat)
  o.position.set(x, y, z)
  o.castShadow = true
  return o
}
function ball(r: number, mat: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const o = new Mesh(new SphereGeometry(r, 10, 8), mat)
  o.position.set(x, y, z)
  o.castShadow = true
  return o
}

/** Blocky Santa, facing +z, ~1 unit tall. */
function santa() {
  const g = new Group()
  const red = m('#d8162f'), white = m('#f6f1e4'), black = m('#1a1418'), skin = m('#f2c39b'), gold = m('#ffc531', 0.3)
  for (const x of [-0.11, 0.11]) g.add(box(0.14, 0.2, 0.18, red, x, 0.12, 0), box(0.16, 0.08, 0.22, black, x, 0.04, 0.02))
  g.add(box(0.46, 0.4, 0.36, red, 0, 0.42, 0)) // belly
  g.add(box(0.48, 0.07, 0.38, black, 0, 0.36, 0), box(0.1, 0.08, 0.02, gold, 0, 0.36, 0.19)) // belt + buckle
  g.add(box(0.5, 0.06, 0.4, white, 0, 0.23, 0), box(0.06, 0.38, 0.02, white, 0, 0.44, 0.185))
  for (const s of [-1, 1]) g.add(box(0.11, 0.3, 0.13, red, s * 0.29, 0.47, 0), box(0.12, 0.08, 0.14, black, s * 0.29, 0.3, 0))
  g.add(box(0.3, 0.28, 0.28, skin, 0, 0.76, 0)) // head
  g.add(box(0.32, 0.18, 0.12, white, 0, 0.66, 0.12), box(0.07, 0.05, 0.04, m('#ff8a8a'), 0, 0.77, 0.15)) // beard, nose
  for (const x of [-0.07, 0.07]) g.add(box(0.04, 0.04, 0.02, black, x, 0.82, 0.145))
  const hat = santaHat(0.17)
  hat.position.y = 0.9
  g.add(hat)
  return g
}

/** Blocky elf: green tunic, striped legs, pointy hat and ears. */
function elf() {
  const g = new Group()
  const green = m('#1fbf5f'), red = m('#d8162f'), white = m('#f6f1e4'), skin = m('#f2c39b'), gold = m('#ffc531', 0.6)
  for (const x of [-0.08, 0.08]) {
    g.add(box(0.1, 0.08, 0.12, red, x, 0.04, 0), box(0.1, 0.08, 0.12, white, x, 0.12, 0), box(0.1, 0.08, 0.12, red, x, 0.2, 0))
    const toe = new Mesh(new ConeGeometry(0.05, 0.14, 5), green)
    toe.rotation.x = Math.PI / 2
    toe.position.set(x, 0.04, 0.1)
    g.add(toe)
  }
  g.add(box(0.34, 0.3, 0.24, green, 0, 0.38, 0), box(0.36, 0.05, 0.26, m('#3a2410'), 0, 0.3, 0), box(0.06, 0.05, 0.02, gold, 0, 0.3, 0.135))
  g.add(box(0.38, 0.05, 0.28, white, 0, 0.53, 0))
  for (const s of [-1, 1]) g.add(box(0.08, 0.24, 0.1, green, s * 0.21, 0.4, 0), box(0.08, 0.06, 0.08, skin, s * 0.21, 0.26, 0))
  g.add(box(0.26, 0.24, 0.24, skin, 0, 0.67, 0))
  for (const x of [-0.06, 0.06]) g.add(box(0.035, 0.035, 0.02, m('#1a1418'), x, 0.7, 0.125))
  g.add(box(0.05, 0.03, 0.02, red, 0, 0.62, 0.125))
  for (const s of [-1, 1]) {
    const ear = new Mesh(new ConeGeometry(0.04, 0.14, 4), skin)
    ear.rotation.z = -s * 1.3
    ear.position.set(s * 0.17, 0.7, 0)
    g.add(ear)
  }
  const hat = new Mesh(new ConeGeometry(0.15, 0.42, 6), green)
  hat.position.set(0.03, 0.97, -0.02)
  hat.rotation.z = -0.35
  g.add(hat, box(0.28, 0.05, 0.28, red, 0, 0.8, 0), ball(0.045, gold, 0.11, 1.15, -0.02))
  return g
}

const KENNEY: Record<string, string> = {
  'character-skeleton': 'holiday/snowman-hat',
  'character-ghost': 'holiday/gingerbread-man',
  'character-keeper': 'holiday/reindeer',
}
const HEIGHT: Record<string, number> = { 'holiday/reindeer': 0.95, 'holiday/snowman-hat': 0.95, 'holiday/gingerbread-man': 0.75 }

/** Clips on the child named "body": a breathing bob, a hop with squash and stretch, a happy spin. */
export function clips() {
  const P = (name: string, times: number[], ys: number[]) => new VectorKeyframeTrack(`body.${name}`, times, ys.flatMap((y) => [0, y, 0]))
  const S = (times: number[], v: [number, number][]) => new VectorKeyframeTrack('body.scale', times, v.flatMap(([xz, y]) => [xz, y, xz]))
  const q = (a: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), a).toArray()
  return [
    new AnimationClip('idle', 1.2, [P('position', [0, 0.6, 1.2], [0, 0.025, 0]), S([0, 0.6, 1.2], [[1, 1], [1.025, 0.975], [1, 1]])]),
    new AnimationClip('jump', 0.6, [P('position', [0, 0.1, 0.3, 0.5, 0.6], [0, 0, 0.3, 0, 0]), S([0, 0.1, 0.3, 0.5, 0.6], [[1, 1], [1.15, 0.8], [0.9, 1.15], [1.15, 0.85], [1, 1]])]),
    new AnimationClip('emote-yes', 1, [
      P('position', [0, 0.25, 0.5, 0.75, 1], [0, 0.18, 0, 0.12, 0]),
      new QuaternionKeyframeTrack('body.quaternion', [0, 0.33, 0.66, 1], [...q(0), ...q((2 * Math.PI) / 3), ...q((4 * Math.PI) / 3), ...q(0)]),
    ]),
  ]
}

/** A rigged-looking Christmas character for a player slot, normalized to `height` (the monsters' height). */
export async function christmasCharacter(avatar: string, height: number, load: (name: string) => Promise<Object3D>) {
  let inner: Object3D
  let h = height * 1.1
  if (avatar === 'character-vampire') inner = santa()
  else if (avatar === 'character-zombie') inner = elf()
  else (inner = await load(KENNEY[avatar])), (h = height * (HEIGHT[KENNEY[avatar]] ?? 1))
  const size = new Box3().setFromObject(inner).getSize(new Vector3())
  inner.scale.setScalar(h / size.y)
  inner.traverse((o) => ((o as Mesh).isMesh ? (((o as Mesh).castShadow = true), ((o as Mesh).receiveShadow = true)) : 0))
  const body = new Group()
  body.name = 'body'
  body.add(inner)
  const rig = new Group()
  rig.add(body)
  return { object: rig, animations: clips() }
}
