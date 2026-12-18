<script lang="ts">
  import { I } from '../lib/theme'
  // One scoreboard row: portrait, name, and the two numbers that decide the game (stars, gifts)
  // as big chips readable from the couch. Drinks and items are the small line underneath.
  import { Tween } from 'svelte/motion'
  import { cubicOut } from 'svelte/easing'
  import { fade, scale } from 'svelte/transition'
  import { ITEMS } from '../lib/content'
  import { tx } from '../lib/settings.svelte'
  import type { Player } from '../lib/rules'
  import { portraits } from '../scene/portraits.svelte'
  import { crews } from '../lib/state.svelte'

  let { p, rank, turn }: { p: Player; rank: number; turn: boolean } = $props()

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
  {#if turn}<span class="driver" in:scale={{ start: 0.6, duration: 260 }}>{crews() ? `${I.ride} ${tx('driving', 'aux rênes')}` : tx('playing', 'joue')}</span>{/if}
  <div class="face">
    {#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}
    <span class="rank">{rank}</span>
  </div>
  <div class="who">
    <span class="name">{p.name}</span>
    <span class="meta">
      <b>🍺 {p.sips}</b>{#if p.shots}<b>🥃 {p.shots}</b>{/if}{#if p.bottoms}<b>🍻 {p.bottoms}</b>{/if}
      {#each p.items as k}<b class="item">{ITEMS[k].icon}</b>{/each}
      {#each p.effects as e}<b class="fx">{e.label}</b>{/each}
    </span>
  </div>
  <div class="chips">
    {#key p.stars}<span class="chip star" in:scale={{ start: 1.8, duration: 450 }}><i>{I.star}</i>{p.stars}</span>{/key}
    <span class="chip gift"><i>{I.gift}</i>{Math.round(shown.current)}</span>
  </div>
  {#each deltas as d (d.id)}
    <span class="delta" class:neg={d.d < 0} out:fade={{ duration: 200 }}>{d.d > 0 ? '+' : ''}{d.d}</span>
  {/each}
</div>

<style>
  .row {
    position: relative;
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 10px 12px 10px 10px;
    border-radius: 18px;
    background: linear-gradient(90deg, color-mix(in oklab, var(--c) 22%, var(--ink-2)), color-mix(in oklab, var(--ink-2) 80%, transparent));
    box-shadow: inset 5px 0 0 var(--c), 0 8px 20px rgba(0, 0, 0, 0.35);
    transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s;
  }
  .row.turn {
    transform: translateX(8px) scale(1.05);
    box-shadow: inset 5px 0 0 var(--c), 0 0 0 3px var(--c), 0 0 40px color-mix(in oklab, var(--c) 50%, transparent);
  }
  .driver {
    position: absolute;
    top: -11px;
    right: 14px;
    padding: 3px 10px;
    border-radius: 999px;
    background: var(--c);
    color: var(--ink);
    font: 800 clamp(10px, 0.7vw, 13px) var(--label);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .face {
    position: relative;
    width: clamp(48px, 3.4vw, 68px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 35%, color-mix(in oklab, var(--c) 60%, #fff 10%), color-mix(in oklab, var(--c) 35%, var(--ink)));
    box-shadow: 0 0 0 3px var(--c);
  }
  .face img {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
  }
  .rank {
    position: absolute;
    left: -6px;
    top: -6px;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--bone);
    color: var(--ink);
    font: 800 12px var(--label);
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 4px;
  }
  .name {
    font: 800 clamp(15px, 1.15vw, 23px) / 1.05 var(--label);
    text-transform: uppercase;
    color: var(--c);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    font-size: clamp(12px, 0.8vw, 15px);
    color: var(--bone-dim);
  }
  .meta b {
    font-weight: 600;
  }
  .meta .fx {
    padding: 0 6px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.1);
    color: var(--bone);
  }
  .chips {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .chip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    min-width: 3.6em;
    padding: 3px 10px 3px 7px;
    border-radius: 999px;
    font: 800 clamp(16px, 1.3vw, 26px) / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .chip i {
    font-style: normal;
    font-size: 0.8em;
  }
  .star {
    background: #2a2108;
    border: 2px solid #ffd23f;
    color: #ffd23f;
    box-shadow: 0 0 14px rgba(255, 210, 63, 0.35);
  }
  .gift {
    background: rgba(255, 255, 255, 0.12);
    color: var(--bone);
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
