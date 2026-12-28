<script lang="ts">
  import { World } from '@threlte/rapier'
  import CameraRig from './CameraRig.svelte'
  import Atmosphere from './Atmosphere.svelte'
  import Board from './Board.svelte'
  import Decor from './Decor.svelte'
  import Sled from './Sled.svelte'
  import Snow from './Snow.svelte'
  import Rng3D from './Rng3D.svelte'
  import Dice from './Dice.svelte'
  import Ghost from './Ghost.svelte'
  import Effects from './Effects.svelte'
  import FrameLimiter from './FrameLimiter.svelte'
  import Arena from '../arena/Arena.svelte'
  import Lineup from './Lineup.svelte'
  import { game, ui } from '../lib/state.svelte'
  import { settings } from '../lib/settings.svelte'
  import { DISCO, HW } from '../lib/theme'
  import Club from './disco/Club.svelte'
  import Podium from './disco/Podium.svelte'
  import Road from './disco/Road.svelte'
  import Sky from './disco/Sky.svelte'
</script>

<CameraRig />
{#if DISCO}
  <Club />
  <!-- the board lights up when the game opens; the lobby is just the stage -->
  {#if game.started}<Road />{/if}
  <Sky />
  {#if ui.panel?.kind === 'final'}<Podium players={ui.panel.ranking} />{/if}
{:else}
  <Atmosphere />
  <Board />
  <Decor />
{/if}
<Ghost />
{#if !HW && !DISCO}<Snow />{/if}
{#if game.started}
  {#each game.teams as team (team.id)}<Sled {team} />{/each}
  <World gravity={[0, -22, 0]}>
    <Rng3D />
    <Dice />
  </World>
{:else}
  <Lineup />
{/if}
{#if settings.gfx !== 'low'}<Effects />{/if}
<Arena />
<FrameLimiter />
