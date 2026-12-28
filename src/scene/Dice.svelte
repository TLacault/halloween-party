<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import { RigidBody, Collider } from '@threlte/rapier'
  import type { RigidBody as RB } from '@dimforge/rapier3d-compat'
  import { MeshStandardMaterial, Quaternion, Vector3 } from 'three'
  import { dice, settleDice, rng3d } from '../lib/state.svelte'
  import { sfx } from '../lib/audio'
  import { dieFace, numberFace } from './models'
  import { ALTAR } from '../lib/layout'
  import { DISCO } from '../lib/theme'


  // BoxGeometry face order: +x, -x, +y, -y, +z, -z. Opposite faces sum to 7.
  const FACE_VALUES = [1, 6, 2, 5, 3, 4]
  const NORMALS = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)]
  const pips = FACE_VALUES.map((v) => new MeshStandardMaterial({ map: dieFace(v), roughness: 0.35, emissive: '#102030', emissiveIntensity: 0.25 }))
  // A character die keeps the physics of a d6: physical face v shows faces[v - 1].
  const numbered = new Map<number, MeshStandardMaterial>()
  const numMat = (n: number) => {
    if (!numbered.has(n)) numbered.set(n, new MeshStandardMaterial({ map: numberFace(n), roughness: 0.35, emissive: '#102030', emissiveIntensity: 0.25 }))
    return numbered.get(n)!
  }
  const materials = $derived(dice.faces ? FACE_VALUES.map((v) => numMat(dice.faces![v - 1])) : pips)

  let bodies: RB[] = []
  let still = 0
  let rolling = false
  let rollStart = 0

  function throwDie(rb: RB, i: number) {
    rb.setTranslation({ x: ALTAR[0] - 1.3 + i * 0.6, y: 2.4 + i * 0.5, z: ALTAR[2] + 0.6 + i * 0.5 }, true)
    const q = new Quaternion().setFromAxisAngle(new Vector3(Math.random(), Math.random(), Math.random()).normalize(), Math.random() * Math.PI * 2)
    rb.setRotation(q, true)
    // Thrown across, not toward the back: the tree/crypt behind the altar would hide them.
    rb.setLinvel({ x: 3 + Math.random() * 2, y: 1, z: -0.3 - Math.random() * 0.6 }, true)
    rb.setAngvel({ x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30, z: (Math.random() - 0.5) * 30 }, true)
  }

  function topFace(rb: RB) {
    const r = rb.rotation()
    const q = new Quaternion(r.x, r.y, r.z, r.w)
    let best = 0
    let bestY = -2
    NORMALS.forEach((n, i) => {
      const y = n.clone().applyQuaternion(q).y
      if (y > bestY) (bestY = y), (best = i)
    })
    return { value: FACE_VALUES[best], flat: bestY > 0.9 }
  }

  function created(rb: RB, i: number) {
    bodies[i] = rb
    if (dice.nonce > 0) {
      throwDie(rb, i)
      rolling = true
      still = 0
      rollStart = performance.now()
    }
  }

  useTask(() => {
    if (!rolling) return
    const live = bodies.slice(0, dice.count).filter(Boolean)
    if (live.length < dice.count) return
    const calm = live.every((b) => {
      const v = b.linvel()
      const w = b.angvel()
      return Math.hypot(v.x, v.y, v.z) < 0.04 && Math.hypot(w.x, w.y, w.z) < 0.06
    })
    still = calm ? still + 1 : 0
    if (still < 18 && performance.now() - rollStart < 5500) return
    const faces = live.map(topFace)
    const cocked = faces.findIndex((f) => !f.flat)
    if (cocked >= 0 && performance.now() - rollStart < 5500) {
      live[cocked].applyImpulse({ x: 0, y: 0.6, z: 0 }, true)
      live[cocked].applyTorqueImpulse({ x: 0.05, y: 0, z: 0.05 }, true)
      still = 0
      return
    }
    rolling = false
    settleDice(faces.map((f) => f.value))
  })
</script>

<!-- the altar -->
<T.Group position={ALTAR}>
  <T.Mesh position.y={0.05} receiveShadow>
    <T.CylinderGeometry args={[2.3, 2.5, 0.1, 40]} />
    <T.MeshStandardMaterial color={DISCO ? '#24123f' : '#dfe8f5'} roughness={DISCO ? 0.3 : 0.95} />
  </T.Mesh>
  <T.Mesh position.y={0.11} rotation.x={-Math.PI / 2}>
    <T.RingGeometry args={[1.9, 2.0, 64]} />
    <T.MeshBasicMaterial color={DISCO ? '#ff2f9a' : '#ffc531'} toneMapped={false} />
  </T.Mesh>
</T.Group>

<!-- floor + invisible walls so dice stay on the altar -->
<T.Group position={[ALTAR[0], 0, ALTAR[2]]}>
  <T.Group position.y={0.0}>
    <Collider shape="cuboid" args={[30, 0.1, 30]} friction={0.9} restitution={0.25} />
  </T.Group>
  {#each [0, 1, 2, 3, 4, 5, 6, 7] as k}
    {@const a = (k / 8) * Math.PI * 2}
    <T.Group position={[Math.cos(a) * 2.45, 2, Math.sin(a) * 2.45 + (Math.sin(a) < 0 ? 1 : 0)]} rotation={[0, -a + Math.PI / 2, 0]}>
      <Collider shape="cuboid" args={[1.05, 2, 0.1]} />
    </T.Group>
  {/each}
</T.Group>

{#key dice.nonce}
  {#each Array(dice.nonce === 0 ? 2 : dice.count) as _, i}
    <T.Group position={[ALTAR[0] - 0.5 + i * 1, 0.5, ALTAR[2]]} rotation={[0, i * 0.7, 0]}>
      <RigidBody type="dynamic" ccd oncreate={(rb) => created(rb, i)} oncollisionenter={() => rolling && sfx.tick()}>
        <Collider shape="roundCuboid" args={[0.3, 0.3, 0.3, 0.05]} mass={0.3} friction={0.6} restitution={0.35} />
        <T.Mesh castShadow material={materials} visible={dice.shown && !rng3d.type}>
          <T.BoxGeometry args={[0.7, 0.7, 0.7]} />
        </T.Mesh>
      </RigidBody>
    </T.Group>
  {/each}
{/key}
