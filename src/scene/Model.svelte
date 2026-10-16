<script lang="ts">
  import { T } from '@threlte/core'
  import type { Object3D } from 'three'
  import { cloneModel } from './models'

  let { name, position = [0, 0, 0], rotation = 0, scale = 1 }: { name: string; position?: [number, number, number]; rotation?: number; scale?: number } = $props()
  let obj = $state<Object3D>()
  cloneModel(name).then((m) => (obj = m.object))
</script>

{#if obj}
  <T is={obj} {position} rotation.y={rotation} {scale} />
{/if}
