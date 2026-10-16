<script lang="ts">
  // Caps the render rate (laptops heat up at uncapped fps). Logic still ticks every frame.
  import { useTask, useThrelte } from '@threlte/core'
  import { settings } from '../lib/settings.svelte'

  const { renderMode, advance } = useThrelte()
  $effect(() => renderMode.set(settings.fps ? 'manual' : 'always'))
  let acc = 0
  useTask((dt) => {
    if (!settings.fps) return
    acc += dt
    const step = 1 / settings.fps
    if (acc >= step - 0.002) (acc %= step), advance()
  })
</script>
