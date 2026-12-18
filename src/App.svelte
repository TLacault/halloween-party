<script lang="ts">
  import { Canvas } from '@threlte/core'
  import { ACESFilmicToneMapping, NoToneMapping, PCFShadowMap, PCFSoftShadowMap } from 'three'
  import Scene from './scene/Scene.svelte'
  import Setup from './ui/Setup.svelte'
  import Hud from './ui/Hud.svelte'
  import Overlay from './ui/Overlay.svelte'
  import Settings from './ui/Settings.svelte'
  import Secret from './ui/Secret.svelte'
  import { pairMoment } from './lib/director'
  import { settings } from './lib/settings.svelte'
  import { game, ui, scene, installAutosave, rng3d, rollDice } from './lib/state.svelte'
  import { installInput } from './lib/input'
  import { installPhones } from './lib/phones.svelte'
  import { initVoice, voiceStatus } from './lib/voice.svelte'
  import { sfx } from './lib/audio'
  import { startSpotify } from './lib/spotify.svelte'
  import { renderPortraits } from './scene/portraits.svelte'

  installInput()
  installAutosave()
  installPhones()
  initVoice()
  startSpotify()
  renderPortraits()
  if (import.meta.env.DEV) Object.assign(window, { mc: { game, ui, scene, rng3d, rollDice, voiceStatus, sfx, pairMoment } })
</script>

<div class="stage mood-{game.mood}">
  <!-- Rebuilt from scratch when the quality preset changes: shadows and shaders are fixed at creation. -->
  {#key settings.gfx}
    <Canvas
      toneMapping={settings.gfx === 'low' ? ACESFilmicToneMapping : NoToneMapping}
      shadows={settings.gfx === 'low' ? false : settings.gfx === 'high' ? PCFSoftShadowMap : PCFShadowMap}
      dpr={settings.gfx === 'low' ? 0.75 : settings.gfx === 'medium' ? 1 : Math.min(devicePixelRatio, 1.5)}
      renderMode="always"
    >
      <Scene />
    </Canvas>
  {/key}
</div>

{#if game.started}
  <Hud />
  <Overlay />
{:else}
  <Setup />
{/if}
<Settings />
<Secret />
