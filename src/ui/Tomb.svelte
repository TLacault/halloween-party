<script lang="ts">
  // One leaderboard row: a small tombstone with the monster's portrait. Souls count up/down,
  // the change floats off the stone, and this player's drink notices slide out to its right.
  import { Tween } from 'svelte/motion'
  import { cubicOut } from 'svelte/easing'
  import { fly, fade } from 'svelte/transition'
  import { flip } from 'svelte/animate'
  import type { Player } from '../lib/rules'
  import { ui } from '../lib/state.svelte'
  import { portraits } from '../scene/portraits.svelte'

  let { p, rank, turn }: { p: Player; rank: number; turn: boolean } = $props()

  const shown = new Tween(p.souls, { duration: 700, easing: cubicOut })
  let deltas = $state<{ id: number; d: number }[]>([])
  let last = p.souls
  let n = 0
  $effect(() => {
    const now = p.souls
    if (now === last) return
    const id = ++n
    deltas.push({ id, d: now - last })
    setTimeout(() => (deltas = deltas.filter((x) => x.id !== id)), 1400)
    last = now
    shown.target = now
  })

  const notes = $derived(ui.toasts.filter((t) => t.pid === p.id).slice(-2))
</script>

<div class="tomb" class:turn style="--c:{p.color}">
  <div class="face">
    {#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}
    <span class="rank">{rank}</span>
  </div>
  <div class="who">
    <span class="name">{p.name}</span>
    <span class="meta">🍺 {p.sips}{#if p.shots} · 🥃 {p.shots}{/if}{#if p.bottoms} · 🍻 {p.bottoms}{/if}</span>
    {#if p.effects.length}
      <span class="fx">{#each p.effects as e}<em>{e.label}</em>{/each}</span>
    {/if}
  </div>
  <span class="souls">{Math.round(shown.current)}</span>

  {#each deltas as d (d.id)}
    <span class="delta" class:neg={d.d < 0} out:fade={{ duration: 200 }}>{d.d > 0 ? '+' : ''}{d.d}</span>
  {/each}

  <div class="notes">
    {#each notes as t (t.id)}
      <span class="note" in:fly={{ x: -40, duration: 320, easing: cubicOut }} out:fade={{ duration: 250 }} animate:flip={{ duration: 250 }}>{t.text}</span>
    {/each}
  </div>
</div>

<style>
  .tomb {
    position: relative;
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 8px 14px 8px 8px;
    border-radius: 44px 44px 8px 8px / 30px 30px 8px 8px;
    background: linear-gradient(180deg, #4b4459, #2f2a3b 65%, #241f2e);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.1), inset 0 -8px 16px rgba(0, 0, 0, 0.35), 0 6px 18px rgba(0, 0, 0, 0.4);
    transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s;
  }
  .tomb.turn {
    transform: translateX(10px) scale(1.04);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.12), 0 0 0 2px var(--c), 0 0 34px color-mix(in oklab, var(--c) 45%, transparent);
  }
  .face {
    position: relative;
    width: clamp(46px, 3.2vw, 64px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 35%, color-mix(in oklab, var(--c) 60%, #fff 10%), color-mix(in oklab, var(--c) 35%, #0b0618));
    box-shadow: 0 0 0 3px var(--c);
    overflow: visible;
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
    bottom: -4px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--bone);
    color: var(--ink);
    font: 800 11px var(--label);
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }
  .name {
    font: 700 clamp(14px, 1.05vw, 21px) / 1.1 var(--label);
    text-transform: uppercase;
    letter-spacing: 0.02em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    font-size: clamp(12px, 0.8vw, 16px);
    color: var(--bone-dim);
  }
  .fx {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .fx em {
    font-style: normal;
    font-size: clamp(11px, 0.7vw, 13px);
    padding: 1px 6px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.3);
  }
  .souls {
    font: 800 clamp(24px, 1.9vw, 40px) / 1 var(--label);
    font-variant-numeric: tabular-nums;
    color: var(--bone);
    text-shadow: 0 2px 0 #000;
  }
  .delta {
    position: absolute;
    right: 10px;
    top: -6px;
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
  .notes {
    position: absolute;
    left: calc(100% + 10px);
    top: 50%;
    translate: 0 -50%;
    display: flex;
    gap: 6px;
    pointer-events: none;
  }
  .note {
    padding: 6px 12px;
    border-radius: 999px;
    background: color-mix(in oklab, var(--c) 30%, #0b0618 85%);
    box-shadow: 0 0 0 2px var(--c), 0 6px 20px rgba(0, 0, 0, 0.5);
    font: 700 clamp(13px, 0.95vw, 19px) var(--label);
    white-space: nowrap;
  }
</style>
