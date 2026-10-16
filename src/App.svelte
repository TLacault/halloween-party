<script lang="ts">
  import { Canvas } from '@threlte/core'
  import { NoToneMapping, PCFSoftShadowMap } from 'three'
  import Scene from './scene/Scene.svelte'
  import Setup from './ui/Setup.svelte'
  import Hud from './ui/Hud.svelte'
  import Overlay from './ui/Overlay.svelte'
  import { game, ui, scene } from './lib/state.svelte'
  import { installInput } from './lib/input'
  import { initVoice } from './lib/voice.svelte'
  import { startSpotify } from './lib/spotify.svelte'

  installInput()
  initVoice()
  startSpotify()
  if (import.meta.env.DEV) Object.assign(window, { mc: { game, ui, scene } })
</script>

<div class="stage mood-{game.mood}">
  <Canvas toneMapping={NoToneMapping} shadows={PCFSoftShadowMap} dpr={Math.min(devicePixelRatio, 1.5)}>
    <Scene />
  </Canvas>
</div>

{#if game.started}
  <Hud />
  <Overlay />
{:else}
  <Setup />
{/if}
