<script lang="ts">
  // The jumpscare: a huge ghost rushes the camera.
  import { T, useTask, useThrelte } from '@threlte/core'
  import { Group, Vector3, type Object3D } from 'three'
  import { scene } from '../lib/state.svelte'
  import { cloneModel } from './models'

  const { camera } = useThrelte()
  const group = new Group()
  group.visible = false
  let model = $state<Object3D>()
  cloneModel('character-ghost').then((m) => (model = m.object))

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
  <T.PointLight color="#7dffcf" intensity={20} distance={6} position={[0, 1, 1]} />
</T>
