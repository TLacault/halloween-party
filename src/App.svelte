<script lang="ts">
  import * as win from 'svelte/reactivity/window'
  import { Canvas } from '@threlte/core'
  import { ACESFilmicToneMapping, NoToneMapping, PCFShadowMap, PCFSoftShadowMap } from 'three'
  import Scene from './scene/Scene.svelte'
  import Setup from './ui/Setup.svelte'
  import Hud from './ui/Hud.svelte'
  import Overlay from './ui/Overlay.svelte'
  import ArenaHud from './arena/ArenaHud.svelte'
  import { ARENAS, stage } from './arena'
  import { GAMES } from './lib/games'
  import Settings from './ui/Settings.svelte'
  import Secret from './ui/Secret.svelte'
  import { pairMoment } from './lib/director'
  import { settings } from './lib/settings.svelte'
  import { game, ui, scene, installAutosave, rng3d, rollDice, toss, lobby } from './lib/state.svelte'
  import { installInput } from './lib/input'
  import { startAudio } from './lib/audio'
  import { installPhones } from './lib/phones.svelte'
  import { sfx } from './lib/audio'
  import { renderPortraits } from './scene/portraits.svelte'

  installInput()
  installAutosave()
  installPhones()
  // The admin starts the game from a phone, but a browser stays silent until someone taps its own screen.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => void startAudio(), { once: true })
  renderPortraits()
  /** Pixel ratio, with a pixel budget per preset: a wide or 4K screen at full res melts a laptop GPU. */
  function dpr() {
    const want = settings.gfx === 'low' ? 0.75 : settings.gfx === 'medium' ? 1 : Math.min(devicePixelRatio, 1.5)
    const budget = settings.gfx === 'low' ? 1.2e6 : settings.gfx === 'medium' ? 2.1e6 : 3.7e6
    return Math.min(want, Math.sqrt(budget / ((win.innerWidth.current ?? 1920) * (win.innerHeight.current ?? 1080))))
  }
  if (import.meta.env.DEV) Object.assign(window, { mc: { game, ui, scene, rng3d, rollDice, toss, sfx, pairMoment, ARENAS, GAMES, stage, lobby } })
</script>

<div class="stage mood-{game.mood}">
  <!-- Rebuilt from scratch when the quality preset changes: shadows and shaders are fixed at creation. -->
  {#key settings.gfx}
    <Canvas
      toneMapping={settings.gfx === 'low' ? ACESFilmicToneMapping : NoToneMapping}
      shadows={settings.gfx === 'low' ? false : settings.gfx === 'high' ? PCFSoftShadowMap : PCFShadowMap}
      dpr={dpr()}
      renderMode="manual"
    >
      <Scene />
    </Canvas>
  {/key}
</div>

{#if ui.panel?.kind === 'arena'}
  <ArenaHud panel={ui.panel} />
{:else if game.started}
  {#if ui.panel?.kind !== 'final'}<Hud />{/if}
  <Overlay />
{:else}
  <Setup />
{/if}
<Settings />
<Secret />
