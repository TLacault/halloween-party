<script lang="ts">
  import { ico } from '../lib/icons'
  import { scale, fade } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import type { Panel, Hit } from '../lib/state.svelte'
  import { byId } from '../lib/state.svelte'
  import { flip } from 'svelte/animate'
  import { seeded } from '../scene/models'
  import { tr, tx } from '../lib/settings.svelte'
  import { md } from './md'
  import { portraits } from '../scene/portraits.svelte'

  let { panel: p, now }: { panel: Panel; now: number } = $props()

  // Bat flight paths, fixed per round so they don't jump around between frames.
  const batPaths = $derived.by(() => {
    if (p.kind !== 'bats' || p.reveal) return []
    const r = seeded(Math.floor(p.seed * 1e6) + 1)
    return Array.from({ length: p.count }, () => {
      const fromLeft = r() < 0.5
      return {
        delay: r() * (p.duration - 2200),
        dur: 1400 + r() * 1400,
        y0: 10 + r() * 70,
        y1: 10 + r() * 70,
        fromLeft,
        size: 50 + r() * 70,
        wob: r() * 6,
      }
    })
  })

  // Up to four people: each one stands there with what they got. More: one line per result, with everyone it goes to.
  const got = $derived.by(() => {
    const by = new Map<string, Hit[]>()
    if (p.kind !== 'hits') return { few: true, rows: [] }
    const few = new Set(p.items.map((h) => h.pid)).size < 5
    for (const h of p.items) {
      const key = few ? h.pid : `${h.tone}${h.icon}${h.text}`
      by.set(key, [...(by.get(key) ?? []), h])
    }
    return { few, rows: [...by.values()].sort((a, b) => (few ? 0 : b.length - a.length)) }
  })
</script>

{#snippet what(h: Hit)}
  {@const [res, ...why] = h.text.split(' · ')}
  <span class="what {h.tone}">{@html ico(h.icon)} <span><b>{@html ico(res)}</b>{#if why.length}<small>{@html ico(why.join(' · '))}</small>{/if}</span></span>
{/snippet}

{#if p.kind !== 'rng'}
  <div class="scrim" transition:fade={{ duration: 150 }}></div>
{/if}

{#if p.kind === 'hotskull'}
  {@const heat = Math.min(1, (now - p.start) / p.fuse)}
  {@const holder = byId(p.holder)}
  <div class="glass game bomb" in:scale={{ start: 0.94, duration: 240, easing: cubicOut }}>
    <p class="sub">{@html ico(p.title)}</p>
    <h1>{@html ico(p.category)}</h1>
    <p class="body">{tx('Say one, then pass the bomb on your phone', 'Dis-en un, puis passe la bombe sur ton téléphone')}</p>
    <div class="who hold" style="--c:{holder.color}">
      {#if p.boom}
        <span class="skull" in:scale={{ start: 0.4, duration: 240, easing: cubicOut }}>{@html ico('💥')}</span>
      {:else}
        <span class="skull" class:hot={heat > 0.6} style="animation-duration:{Math.max(0.08, 0.6 - heat * 0.5)}s">{@html ico('💣')}</span>
      {/if}
      {holder.name}
    </div>
  </div>
{:else if p.kind === 'bats'}
  {#if p.reveal}
    <div class="glass game" in:scale={{ start: 0.94, duration: 240, easing: cubicOut }}>
      <p class="body">{tx('There were', 'Il y en avait')}</p>
      <div class="big">{p.count}</div>
    </div>
  {:else}
    <div class="bats">
      {#each batPaths as b}
        {@const t = (now - p.start - b.delay) / b.dur}
        {#if t > 0 && t < 1}
          <span
            class="bat"
            style="left:{(b.fromLeft ? t : 1 - t) * 110 - 5}vw; top:{b.y0 + (b.y1 - b.y0) * t + Math.sin(t * 12 + b.wob) * 4}vh; font-size:{b.size}px; transform:scaleX({b.fromLeft ? -1 : 1})">{@html ico(tr('🦌'))}</span>
        {/if}
      {/each}
    </div>
  {/if}
{:else if p.kind === 'rng'}
  <!-- The object itself is 3D on the altar: only who throws and the result here. -->
  <div class="rng glass" in:fade={{ duration: 200 }}>
    <span>{@html ico(p.title || p.who)}</span>
    {#if p.done}<b in:scale={{ start: 1.25, duration: 220, easing: cubicOut }}>{@html ico(p.outcome)}</b>{/if}
  </div>
{:else if p.kind === 'hits'}
  <div class="game hits" class:few={got.few} class:beside={got.rows.length > (got.few ? 2 : 7)} class:glass={!got.few} in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 150 }}>
    {#if p.title}<h1>{#if p.icon}{@html ico(p.icon)} {/if}{@html ico(p.title)}</h1>{/if}
    {#if got.few}
      <ul class="glass">
        {#each got.rows as hits, i (hits[0].pid)}
          {@const q = byId(hits[0].pid)}
          <li style="--c:{q.color}; animation-delay:{i * 70}ms">
            {#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}
            <span class="who">{q.name}</span>
            {#each hits as h}{@render what(h)}{/each}
          </li>
        {/each}
      </ul>
    {:else}
      <ul class="table" class:two={got.rows.length > 7}>
        {#each got.rows as hits, i}
          <li style="animation-delay:{i * 50}ms">
            {@render what(hits[0])}
            <span class="names">{#each hits as h}{@const q = byId(h.pid)}<span class="who" style="--c:{q.color}">{q.name}</span>{/each}</span>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{:else if p.kind === 'menu'}
  <div class="glass game menu" class:beside={p.options.length > 6} in:scale={{ start: 0.96, duration: 220, easing: cubicOut }}>
    <h1>{@html ico(p.icon)} {@html ico(p.title)}</h1>
    <p class="body">{@html md(p.body)}</p>
    <ol class="options" class:grid={p.options.length > 6}>
      {#each p.options as o, i}
        <li class:inv={i === p.index} class:off={o.off}>
          {#if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
          <span><b>{@html ico(o.label)}</b>{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}</span>
        </li>
      {/each}
    </ol>
  </div>
{:else if p.kind === 'live'}
  <!-- A minigame running on every phone at once: the screen is the stands. -->
  {@const count = Math.ceil((p.start - now) / 1000)}
  {@const top = Math.max(1, ...p.rows.map((r) => r.progress))}
  {@const rows = p.done ? [...p.rows].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) : p.rows}
  <div class="glass game" in:scale={{ start: 0.96, duration: 220, easing: cubicOut }}>
    <h1>{@html ico(p.icon)} {@html ico(p.title)}</h1>
    {#if count > 0}
      <p class="body">{@html md(p.text)}</p>
      {#key count}<div class="big" in:scale={{ start: 1.2, duration: 260, easing: cubicOut }}>{count}</div>{/key}
      <p class="sub">{@html ico('📱')} {tx('On your phones!', 'Sur vos téléphones !')}</p>
    {:else}
      <ol class="lanes" class:two={rows.length > 8} style="--n:{Math.ceil(rows.length / 2)}">
        {#each rows as r (r.pid)}
          {@const q = byId(r.pid)}
          <li class:inv={p.done && r.rank === 1} class:wait={!p.done && !r.done} style="--c:{q.color}" animate:flip={{ duration: 300 }}>
            <span class="rank">{p.done ? r.rank : ''}</span>
            <span class="who">{q.name}</span>
            <span class="track"><i style="transform:scaleX({Math.max(0, r.progress / top)})"></i></span>
            <span class="val">{@html ico(r.label || (r.done ? '' : '…'))}</span>
          </li>
        {/each}
      </ol>
    {/if}
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: color-mix(in oklab, var(--ink) 42%, transparent);
    pointer-events: none;
  }
  .game {
    position: fixed;
    inset: 0;
    z-index: 20;
    width: fit-content;
    height: fit-content;
    max-width: 92vw;
    max-height: 94vh;
    margin: auto;
    padding: var(--s5) calc(var(--u) * 3);
    display: grid;
    justify-items: center;
    gap: var(--s2);
    text-align: center;
    pointer-events: none;
  }
  .beside {
    left: var(--board);
    max-width: calc(100vw - var(--board) - var(--s4));
  }
  h1 {
    margin: 0;
    font: 400 calc(var(--u) * 3.4) / 1.1 var(--display);
    text-wrap: balance;
  }
  h1 :global(svg:first-child) {
    margin-right: 0.12em;
  }
  .sub {
    margin: 0;
    font: 600 var(--fs-m) / 1.3 var(--ui);
    color: var(--candy);
  }
  .body {
    margin: 0;
    max-width: 44ch;
    font: 500 calc(var(--u) * 1.6) / 1.4 var(--ui);
    color: color-mix(in oklab, var(--bone) 60%, var(--bone-dim));
    text-wrap: balance;
  }
  .big {
    font: 700 calc(var(--u) * 13) / 1.1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  ul,
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .bomb h1 {
    max-width: calc(var(--u) * 42);
    font-size: calc(var(--u) * 4.6);
  }
  .hold {
    margin-top: var(--s3);
    font: 700 calc(var(--u) * 4) / 1.1 var(--ui);
  }
  .skull {
    order: -1;
    display: grid;
    font-size: calc(var(--u) * 9);
    margin-right: var(--s2);
    animation: shake 0.6s linear infinite;
  }
  .skull.hot {
    color: var(--blood);
  }
  @keyframes shake {
    25% {
      transform: rotate(5deg);
    }
    75% {
      transform: rotate(-5deg);
    }
  }
  .bats {
    position: fixed;
    inset: 0;
    z-index: 20;
    pointer-events: none;
    overflow: hidden;
  }
  .bat {
    position: absolute;
  }

  .rng {
    position: fixed;
    bottom: calc(var(--u) * 3);
    left: 50%;
    translate: -50% 0;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: var(--s4);
    padding: var(--s3) var(--s5);
    font: 600 var(--fs-l) / 1.1 var(--ui);
    white-space: nowrap;
    pointer-events: none;
  }
  .rng b {
    font: 700 calc(var(--u) * 2.8) / 1.1 var(--label);
    color: var(--candy);
  }

  /* ─── what just happened ─── */
  .what {
    display: flex;
    align-items: center;
    gap: 0.45em;
    font: 700 calc(var(--u) * 2) / 1.2 var(--ui);
    font-variant-numeric: tabular-nums;
    color: var(--candy);
  }
  .what span {
    color: var(--bone);
    text-wrap: balance;
    text-align: left;
  }
  .what small {
    display: block;
    font-size: var(--fs-m);
    font-weight: 500;
  }
  .loss {
    color: var(--blood);
  }
  .gain {
    color: var(--slime);
  }
  .block {
    color: var(--ecto);
  }
  @keyframes in {
    from {
      transform: translateY(12px);
      opacity: 0;
    }
  }
  .hits li {
    animation: in 0.28s var(--out) both;
  }
  .few {
    padding: 0;
    gap: calc(var(--u) * 7);
  }
  .few ul {
    display: flex;
    padding: var(--s3) var(--s4) var(--s4);
  }
  .few li {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s1);
    min-width: calc(var(--u) * 13);
    max-width: calc(var(--u) * 24);
    padding: 0 var(--s3);
  }
  /* They stand on the panel, heads and shoulders above its edge. */
  .few img {
    width: calc(var(--u) * 13);
    margin-top: calc(var(--u) * -7);
  }
  .few h1 {
    max-width: calc(var(--u) * 48);
  }
  .few:not(:has(h1)) {
    padding-top: calc(var(--u) * 7);
  }
  .few .who {
    font: 600 var(--fs-l) / 1.2 var(--ui);
  }
  .hits.glass {
    width: calc(var(--u) * 47);
    padding-inline: var(--s5);
    justify-items: start;
    text-align: left;
  }
  .hits.glass.beside {
    width: calc(var(--u) * 70);
  }
  .table {
    width: 100%;
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: var(--s5);
  }
  .table.two {
    grid-template-columns: repeat(2, auto 1fr);
  }
  .table li {
    display: grid;
    grid-column: span 2;
    grid-template-columns: subgrid;
    align-items: center;
    padding: var(--s2) 0;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }
  .table .what {
    max-width: calc(var(--u) * 18);
  }
  .names {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s1) var(--s3);
    font: 600 calc(var(--u) * 1.7) / 1.3 var(--ui);
  }

  /* ─── menu ─── */
  .menu {
    justify-items: start;
    text-align: left;
  }
  .options {
    width: calc(var(--u) * 42);
    margin-top: var(--s2);
    display: grid;
    gap: var(--s1);
  }
  .options.grid {
    width: calc(var(--u) * 64);
    grid-template-columns: repeat(4, 1fr);
  }
  .options li {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s2) var(--s3);
    border-radius: var(--r-s);
    font: 500 var(--fs-m) / 1.3 var(--ui);
    transition: opacity 0.15s;
  }
  .options li:not(.inv) {
    background: rgba(255, 255, 255, 0.07);
  }
  .options b {
    display: block;
    font-size: calc(var(--u) * 1.6);
  }
  small {
    font-size: calc(var(--u) * 1.25);
    opacity: 0.8;
  }
  .off {
    opacity: 0.4;
  }
  .oi {
    display: grid;
    font-size: calc(var(--u) * 2.2);
  }

  /* ─── minigames ─── */
  .lanes {
    margin-top: var(--s2);
    display: grid;
    width: calc(var(--u) * 54);
  }
  .lanes.two {
    grid-template-rows: repeat(var(--n), auto);
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    column-gap: var(--s5);
    width: calc(var(--u) * 78);
  }
  .lanes li {
    display: grid;
    grid-template-columns: 1.4em 8.4em 1fr 5em;
    align-items: center;
    gap: var(--s2);
    min-height: calc(var(--u) * 3.4);
    padding: 0 var(--s2);
    border-radius: var(--r-s);
    font: 600 calc(var(--u) * 1.5) / 1.2 var(--ui);
    text-align: left;
  }
  .lanes:not(.two) li {
    min-height: calc(var(--u) * 4);
  }
  .rank,
  .val {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .wait .val {
    opacity: 0.6;
  }
  .track {
    height: calc(var(--u) * 0.6);
    border-radius: 3px;
    background: color-mix(in oklab, currentColor 14%, transparent);
    overflow: hidden;
  }
  .track i {
    display: block;
    height: 100%;
    background: var(--c);
    transform-origin: left;
    transition: transform 0.2s ease-out;
  }
</style>
