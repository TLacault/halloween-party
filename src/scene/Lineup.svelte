<script lang="ts">
  import { T } from '@threlte/core'
  // Setup as a character select: the players stand in a half circle in front of the tree,
  // with a present at the end of the line where the next phone to join will appear.
  import LobbyPawn from './LobbyPawn.svelte'
  import Model from './Model.svelte'
  import { DISCO, HW } from '../lib/theme'
  import { lobby } from '../lib/state.svelte'
  import { MAX_PLAYERS } from '../lib/protocol'
  import { Kit } from './disco/kit'

  const CENTER: [number, number] = [0, 2.4]
  /** Slot i of n along the front arc, left to right as seen from the camera. The arc widens as the crowd grows. */
  function slot(i: number, n: number): [number, number, number] {
    // A crowd stands in two staggered rows: the back one, further away, spreads wider so both line up on screen.
    if (crowd) return [(i / (n - 1) - 0.5) * Math.min(DISCO ? 8.7 : 7.6, n * 1.05) * (i % 2 ? 1.15 : 1), 0.1, CENTER[1] + (i % 2 ? 0 : 2.4)]
    const R = Math.max(3.7, n * 0.48)
    const span = Math.min(Math.PI * 0.86, (1.55 / R) * (n - 1) + 0.0001)
    const a = Math.PI / 2 + span / 2 - (n === 1 ? span / 2 : (i / (n - 1)) * span)
    return [CENTER[0] + Math.cos(a) * R, 0.1, CENTER[1] + Math.sin(a) * R * (DISCO ? 0.45 : 0.75)]
  }

  // Disco: the next dancer's spot is already lit on the floor.
  const spot = DISCO ? new Kit() : null
  spot?.torus(0.75, 0.05, '#ff5ab4', 0, 0.06, 0, { r: [Math.PI / 2, 0, 0], glow: 2, phase: 0.5 }).torus(0.5, 0.035, '#00d5ff', 0, 0.06, 0, { r: [Math.PI / 2, 0, 0], glow: 2, phase: 1 })
  spot?.torus(0.75, 0.03, '#ff5ab4', 0, 2.1, 0, { r: [Math.PI / 2, 0, 0], glow: 1.2 })
  const next = spot?.mesh()

  const slots = $derived(lobby.players.length + (lobby.players.length < MAX_PLAYERS ? 1 : 0))
  const crowd = $derived(slots > 6)
</script>

{#each lobby.players as entry, i (entry.key)}
  <LobbyPawn {entry} {crowd} above={crowd && i % 2 === 1} low={slots > 13 && i % 4 > 1} position={slot(i, slots)} />
{/each}

{#if lobby.players.length < MAX_PLAYERS}
  {@const g = slot(lobby.players.length, slots)}
  {#if HW}
    <Model name="grave" position={[g[0], 0, g[2]]} rotation={Math.PI} scale={1.6} />
    <Model name="gravestone-round" position={[g[0], 0, g[2] - 0.7]} scale={1.6} />
  {:else if !DISCO}
    <Model name="holiday/present-b-cube" position={[g[0], 0, g[2] - 0.3]} rotation={0.4} scale={3} />
  {:else}
    <T is={next} position={[g[0], 0, g[2]]} />
  {/if}
{/if}
