// The club is full: the cast again, smaller, dancing on the free floor around the stage.
import { InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Mesh } from 'three'
import { AVATARS } from '../../lib/theme'
import { seeded } from '../models'
import { discoCharacter } from './cast'
import { gloss } from './kit'
import { freeAt } from './props'

const PER = 3 // of each character
export function crowd() {
  const rnd = seeded(1985)
  const meshes = AVATARS.map((a) => {
    let geo!: BufferGeometry
    discoCharacter(a, 0.86).object.traverse((o) => (o as Mesh).isMesh && (geo = (o as Mesh).geometry))
    const mesh = new InstancedMesh(geo, gloss, PER)
    mesh.frustumCulled = false
    return mesh
  })
  const folk: { mesh: InstancedMesh; i: number; x: number; z: number; a: number; size: number; style: number }[] = []
  for (let tries = 0; tries < 4000 && folk.length < PER * meshes.length; tries++) {
    const t = rnd() * Math.PI * 2, r = 5.6 + rnd() * 7, x = Math.cos(t) * r * 1.25, z = Math.sin(t) * r * 0.95
    // not in front of the lobby's camera, nor in the way of anything
    if ((z > -1 && Math.abs(x) < 9) || !freeAt(x, z, 0.5, 1.2)) continue
    const n = folk.length
    folk.push({ mesh: meshes[n % meshes.length], i: Math.floor(n / meshes.length), x, z, a: Math.atan2(-x, 6 - z) + (rnd() - 0.5) * 1.6, size: 0.92 + rnd() * 0.2, style: n % 4 })
  }
  for (const mesh of meshes) mesh.count = folk.filter((f) => f.mesh === mesh).length
  const m = new Matrix4(), q = new Quaternion(), e = new Quaternion(), p = new Vector3(), s = new Vector3(), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
  /** Four ways to dance, all on the beat: hop, twist, side step, slow spin. */
  function update(beat: number) {
    for (const f of folk) {
      const hop = Math.abs(Math.sin(beat * Math.PI)), sway = Math.sin(beat * Math.PI * 0.5 + f.a)
      const side = f.style === 2 ? sway * 0.35 : 0, turn = f.style === 1 ? sway * 0.7 : f.style === 3 ? beat * 0.4 : 0
      p.set(f.x + side, 0.02 + (f.style === 0 ? hop * 0.22 : hop * 0.06), f.z)
      q.setFromAxisAngle(Y, f.a + turn).multiply(e.setFromAxisAngle(Z, sway * (f.style === 3 ? 0.05 : 0.13)))
      const sq = 1 - 0.09 * (1 - hop)
      f.mesh.setMatrixAt(f.i, m.compose(p, q, s.set(f.size * (2 - sq), f.size * sq, f.size * (2 - sq))))
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
  return { meshes, update }
}
