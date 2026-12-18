<script lang="ts">
  // Setup as a character select: the players stand in a half circle in front of the tree,
  // with a present at the end of the line where the next phone to join will appear.
  import { HTML } from '@threlte/extras'
  import LobbyPawn from './LobbyPawn.svelte'
  import Model from './Model.svelte'
  import { HW } from '../lib/theme'
  import { lobby } from '../lib/state.svelte'
  import { tx } from '../lib/settings.svelte'
  import ScanLine from '@lucide/svelte/icons/scan-line'

  const CENTER: [number, number] = [0, 2.4]
  /** Slot i of n along the front arc, left to right as seen from the camera. The arc widens as the crowd grows. */
  function slot(i: number, n: number): [number, number, number] {
    const R = Math.max(3.7, n * 0.48)
    const span = Math.min(Math.PI * 0.86, (1.55 / R) * (n - 1) + 0.0001)
    const a = Math.PI / 2 + span / 2 - (n === 1 ? span / 2 : (i / (n - 1)) * span)
    return [CENTER[0] + Math.cos(a) * R, 0.1, CENTER[1] + Math.sin(a) * R * 0.75]
  }

  const slots = $derived(lobby.players.length + (lobby.players.length < 10 ? 1 : 0))
</script>

{#each lobby.players as entry, i (entry.key)}
  <LobbyPawn {entry} position={slot(i, slots)} />
{/each}

{#if lobby.players.length < 10}
  {@const g = slot(lobby.players.length, slots)}
  {#if HW}
    <Model name="grave" position={[g[0], 0, g[2]]} rotation={Math.PI} scale={1.6} />
    <Model name="gravestone-round" position={[g[0], 0, g[2] - 0.7]} scale={1.6} />
  {:else}
    <Model name="holiday/present-b-cube" position={[g[0], 0, g[2] - 0.3]} rotation={0.4} scale={3} />
  {/if}
  <HTML position={[g[0], 0.4, g[2] + 0.3]} center zIndexRange={[50, 10]}>
    <div class="summon"><ScanLine size={18} /> {HW ? tx('Scan to rise', 'Scanne pour sortir de la tombe') : tx('Scan to join', 'Scanne pour rejoindre')}</div>
  </HTML>
{/if}

<style>
  .summon {
    translate: 0 110%;
    padding: 12px 18px;
    border-radius: 999px;
    border: 2px dashed rgba(242, 234, 214, 0.45);
    background: color-mix(in oklab, var(--ink) 75%, transparent);
    color: var(--bone);
    display: flex;
    align-items: center;
    gap: 8px;
    font: 700 clamp(14px, 0.95vw, 18px) var(--ui);
    white-space: nowrap;
    animation: beckon 2.4s ease-in-out infinite;
  }
  @keyframes beckon {
    50% {
      opacity: 0.55;
    }
  }
</style>
