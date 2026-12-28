<script lang="ts">
  // The jumpscare: Kramptus (a horned ghost) rushes the camera.
  import { T, useTask, useThrelte } from '@threlte/core'
  import { Group, Vector3, type Object3D } from 'three'
  import { scene } from '../lib/state.svelte'
  import { DISCO, HW } from '../lib/theme'
  import { cloneModel } from './models'

  const { camera } = useThrelte()
  const group = new Group()
  group.visible = false
  let model = $state<Object3D>()
  cloneModel('character-ghost', true).then((m) => (model = m.object))

  let last = 0
  let t = 1
  const dir = new Vector3()
  useTask((dt) => {
    if (scene.scare !== last) (last = scene.scare), (t = 0)
    if (t >= 1) return void (group.visible = false)
    t = Math.min(1, t + dt / 0.9)
    const c = camera.current
    c.getWorldDirection(dir)
    const d = 9 - t * t * 8.6
    group.visible = true
    group.position.copy(c.position).addScaledVector(dir, d)
    group.position.y -= 1.6 - t * 0.9
    group.lookAt(c.position)
    group.scale.setScalar(3 + t * 2)
  })
</script>

<T is={group}>
  {#if model}<T is={model} />{/if}
  {#each HW ? [] : [-1, 1] as side}
    <T.Mesh position={[side * 0.2, 0.95, 0]} rotation.z={-side * 0.5}>
      <T.ConeGeometry args={[0.07, 0.45, 6]} />
      <T.MeshStandardMaterial color="#2a1408" flatShading />
    </T.Mesh>
  {/each}
  {#if !DISCO}<T.PointLight color={HW ? '#7dffcf' : '#ff2a1a'} intensity={24} distance={6} position={[0, 1, 1]} />{/if}
</T>
