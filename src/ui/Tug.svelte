<script lang="ts">
  // The rope between two teams. It slides with every pull; a knot past a line and it is over.
  import { scale } from 'svelte/transition'
  import { Spring } from 'svelte/motion'
  import { backOut, cubicOut } from 'svelte/easing'
  import { ico } from '../lib/icons'
  import { md } from './md'
  import { byId, type Panel } from '../lib/state.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { tx } from '../lib/settings.svelte'

  let { panel: p, now }: { panel: Extract<Panel, { kind: 'tug' }>; now: number } = $props()
  const t = $derived(now - p.start)
  const pos = new Spring(0, { stiffness: 0.12, damping: 0.6 })
  $effect(() => void (pos.target = Math.max(-1.15, Math.min(1.15, p.pos))))
  const names = $derived([tx('Left', 'Gauche'), tx('Right', 'Droite')])
</script>

<div class="tug" in:scale={{ start: 0.95, duration: 260, easing: cubicOut }}>
  <h1>{@html ico(p.icon)} {p.title}</h1>
  <p class="body">
    {#if t < 0}{@html md(p.text)} <b>{Math.ceil(-t / 1000)}</b>
    {:else if p.won !== null}<b>{tx(`${names[p.won]} wins!`, `${names[p.won]} gagne !`)}</b>
    {:else}<b>{Math.max(0, Math.ceil((p.ms - t) / 1000))}</b>{/if}
  </p>
  <div class="field">
    <i class="line a"></i><i class="mid"></i><i class="line b"></i>
    <div class="rope" style="translate:{pos.current * 15}vw 0"><span class="cord"></span><span class="knot"></span></div>
    {#each p.teams as team, k}
      <div class="team" class:right={k === 1} class:lost={p.won === 1 - k} style="--c:{k ? 'var(--ecto)' : 'var(--blood)'}; translate:{pos.current * 15}vw 0">
        {#if now - p.boost[k] < 800 && t > 0}<strong in:scale={{ start: 1.7, duration: 200, easing: backOut }}>{tx('Together! ×2', 'Ensemble ! ×2')}</strong>{/if}
        <h2>{names[k]}</h2>
        <ol>
          {#each team as id}
            {@const q = byId(id)}
            <li class:pull={now - (p.pulls[id] ?? -1e4) < 350}><span class="face">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span><b>{q.name}</b></li>
          {/each}
        </ol>
      </div>
    {/each}
  </div>
</div>

<style>
  .tug {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    grid-template-rows: auto auto 1fr;
    justify-items: center;
    padding-top: 7vh;
    background: color-mix(in oklab, var(--ink) 82%, transparent);
    font: 600 var(--fs-m) / 1.35 var(--ui);
    text-align: center;
    pointer-events: none;
    overflow: hidden;
  }
  h1 {
    margin: 0;
    font: 800 var(--fs-xl) / 1.1 var(--ui);
  }
  .body {
    margin: 0.4em 0 0;
    max-width: 40ch;
    font-size: var(--fs-l);
  }
  .body b {
    color: var(--candy);
    font-variant-numeric: tabular-nums;
  }
  .field {
    position: relative;
    width: 100%;
  }
  .line,
  .mid {
    position: absolute;
    top: 22%;
    bottom: 22%;
    left: 35%;
    width: 6px;
    margin-left: -3px;
    background: var(--blood);
  }
  .line.b {
    left: 65%;
    background: var(--ecto);
  }
  .mid {
    left: 50%;
    width: 2px;
    background: var(--bone-dim);
  }
  .rope {
    position: absolute;
    top: 50%;
    left: -20%;
    right: -20%;
  }
  .cord {
    position: absolute;
    inset: -9px 0 auto;
    height: 18px;
    background: repeating-linear-gradient(115deg, #e8c48a 0 16px, #b98d52 16px 22px);
  }
  .knot {
    position: absolute;
    left: 50%;
    top: 0;
    width: 34px;
    height: 74px;
    translate: -50% -50%;
    border-radius: var(--r-s);
    background: var(--candy);
  }
  .team {
    position: absolute;
    left: 2vw;
    width: 29vw;
    top: 50%;
    transform: translateY(-50%);
  }
  .team.right {
    left: auto;
    right: 2vw;
  }
  .team.lost {
    opacity: 0.4;
  }
  .team strong {
    position: absolute;
    inset: auto 0 100%;
    font-size: var(--fs-l);
    color: var(--candy);
  }
  h2 {
    margin: 0 0 0.3em;
    font: 800 var(--fs-l) var(--ui);
    color: var(--c);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(var(--u) * 0.6);
  }
  li {
    width: calc(var(--u) * 6);
    transition: transform 0.18s var(--out);
  }
  li.pull {
    transform: translateX(calc(var(--u) * -0.9)) rotate(-9deg);
  }
  .right li.pull {
    transform: translateX(calc(var(--u) * 0.9)) rotate(9deg);
  }
  li b {
    display: block;
    margin-top: -0.3em;
    overflow: hidden;
    text-overflow: ellipsis;
    border-radius: 4px;
    background: color-mix(in oklab, var(--c) 55%, var(--ink));
    font-size: var(--fs-s);
  }
</style>
