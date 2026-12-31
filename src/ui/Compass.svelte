<script lang="ts">
  // Everybody's phone as a needle on one big compass. The top is where the TV was when the round started.
  import { scale } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import { ico } from '../lib/icons'
  import { md } from './md'
  import { byId, type Panel } from '../lib/state.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { tx } from '../lib/settings.svelte'
  import { apart } from '../phone/games/logic'

  let { panel: p, now }: { panel: Extract<Panel, { kind: 'compass' }>; now: number } = $props()
  const t = $derived(now - p.start)
  const left = $derived(Math.max(0, p.ms - t))
  const ids = $derived(Object.keys(p.points))
  /** Needles side by side sit on shorter and shorter circles, so every face stays readable. */
  const needles = $derived.by(() => {
    const out: { id: string; a: number; r: number }[] = []
    if (t < 0 || p.hidden) return out
    for (const id of ids) {
      if (p.dirs[id] === undefined) continue
      const taken = out.filter((o) => apart(o.a, p.dirs[id]) < 17).map((o) => o.r)
      out.push({ id, a: p.dirs[id], r: [40, 29, 18, 35, 24].find((r) => !taken.includes(r)) ?? 40 })
    }
    return out
  })
  const at = (a: number, r: number) => `left:${50 + Math.sin((a * Math.PI) / 180) * r}%; top:${50 - Math.cos((a * Math.PI) / 180) * r}%`
</script>

{#snippet face(id: string)}{@const q = byId(id)}{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}{/snippet}

<div class="compass" in:scale={{ start: 0.95, duration: 260, easing: cubicOut }}>
  <section>
    <h1>{@html ico(p.icon)} {p.title}</h1>
    <p class="body">{@html md(p.body)}</p>
    {#if t < 0}
      <p class="aim">{tx('Point your phone at the TV', 'Pointe ton téléphone vers la télé')} <b>{Math.ceil(-t / 1000)}</b></p>
    {:else if p.good}
      <p class="aim">{p.good.length ? tx(`${p.good.length} got it`, `${p.good.length} ${p.good.length > 1 ? 'ont réussi' : 'a réussi'}`) : tx('Nobody got it', 'Personne n\'a réussi')}</p>
    {:else}
      <p class="aim"><b>{Math.ceil(left / 1000)}</b></p>
    {/if}
    <ol>
      {#each [...ids].sort((a, b) => p.points[b] - p.points[a]) as id (id)}
        <li class="pill" class:lit={p.good?.includes(id)} style="--c:{byId(id).color}"><span class="face">{@render face(id)}</span><span>{byId(id).name}</span><b>{p.points[id]}</b></li>
      {/each}
    </ol>
  </section>
  <div class="rose">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" />
      {#each { length: 36 } as _, i}<line x1="50" x2="50" y1="4.4" y2={i % 9 ? 6.4 : 9} transform="rotate({i * 10} 50 50)" />{/each}
      {#each needles as n (n.id)}<line class="needle" x1="50" y1="50" x2="50" y2={50 - n.r} style="stroke:{byId(n.id).color}; opacity:{p.good && !p.good.includes(n.id) ? 0.3 : 1}" transform="rotate({n.a} 50 50)" />{/each}
    </svg>
    {#if p.ring}
      {#each p.ring as id, i}<span class="spot" style="--c:{byId(id).color}; {at((i * 360) / p.ring.length, 53)}"><span class="face">{@render face(id)}</span>{byId(id).name}</span>{/each}
    {:else}<span class="tv" style={at(0, 50)}>{tx('TV', 'Télé')}</span>{/if}
    {#if p.hidden && t >= 0}<strong class="secret">?</strong>{/if}
    {#each needles as n (n.id)}
      <span class="tip" class:off={p.good && !p.good.includes(n.id)} class:lead={n.id === p.lead} style="--c:{byId(n.id).color}; {at(n.a, n.r)}"><span class="face">{@render face(n.id)}</span><b>{byId(n.id).name}</b></span>
    {/each}
  </div>
</div>

<style>
  .compass {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    grid-template-columns: 1fr min(74vh, 48vw);
    gap: calc(var(--u) * 5);
    align-items: center;
    padding: 0 calc(var(--u) * 7) 0 calc(var(--u) * 4);
    background: color-mix(in oklab, var(--ink) 90%, transparent);
    font: 600 var(--fs-m) / 1.35 var(--ui);
    pointer-events: none;
  }
  h1 {
    margin: 0;
    font: 800 var(--fs-xl) / 1.05 var(--ui);
  }
  .body {
    margin: 0.5em 0;
    font-size: var(--fs-l);
    max-width: 26ch;
  }
  .aim {
    margin: 0 0 1em;
    min-height: 1.4em;
    font-size: var(--fs-l);
    color: var(--candy);
  }
  .aim b {
    font-size: 1.4em;
    font-variant-numeric: tabular-nums;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    max-width: 34em;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.2em 0.8em 0.2em 0.4em;
  }
  li .face {
    width: 2em;
  }
  li b {
    margin-left: auto;
  }
  .rose {
    position: relative;
    aspect-ratio: 1;
  }
  svg {
    position: absolute;
    inset: 0;
    overflow: visible;
  }
  circle {
    fill: var(--ink-2);
    stroke: var(--bone-dim);
    stroke-width: 0.4;
  }
  line {
    stroke: var(--bone-dim);
    stroke-width: 0.4;
  }
  .needle {
    stroke-width: 1;
    stroke-linecap: round;
  }
  .tip,
  .spot,
  .tv {
    position: absolute;
    translate: -50% -50%;
    display: grid;
    justify-items: center;
    font-weight: 700;
    white-space: nowrap;
  }
  .tip .face {
    width: calc(var(--u) * 4);
  }
  .tip b {
    margin-top: -0.4em;
    padding: 0 0.4em;
    border-radius: 4px;
    background: var(--c);
    color: #fff;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
    font-size: var(--fs-s);
  }
  .tip.lead .face {
    width: calc(var(--u) * 6);
  }
  .tip.off {
    opacity: 0.35;
  }
  .spot .face {
    width: calc(var(--u) * 5);
  }
  .tv {
    padding: 0.1em 0.7em;
    border-radius: 4px;
    background: var(--candy);
    color: var(--ink);
  }
  .secret {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font: 800 calc(var(--u) * 14) var(--ui);
    color: var(--bone-dim);
  }
</style>
