<script lang="ts">
  // One scoreboard row: a player, or a crew with its names underneath. Drinks, items and effects live on the phones.
  import { Tween } from 'svelte/motion'
  import { cubicOut } from 'svelte/easing'
  import { fade, scale } from 'svelte/transition'
  import type { Player } from '../lib/rules'
  import { portraits } from '../scene/portraits.svelte'

  let { ps, color, stars, gifts, turn }: { ps: Player[]; color: string; stars: number; gifts: number; turn?: string } = $props()
  const mine = $derived(ps.some((p) => p.id === turn))

  // svelte-ignore state_referenced_locally
  let last = gifts
  const shown = new Tween(last, { duration: 700, easing: cubicOut })
  let deltas = $state<{ id: number; d: number }[]>([])
  let n = 0
  $effect(() => {
    if (gifts === last) return
    const id = ++n
    deltas.push({ id, d: gifts - last })
    setTimeout(() => (deltas = deltas.filter((x) => x.id !== id)), 1600)
    last = gifts
    shown.target = gifts
  })
</script>

<div class="row" class:inv={mine} class:crew={ps.length > 1} style="--c:{color}">
  <i class="bar"></i>
  <span class="faces">
    {#each ps as p (p.id)}<span class="face">{#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}</span>{/each}
  </span>
  <!-- 14 letters is the longest name: it shrinks a little rather than being cut. -->
  <span class="names">
    {#each ps as p (p.id)}<span class:quiet={mine && p.id !== turn} style:font-size="{Math.min(1, 12 / p.name.length)}em">{p.name}</span>{/each}
  </span>
  {#key stars}<b class="stars" in:scale={{ start: 1.6, duration: 300 }}>{stars}</b>{/key}
  <b>{Math.round(shown.current)}</b>
  {#each deltas as d (d.id)}
    <span class="delta" class:neg={d.d < 0} out:fade={{ duration: 200 }}>{d.d > 0 ? '+' : '−'}{Math.abs(d.d)}</span>
  {/each}
</div>

<style>
  .row {
    position: relative;
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
    align-items: center;
    min-height: var(--row);
    padding: 0 var(--s2);
    border-radius: var(--r-s);
    font: 600 var(--fs-m) / 1.1 var(--ui);
  }
  .bar {
    width: calc(var(--u) * 0.32);
    height: 58%;
  }
  .face {
    width: calc(var(--row) * 1.15);
    margin-block: calc(var(--row) * -0.1);
  }
  .names {
    white-space: nowrap;
  }
  b {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .crew {
    padding-block: var(--s1);
  }
  .crew .bar {
    grid-row: 1 / 3;
    height: 84%;
  }
  .crew .faces {
    grid-column: 2 / 4;
    display: flex;
  }
  .crew .face {
    margin-block: calc(var(--row) * -0.1) 0;
  }
  .crew .face:not(:first-child) {
    margin-left: calc(var(--row) * -0.35);
  }
  .crew .names {
    grid-area: 2 / 2 / 3 / -1;
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.8em;
    font-size: calc(var(--u) * 1.2);
  }
  .quiet {
    opacity: 0.6;
  }
  /* The change slides out to the right of its row. */
  .delta {
    position: absolute;
    left: calc(100% + var(--s2));
    font: 700 var(--fs-m) / 1 var(--ui);
    font-variant-numeric: tabular-nums;
    padding: 0.25em 0.45em;
    border-radius: var(--r-s);
    background: var(--slime);
    color: var(--ink);
    animation: out 0.3s var(--out);
  }
  .delta.neg {
    background: var(--blood);
    color: #fff;
  }
  @keyframes out {
    from {
      transform: translateX(-60%);
      opacity: 0;
    }
  }
</style>
