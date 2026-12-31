<script lang="ts">
  // A question for everyone: the options, the countdown and who picked what, live. The reveal lights what was right.
  // Few players: their characters stand on the option they picked. A crowd: a count, a bar and the names.
  // Votes for a person (one option per player, up to 16) are a compact grid with the voters' names under each.
  import { crossfade, scale } from 'svelte/transition'
  import { flip } from 'svelte/animate'
  import { cubicOut } from 'svelte/easing'
  import { ico } from '../lib/icons'
  import { md } from './md'
  import { cardLabel } from '../lib/rules'
  import { byId, type Panel } from '../lib/state.svelte'
  import { polls } from '../lib/phones.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { tx } from '../lib/settings.svelte'

  let { panel: p, now }: { panel: Extract<Panel, { kind: 'poll' }>; now: number } = $props()
  const left = $derived(Math.max(0, p.ms - (now - p.start)))
  const [send, receive] = crossfade({ duration: 260, easing: cubicOut, fallback: (n) => scale(n, { start: 0.9, duration: 160 }) })
  const n = $derived(p.options.length)
  const people = $derived(!!p.options[0].pid)
  const few = $derived(p.ids.length < 5)
  // Four answers sit two by two, like every quiz on TV; people fill rows of four or five.
  const cols = $derived(p.options[0].draw !== undefined ? (n < 6 ? n : n < 9 ? 4 : n < 11 ? 5 : n < 15 ? 7 : 8) : people ? (n < 5 ? n : n < 9 || n > 15 ? 4 : 5) : n === 4 ? 2 : n > 4 ? 3 : n)
  const crushed = $derived(p.stage.type === 'sides' ? p.stage.crushed : null)
  const on = (k: number) => p.ids.filter((id) => polls.picks[id] === k)
  const idle = $derived(p.ids.filter((id) => polls.picks[id] === undefined && !p.out.includes(id)))
  const playing = $derived(p.ids.length - p.out.length)
  const out = $derived(p.out.filter((id) => polls.picks[id] === undefined))
  const red = (s: string) => s === '♥' || s === '♦'
</script>

{#snippet name(id: string, stand = false)}
  {@const q = byId(id)}
  <span class="who" class:stand class:out={p.out.includes(id)} style="--c:{q.color}">
    {#if stand && portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}
    <span>{q.name}{#if p.points?.[id]}<em>{p.points[id]}</em>{/if}</span>
  </span>
{/snippet}

<div class="poll" class:people class:few class:arty={p.options[0].draw !== undefined} in:scale={{ start: 0.98, duration: 220, easing: cubicOut }}>
  <header>
    <div class="q">
      <h2>{@html ico(p.icon)} {@html ico(p.title)}</h2>
      <!-- The question, then the rule on its own line. -->
      {#each p.body.split('\n') as line, i}<p class:rule={i > 0}>{@html md(line)}</p>{/each}
    </div>
    <b class="left" class:hurry={left < 3500 && !p.reveal}>{p.reveal ? '' : Math.ceil(left / 1000)}</b>
    <div class="time"><i style="transform:scaleX({p.reveal ? 0 : left / p.ms})"></i></div>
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
    <div class="house">
      <span>{tx('The house plays', 'La maison joue')}</span>
      {#key p.stage.host}<b in:scale={{ start: 1.5, duration: 260, easing: cubicOut }}>{#if p.stage.host === null}?{:else}{@html ico(p.options[p.stage.host].icon ?? '')}{/if}</b>{/key}
    </div>
  {/if}

  <div class="options" style="--cols:{cols}">
    {#each p.options as o, k}
      {@const votes = on(k)}
      <section class="glass" class:right={p.reveal?.includes(k)} class:no={p.reveal && !p.reveal.includes(k)} class:crushed={crushed === k} class:none={people && !votes.length}>
        <div class="what">
          {#if o.pid}
            {@const q = byId(o.pid)}
            {#if portraits[q.avatar] && o.draw === undefined}<img src={portraits[q.avatar]} alt="" />{/if}
          {:else if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
          <strong style="font-size:{people ? Math.min(1, (o.draw === undefined ? 9.5 : 7) / o.label.length) : 1}em">{o.label}</strong>
          {#if p.reveal?.includes(k)}<span class="ok">{@html ico('✓')}</span>{/if}
          <b class="n">{votes.length}</b>
        </div>
        {#if o.draw !== undefined}<svg class="art" viewBox="0 0 200 200" aria-hidden="true">{#each o.draw.split(';') as line}<polyline points={line} />{/each}</svg>{/if}
        {#if !few}<div class="share"><i style="transform:scaleX({votes.length / playing})"></i></div>{/if}
        <div class="names">
          {#each votes as id (id)}
            <div animate:flip={{ duration: 200 }} in:receive={{ key: id }} out:send={{ key: id }}>{@render name(id, few)}</div>
          {/each}
        </div>
      </section>
    {/each}
  </div>

  <footer>
    {#if out.length}
      <span class="note">{tx('Out', 'Éliminés')}</span>
      {#each out as id (id)}{@render name(id)}{/each}
    {/if}
    {#if idle.length}
      <span class="note">{idle.length === playing ? tx('Answer on your phones', 'Répondez sur vos téléphones') : tx('Waiting for', 'On attend')}</span>
      {#if few || idle.length < playing}
        {#each idle as id (id)}
          <div animate:flip={{ duration: 200 }} in:receive={{ key: id }} out:send={{ key: id }}>{@render name(id)}</div>
        {/each}
      {/if}
    {:else if !p.reveal && !out.length}
      <span class="note">{tx('Everyone has answered', 'Tout le monde a répondu')}</span>
    {/if}
  </footer>
</div>

<style>
  .poll {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    grid-template-columns: min(calc(var(--u) * 84), 94vw);
    justify-content: center;
    align-content: center;
    gap: var(--s4);
    background: color-mix(in oklab, var(--ink) 72%, transparent);
    pointer-events: none;
  }
  header {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: end;
    gap: var(--s3) var(--s5);
  }
  h2 {
    margin: 0 0 var(--s1);
    font: 600 var(--fs-m) / 1.3 var(--ui);
    color: var(--candy);
  }
  p {
    margin: 0;
    font: 600 calc(var(--u) * 2.5) / 1.2 var(--ui);
    text-wrap: balance;
  }
  /* The question is bold already: next to it, the rules of the game step back. */
  p:has(:global(strong)) {
    font-weight: 500;
    color: color-mix(in oklab, var(--bone) 80%, var(--bone-dim));
  }
  p :global(strong) {
    font-weight: 700;
  }
  .rule {
    margin-top: var(--s1);
    font-size: calc(var(--u) * 1.6);
  }
  .left {
    min-width: 2ch;
    font: 700 calc(var(--u) * 5) / 0.9 var(--label);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .hurry {
    color: var(--blood);
  }
  .time,
  .share {
    height: calc(var(--u) * 0.35);
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }
  .time {
    grid-column: 1 / -1;
  }
  .time i,
  .share i {
    display: block;
    height: 100%;
    background: var(--candy);
    transform-origin: left;
  }
  .share i {
    background: var(--bone);
    transition: transform 0.3s var(--out);
  }

  .options {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--s2);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    min-height: calc(var(--u) * 12);
    padding: var(--s3) var(--s4);
    transition: transform 0.35s var(--out), opacity 0.25s;
    transform-origin: bottom;
  }
  .what {
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-height: calc(var(--u) * 3.4);
    font: 700 calc(var(--u) * 2) / 1.15 var(--ui);
  }
  .what strong {
    font-weight: 700;
    text-wrap: balance;
  }
  .oi {
    font-size: calc(var(--u) * 2.8);
    display: grid;
  }
  .n {
    margin-left: auto;
    font: 700 calc(var(--u) * 2.6) / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .names {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--s1) var(--s3);
    font: 600 calc(var(--u) * 1.6) / 1.3 var(--ui);
  }
  .names > div,
  footer > div {
    display: flex;
  }
  em {
    margin-left: 0.4em;
    font-style: normal;
    font-variant-numeric: tabular-nums;
    color: var(--candy);
  }
  .out {
    opacity: 0.5;
  }
  .no > * {
    opacity: 0.4;
  }
  .right {
    --c: var(--slime);
    --fill: 20%;
    border-color: var(--slime);
    box-shadow: inset 0 0 0 1px var(--slime);
  }
  .right .share i {
    background: var(--slime);
  }
  .ok {
    display: grid;
    color: var(--slime);
    font-size: calc(var(--u) * 2.4);
  }
  section.crushed {
    transform: scaleY(0.2);
  }

  /* Two to four players: they stand there in person. */
  .stand {
    display: grid;
    justify-items: center;
    gap: 0;
  }
  .stand::before {
    order: 1;
    grid-area: 2 / 1;
    width: 100%;
    height: 0.18em;
  }
  .stand img {
    width: calc(var(--u) * 7);
    margin-bottom: 0.2em;
  }
  .few .names {
    margin-top: auto;
    justify-content: center;
  }
  .few section {
    min-height: calc(var(--u) * 15);
  }

  /* One option per player: the character leans over the top edge of its card. */
  .people .options {
    row-gap: calc(var(--u) * 1.5);
  }
  .people section {
    min-height: calc(var(--u) * 7.4);
    gap: var(--s1);
    padding: var(--s1) var(--s2) var(--s2);
  }
  .people.few section {
    min-height: calc(var(--u) * 17);
  }
  .people .what {
    min-height: calc(var(--u) * 3);
    gap: var(--s1);
    font-size: var(--fs-m);
  }
  .what img {
    width: calc(var(--u) * 4.4);
    margin: calc(var(--u) * -1.5) 0 0 calc(var(--u) * -0.4);
  }
  .people.few .what img {
    width: calc(var(--u) * 8);
    margin-top: calc(var(--u) * -2.6);
  }
  .people.few .options {
    margin-top: calc(var(--u) * 1.5);
  }
  .people strong {
    white-space: nowrap;
  }
  .people .n {
    font-size: var(--fs-l);
  }
  .people .names {
    font-size: var(--fs-s);
    column-gap: var(--s2);
  }
  /* Their drawings: as big as the rows allow. */
  .art {
    align-self: center;
    height: calc(var(--u) * 9);
    aspect-ratio: 1;
    border-radius: var(--r-s);
    background: #fff6ea;
  }
  .art polyline {
    fill: none;
    stroke: #1a1024;
    stroke-width: 5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The count says it all when half the room votes for one person: the cards keep their height. */
  .arty:not(.few) .names {
    max-height: 4.1em;
    overflow: hidden;
  }
  .arty .what {
    padding-inline: var(--s1);
  }
  .arty.few .art {
    height: calc(var(--u) * 18);
  }
  .none .n {
    opacity: 0.35;
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s1) var(--s3);
    min-height: calc(var(--u) * 4);
    align-content: start;
    font: 600 var(--fs-m) / 1.25 var(--ui);
  }
  .note {
    font-weight: 500;
    color: var(--bone-dim);
  }

  .cards {
    display: flex;
    gap: var(--s2);
    perspective: calc(var(--u) * 70);
  }
  .pc {
    position: relative;
    width: calc(var(--u) * 7);
    aspect-ratio: 5 / 7;
    transform-style: preserve-3d;
    transform: rotateY(180deg);
    transition: transform 0.6s var(--out);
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
    border-radius: var(--r-s);
    backface-visibility: hidden;
    font: 700 calc(var(--u) * 2.6) / 1.1 var(--label);
    background: #fff6ea;
    color: #1a1024;
  }
  .pc.red .fr {
    color: #d3123f;
  }
  .pc .bk {
    transform: rotateY(180deg);
    background: var(--blood);
    color: #fff;
  }
  .house {
    display: flex;
    align-items: center;
    gap: var(--s3);
    font: 600 var(--fs-l) var(--ui);
  }
  .house b {
    font-size: calc(var(--u) * 5);
    line-height: 1;
    display: grid;
    min-width: 1em;
  }
</style>
