<script lang="ts">
  import { I } from '../lib/theme'
  // One scoreboard row: portrait, name, stars, gifts. Drinks, items and effects live on the phones.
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

<div class="row" class:turn style="--c:{p.color}">
  <div class="face">{#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}</div>
  <span class="name">{p.name}</span>
  <span class="n star">{@html ico(I.star)}{#key p.stars}<b in:scale={{ start: 1.8, duration: 450 }}>{p.stars}</b>{/key}</span>
  <span class="n gift">{@html ico(I.gift)}<b>{Math.round(shown.current)}</b></span>
  {#each deltas as d (d.id)}
    <span class="delta" class:neg={d.d < 0} out:fade={{ duration: 200 }}>{d.d > 0 ? '+' : ''}{d.d}</span>
  {/each}
</div>

<style>
  /* Frosted glass tinted with the player's colour: just who, and the two numbers that decide the game. */
  .row {
    position: relative;
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    align-items: center;
    gap: 10px;
    padding: 6px 14px 6px 6px;
    border-radius: 999px;
    background: linear-gradient(120deg, color-mix(in oklab, var(--c) 30%, transparent), color-mix(in oklab, var(--c) 10%, transparent));
    backdrop-filter: blur(14px) saturate(1.4);
    -webkit-backdrop-filter: blur(14px) saturate(1.4);
    border: 1px solid color-mix(in oklab, var(--c) 45%, rgba(255, 255, 255, 0.15));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 8px 24px rgba(0, 0, 0, 0.25);
    transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), background 0.3s, box-shadow 0.3s;
  }
  .row.turn {
    transform: translateX(8px) scale(1.04);
    background: linear-gradient(120deg, color-mix(in oklab, var(--c) 62%, transparent), color-mix(in oklab, var(--c) 28%, transparent));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3), 0 0 32px color-mix(in oklab, var(--c) 55%, transparent);
  }
  .face {
    width: clamp(36px, 2.5vw, 50px);
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 45%, var(--ink));
  }
  .face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .name {
    min-width: 0;
    font: 800 clamp(14px, 1.05vw, 21px) / 1 var(--label);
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
    font: 800 clamp(15px, 1.15vw, 23px) / 1 var(--label);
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
    font: 800 clamp(18px, 1.4vw, 28px) var(--label);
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
