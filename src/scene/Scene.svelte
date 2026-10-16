<script lang="ts">
  import { World } from '@threlte/rapier'
  import CameraRig from './CameraRig.svelte'
  import Atmosphere from './Atmosphere.svelte'
  import Board from './Board.svelte'
  import Decor from './Decor.svelte'
  import Pawn from './Pawn.svelte'
  import Dice from './Dice.svelte'
  import Ghost from './Ghost.svelte'
  import Clock from './Clock.svelte'
  import Effects from './Effects.svelte'
  import FrameLimiter from './FrameLimiter.svelte'
  import Lineup from './Lineup.svelte'
  import { game } from '../lib/state.svelte'
  import { settings } from '../lib/settings.svelte'
</script>

<CameraRig />
<Atmosphere />
<Board />
<Decor />
<Clock />
<Ghost />
{#each game.players as p (p.id)}
  <Pawn player={p} />
{/each}
{#if game.started}
  <World gravity={[0, -22, 0]}>
    <Dice />
  </World>
{:else}
  <Lineup />
{/if}
{#if settings.gfx !== 'low'}<Effects />{/if}
<FrameLimiter />
