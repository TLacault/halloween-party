<script lang="ts">
  import { useTask, useThrelte } from '@threlte/core'
  import { onMount } from 'svelte'
  import { Vector2 } from 'three'
  import {
    EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ChromaticAberrationEffect, NoiseEffect,
    ToneMappingEffect, ToneMappingMode, BlendFunction,
  } from 'postprocessing'
  import { game, scene as sceneState } from '../lib/state.svelte'
  import { settings } from '../lib/settings.svelte'

  const { scene, renderer, camera, size, autoRender, renderStage } = useThrelte()

  const high = settings.gfx === 'high'
  const composer = new EffectComposer(renderer, { multisampling: high ? 4 : 0 })
  const bloom = new BloomEffect({ intensity: 1.6, luminanceThreshold: 0.55, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.75 })
  const vignette = new VignetteEffect({ offset: 0.25, darkness: 0.75 })
  const offset = new Vector2(0.0006, 0.0006)
  const chroma = new ChromaticAberrationEffect({ offset, radialModulation: true, modulationOffset: 0.2 })
  const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false })
  noise.blendMode.opacity.value = 0.22
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX })

  let renderPass: RenderPass
  $effect(() => {
    composer.removeAllPasses()
    renderPass = new RenderPass(scene, camera.current)
    composer.addPass(renderPass)
    // Medium: one pass with glow + tone mapping. High: everything.
    if (high) {
      composer.addPass(new EffectPass(camera.current, bloom, chroma))
      composer.addPass(new EffectPass(camera.current, vignette, noise, tone))
    } else composer.addPass(new EffectPass(camera.current, bloom, vignette, tone))
  })
  $effect(() => composer.setSize($size.width, $size.height))

  onMount(() => {
    const before = autoRender.current
    autoRender.set(false)
    return () => autoRender.set(before)
  })

  let scare = 0
  let last = 0
  useTask(
    (dt) => {
      if (sceneState.scare !== last) (last = sceneState.scare), (scare = 1)
      scare = Math.max(0, scare - dt * 0.9)
      const base = game.mood === 'blizzard' ? 0.002 : game.mood === 'aurora' ? 0.0025 : 0.0006
      offset.setScalar(base + scare * 0.02)
      bloom.intensity += ((game.mood === 'aurora' ? 2.6 : game.mood === 'mulled' ? 2.1 : 1.6) - bloom.intensity) * Math.min(1, dt * 2)
      vignette.darkness = game.mood === 'blizzard' ? 0.9 : 0.75
      composer.render(dt)
    },
    { stage: renderStage, autoInvalidate: false },
  )
</script>
