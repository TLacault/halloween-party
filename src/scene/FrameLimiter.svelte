<script lang="ts">
  // Caps the render rate (laptops heat up at uncapped fps). Logic still ticks every frame.
  // Threlte redraws whenever anything invalidates the frame (any prop change on a <T>, the camera…),
  // which in practice is every frame, so `renderMode: 'manual'` alone caps nothing. This task runs
  // last, after every update, and decides alone whether this frame is drawn (scene and postprocessing).
  import { useScheduler, useStage, useTask, useThrelte } from '@threlte/core'
  import { settings } from '../lib/settings.svelte'

  const { renderMode, mainStage, renderStage, renderer } = useThrelte()
  const { frameInvalidated } = useScheduler()
  if (import.meta.env.DEV) Object.assign(window, { gl: renderer })
  renderMode.set('manual')
  const cap = useStage('frame-cap', { after: mainStage, before: renderStage })
  let acc = 0
  useTask(
    (dt) => {
      if (!settings.fps) return void (frameInvalidated.current = true)
      acc += dt
      const step = 1 / settings.fps
      const draw = acc >= step - 0.002
      if (draw) acc %= step
      frameInvalidated.current = draw
    },
    { stage: cap, autoInvalidate: false },
  )
</script>
