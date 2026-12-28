<script lang="ts">
  import { I } from '../lib/theme'
  // One scoreboard row, frosted glass in the player's colour: portrait, name, stars, gifts. Drinks, items and effects live on the phones.
  import { ico } from '../lib/icons'
  import { Tween } from 'svelte/motion'
  import { cubicOut } from 'svelte/easing'
  import { fade, scale } from 'svelte/transition'
  import type { Player } from '../lib/rules'
  import { portraits } from '../scene/portraits.svelte'

  let { p, turn }: { p: Player; turn: boolean } = $props()

  const shown = new Tween(p.gifts, { duration: 700, easing: cubicOut })
  let deltas = $state<{ id: number; d: number }[]>([])
  let last = p.gifts
  let n = 0
  $effect(() => {
    const now = p.gifts
    if (now === last) return
    const id = ++n
    deltas.push({ id, d: now - last })
    setTimeout(() => (deltas = deltas.filter((x) => x.id !== id)), 1400)
    last = now
    shown.target = now
  })

</script>

<div class="row pill" class:lit={turn} style="--c:{p.color}">
  <div class="face">{#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}</div>
  <span class="name">{p.name}</span>
  <span class="n star">{@html ico(I.star)}{#key p.stars}<b in:scale={{ start: 1.8, duration: 450 }}>{p.stars}</b>{/key}</span>
  <span class="n gift">{@html ico(I.gift)}<b>{Math.round(shown.current)}</b></span>
  {#each deltas as d (d.id)}
    <span class="delta" class:neg={d.d < 0} out:fade={{ duration: 200 }}>{d.d > 0 ? '+' : ''}{d.d}</span>
  {/each}
</div>

<style>
  .row {
    position: relative;
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    align-items: center;
    gap: calc(var(--u) * 0.55);
    padding: calc(var(--u) * 0.3) calc(var(--u) * 0.9) calc(var(--u) * 0.3) calc(var(--u) * 0.3);
    transition: transform 0.3s var(--out);
  }
  .row.lit {
    transform: translateX(8px) scale(1.03);
  }
  .face {
    width: calc(var(--row, 2.6) * var(--u));
  }
  .name {
    min-width: 0;
    font: 800 var(--fs-s) / 1 var(--label);
    color: #fff;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .n {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: 800 max(15px, calc(var(--u) * 1.2)) / 1 var(--label);
    font-variant-numeric: tabular-nums;
    color: #fff;
  }
  .n :global(svg) {
    width: 0.85em;
    height: 0.85em;
  }
  .star :global(svg) {
    color: #ffd23f;
    filter: drop-shadow(0 0 6px rgba(255, 210, 63, 0.6));
  }
  .gift {
    opacity: 0.85;
  }
  .delta {
    position: absolute;
    right: 4px;
    bottom: -4px;
    font: 800 var(--fs-m) var(--label);
    color: var(--slime);
    text-shadow: 0 0 14px var(--slime), 0 2px 0 #000;
    animation: rise 1.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    pointer-events: none;
  }
  .delta.neg {
    color: var(--blood);
    text-shadow: 0 0 14px var(--blood), 0 2px 0 #000;
  }
  @keyframes rise {
    from {
      transform: translateY(10px) scale(0.6);
      opacity: 0;
    }
    20% {
      transform: translateY(0) scale(1.1);
      opacity: 1;
    }
    to {
      transform: translateY(-40px) scale(1);
      opacity: 0;
    }
  }
</style>
