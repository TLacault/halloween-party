<script lang="ts">
  // Setup as a character select: the players stand in a half circle in front of the tree,
  // with a present at the end of the line to unwrap another player.
  import { HTML } from '@threlte/extras'
  import LobbyPawn from './LobbyPawn.svelte'
  import { T } from '@threlte/core'
  import { present } from './xmas'
  import Model from './Model.svelte'
  import { HW } from '../lib/theme'
  import { lobby, AVATARS, COLORS } from '../lib/state.svelte'
  import { tx } from '../lib/settings.svelte'
  import { sfx } from '../lib/audio'

  const CENTER: [number, number] = [0, 2.4]
  /** Slot i of n along the front arc, left to right as seen from the camera. The arc widens as the crowd grows. */
  function slot(i: number, n: number): [number, number, number] {
    const R = Math.max(3.7, n * 0.48)
    const span = Math.min(Math.PI * 0.86, (1.55 / R) * (n - 1) + 0.0001)
    const a = Math.PI / 2 + span / 2 - (n === 1 ? span / 2 : (i / (n - 1)) * span)
    return [CENTER[0] + Math.cos(a) * R, 0.1, CENTER[1] + Math.sin(a) * R * 0.75]
  }

  const slots = $derived(lobby.players.length + (lobby.players.length < 10 ? 1 : 0))
  let nextKey = 100

  function summon() {
    const used = new Set(lobby.players.map((p) => p.color))
    lobby.players.push({
      key: nextKey++,
      name: '',
      avatar: AVATARS[lobby.players.length % AVATARS.length],
      color: COLORS.find((c) => !used.has(c)) ?? COLORS[0],
      born: performance.now(),
    })
    HW ? sfx.thunder() : sfx.good()
  }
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
    <T is={present(0.42, 1.1)} position={[g[0], 0, g[2] - 0.3]} rotation.y={0.4} />
  {/if}
  <HTML position={[g[0], 0.4, g[2] + 0.3]} center zIndexRange={[50, 10]}>
    <button class="summon" data-ui onclick={summon}>+ {HW ? tx('Summon a mortal', 'Invoquer un mortel') : tx('Unwrap an elf', 'Déballer un lutin')}</button>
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
    font: 700 clamp(13px, 0.9vw, 17px) var(--label);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    white-space: nowrap;
    cursor: pointer;
    transition: transform 0.15s, background 0.15s, border-color 0.15s;
  }
  .summon:hover {
    transform: scale(1.06);
    background: rgba(255, 31, 75, 0.25);
    border-color: var(--blood);
  }
</style>
