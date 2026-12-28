<script lang="ts">
  // A question for everyone: the options, the countdown, and each player's face sitting on its current answer.
  // Faces slide from one option to the next as people change their mind; the reveal lights what was right.
  import { crossfade, scale } from 'svelte/transition'
  import { flip } from 'svelte/animate'
  import { backOut, cubicOut } from 'svelte/easing'
  import { ico } from '../lib/icons'
  import { md } from './md'
  import { cardLabel } from '../lib/rules'
  import { byId, type Panel } from '../lib/state.svelte'
  import { polls } from '../lib/phones.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { tx } from '../lib/settings.svelte'

  let { panel: p, now }: { panel: Extract<Panel, { kind: 'poll' }>; now: number } = $props()
  const left = $derived(Math.max(0, p.ms - (now - p.start)))
  const [send, receive] = crossfade({ duration: 320, easing: cubicOut, fallback: (n) => scale(n, { start: 0.5, duration: 200, easing: backOut }) })
  const n = $derived(p.options.length)
  const cols = $derived(n <= 4 ? n : n === 6 ? 3 : Math.ceil(n / 2))
  const crushed = $derived(p.stage.type === 'sides' ? p.stage.crushed : null)
  // Who stands on option k. Out players sit in their own row, except those who just fell: they stay where they fell.
  const on = (k: number) => p.ids.filter((id) => polls.picks[id] === k)
  const idle = $derived(p.ids.filter((id) => polls.picks[id] === undefined))
  const red = (s: string) => s === '♥' || s === '♦'
</script>

{#snippet face(id: string)}
  {@const q = byId(id)}
  <span class="face" class:out={p.out.includes(id)} style="--c:{q.color}">
    <i>{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</i>
    <b>{q.name}{#if p.points}<em>{p.points[id] ?? 0}</em>{/if}</b>
  </span>
{/snippet}

<div class="poll" class:two={n === 2} style="--f:{p.ids.length < 7 ? 5 : p.options[0].pid ? 3.4 : 4}em" class:revealed={p.reveal} in:scale={{ start: 0.94, duration: 260, easing: cubicOut }}>
  <header>
    <div class="ring" class:hurry={left < 3500 && !p.reveal} style="--p:{left / p.ms}">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle class="run" cx="50" cy="50" r="44" pathLength="1" /></svg>
      <span>{#if p.reveal || !left}{@html ico(p.icon)}{:else}{Math.ceil(left / 1000)}{/if}</span>
    </div>
    <div>
      <h1>{@html ico(p.title)}</h1>
      <p>{@html md(p.body)}</p>
    </div>
  </header>

  {#if p.stage.type === 'cards'}
    <div class="cards">
      {#each p.stage.cards as c, i (i)}
        <div class="pc" class:up={c.up} class:red={red(c.suit)}>
          <div class="fr"><b>{cardLabel(c.rank)}</b>{@html ico(c.suit)}</div>
          <div class="bk">?</div>
        </div>
      {/each}
    </div>
  {:else if p.stage.type === 'rps'}
    <div class="house glass">
      <span>{tx('The house', 'La maison')}</span>
      {#key p.stage.host}<b in:scale={{ start: 2, duration: 320, easing: backOut }}>{#if p.stage.host === null}?{:else}{@html ico(p.options[p.stage.host].icon ?? '')}{/if}</b>{/key}
    </div>
  {/if}

  <div class="options" style="--cols:{cols}">
    {#each p.options as o, k}
      <section class="glass" class:lit={p.reveal?.includes(k)} class:no={p.reveal && !p.reveal.includes(k)} class:crushed={crushed === k} class:who={o.pid} style="--c:{o.pid ? byId(o.pid).color : ['var(--blood)', 'var(--ecto)', 'var(--candy)', 'var(--hex)'][k % 4]}">
        <div class="what">
          {#if o.pid && portraits[byId(o.pid).avatar]}<img src={portraits[byId(o.pid).avatar]} alt="" />{:else if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
          <strong>{o.label}</strong>
        </div>
        <div class="faces">
          {#each on(k) as id (id)}
            <div animate:flip={{ duration: 220 }} in:receive={{ key: id }} out:send={{ key: id }}>{@render face(id)}</div>
          {/each}
        </div>
      </section>
    {/each}
  </div>

  <footer>
    {#each idle as id (id)}
      <div animate:flip={{ duration: 220 }} in:receive={{ key: id }} out:send={{ key: id }}>{@render face(id)}</div>
    {/each}
  </footer>
</div>

<style>
  .poll {
    font-size: min(1.15vw, 2.04vh);
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: safe center;
    gap: 1.3em;
    padding: 1.5em;
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--ink) 62%, transparent), color-mix(in oklab, var(--ink) 88%, transparent));
    pointer-events: none;
  }
  header {
    display: flex;
    align-items: center;
    gap: 1.6em;
    max-width: 60em;
  }
  h1 {
    margin: 0;
    font: 400 3em / 1.05 var(--display);
    color: var(--candy);
  }
  header p {
    margin: 0.35em 0 0;
    font: 500 1.5em / 1.3 var(--ui);
    text-wrap: balance;
  }
  header p :global(strong) {
    font-weight: 800;
  }
  .ring {
    position: relative;
    flex: none;
    width: 7em;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    color: var(--candy);
  }
  .ring span {
    position: relative; /* above the ring */
    color: var(--bone);
    font: 800 2.9em var(--label);
    font-variant-numeric: tabular-nums;
    display: grid;
  }
  .ring svg:not(:global(.lucide)) {
    position: absolute;
    inset: 0;
    rotate: -90deg;
  }
  circle {
    fill: color-mix(in oklab, var(--ink) 60%, transparent);
    stroke: rgba(255, 255, 255, 0.14);
    stroke-width: 7;
  }
  .run {
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-dasharray: var(--p) 1;
  }
  .hurry {
    color: var(--blood);
    animation: beat 0.5s ease-out infinite;
  }
  @keyframes beat {
    from {
      transform: scale(1.1);
    }
  }
  .options {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: 1.2em;
    width: min(74em, 94vw);
  }
  section {
    --fill: 34%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.9em;
    min-height: 15em;
    padding: 1.4em 1em 1.1em;
    transition: transform 0.35s cubic-bezier(0.23, 1, 0.32, 1), opacity 0.35s;
    transform-origin: bottom;
  }
  .two section {
    min-height: 21em;
  }
  section.lit {
    --fill: 72%;
    transform: scale(1.035);
  }
  section.no {
    opacity: 0.45;
  }
  section.crushed {
    transform: scaleY(0.22);
  }
  .what {
    display: grid;
    justify-items: center;
    gap: 0.5em;
    text-align: center;
  }
  .oi {
    font-size: 3.6em;
    line-height: 1;
    display: grid;
  }
  .two .oi {
    font-size: 5.4em;
  }
  .what img {
    width: 4.6em;
    aspect-ratio: 1;
    border-radius: 1.3em;
    background: color-mix(in oklab, var(--c) 40%, var(--ink));
  }
  .what strong {
    font: 700 1.45em / 1.15 var(--label);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .who .what {
    grid-template-columns: auto auto;
    align-items: center;
    gap: 0.9em;
  }
  section.who {
    min-height: 12em;
  }
  .faces {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.7em;
    margin-top: auto;
  }
  footer {
    display: flex;
    justify-content: center;
    gap: 1em;
    min-height: 7em;
  }
  .face {
    display: grid;
    justify-items: center;
    gap: 0.3em;
    transition: opacity 0.3s;
  }
  .face i {
    width: var(--f);
    aspect-ratio: 1;
    border-radius: 1.1em;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 45%, var(--ink));
    box-shadow: 0 0 0 0.18em var(--c);
  }
  .face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .face b {
    font: 700 1.2em var(--ui);
    max-width: 7em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-shadow: 0 1px 4px var(--ink);
  }
  .face em {
    margin-left: 0.35em;
    padding: 0 0.45em;
    border-radius: 1em;
    background: var(--candy);
    color: var(--ink);
    font-style: normal;
    text-shadow: none;
  }
  .face.out {
    opacity: 0.4;
    filter: grayscale(1);
  }
  .cards {
    display: flex;
    gap: 1em;
    perspective: 60em;
  }
  .pc {
    position: relative;
    width: 6.6em;
    aspect-ratio: 5 / 7;
    transform-style: preserve-3d;
    transform: rotateY(180deg);
    transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .pc.up {
    transform: none;
  }
  .pc > div {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    border-radius: 0.8em;
    backface-visibility: hidden;
    font: 800 2.4em / 1.1 var(--label);
    background: #fff6ea;
    color: #1a1024;
    box-shadow: 0 0.3em 0.8em rgba(0, 0, 0, 0.4);
  }
  .pc.red .fr {
    color: #d3123f;
  }
  .pc .bk {
    transform: rotateY(180deg);
    background: repeating-linear-gradient(45deg, color-mix(in oklab, var(--blood) 80%, #000) 0 0.25em, var(--blood) 0.25em 0.5em);
    color: #fff;
  }
  .house {
    display: flex;
    align-items: center;
    gap: 1em;
    padding: 0.7em 1.6em;
    font: 700 1.3em var(--label);
  }
  .house b {
    font-size: 2.6em;
    line-height: 1;
    display: grid;
    min-width: 1em;
    text-align: center;
  }
  @media (prefers-reduced-motion: reduce) {
    .hurry {
      animation: none;
    }
  }
</style>
