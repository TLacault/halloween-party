<script lang="ts">
  // Games everybody plays on this screen at once (together.ts): the rules and the clock, the game, then who is where.
  import { fade, scale } from 'svelte/transition'
  import { flip } from 'svelte/animate'
  import { backOut, cubicOut } from 'svelte/easing'
  import { ico } from '../lib/icons'
  import { md } from './md'
  import { byId, type Panel } from '../lib/state.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { tx } from '../lib/settings.svelte'
  import { BACK, FLY, WIDE } from '../lib/together'
  import { CUPS, MATCH, POSE_NAMES, THINGS, drift, type Pose } from '../phone/games/logic'

  let { panel: p, now }: { panel: Extract<Panel, { kind: 'crowd' }>; now: number } = $props()
  const t = $derived(now - p.start)
  const s = $derived(p.stage)
  const left = $derived(Math.max(0, p.ms - t))
  const cue = $derived(s.type === 'pose' ? (s.cues.filter((c) => t >= c.at).at(-1) ?? null) : null)
  const lit = (id: string) => (s.type === 'torch' ? s.found.includes(id) : s.type === 'match' ? s.good.includes(id) : s.type === 'draw' && s.done.includes(id))

  // ─── pong: a table seen from its end, in a 160 × 78 picture ───
  const far = (d: number) => 1 / (1 + 0.9 * d)
  const X = (u: number, d: number) => 80 + u * 72 * far(d)
  const Y = (d: number) => 76 - 104 * (1 - far(d))
  const edge = `${X(-1.05, 0)},${Y(0)} ${X(1.05, 0)},${Y(0)} ${X(1.05, 1.12)},${Y(1.12)} ${X(-1.05, 1.12)},${Y(1.12)}`
  /** Phone turns on the picture, for each way to hold it. */
  const TURN: Record<Pose, string> = { up: '', down: 'rotateZ(180deg)', left: 'rotateZ(-90deg)', right: 'rotateZ(90deg)', flat: 'scale(1.5) rotateX(62deg)', over: 'scale(1.5) rotateX(62deg) rotateY(180deg)' }
</script>

{#snippet face(id: string)}{@const q = byId(id)}<span class="face">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>{/snippet}

<div class="crowd" class:trap={cue?.trap && t < cue.at + cue.ms} class:go={cue && !cue.trap && t < cue.at + cue.ms} in:scale={{ start: 0.98, duration: 220, easing: cubicOut }}>
  <header>
    <div>
      <h1><span>{@html ico(p.icon)}</span> {p.title}</h1>
      <p>{@html md(p.body)}</p>
    </div>
    {#if s.type === 'torch' && t >= 0}
      <div class="find"><span>{tx('Find', 'Trouve')}</span>{#key s.target}<b in:scale={{ start: 1.6, duration: 260, easing: backOut }}>{@html ico(s.things[s.target].icon)}</b>{/key}</div>
    {/if}
    <b class="clock" class:hurry={t > 0 && left < 5000}>{s.type === 'match' ? `${s.round + 1}/${MATCH.rounds}` : t < 0 ? '' : Math.ceil(left / 1000)}</b>
  </header>

  <main>
    {#if s.type === 'torch'}
      <div class="dark" style="aspect-ratio:{WIDE}">
        {#each s.things as g, i}<span class="thing" class:hit={s.show && i === s.target} style="left:{g.x * 100}%; top:{g.y * 100}%">{@html ico(g.icon)}</span>{/each}
        <div class="night" class:dawn={s.show}>{#each Object.entries(s.lights) as [id, l] (id)}<i style="transform:translate({l.x * 100}cqw, {l.y * 100}cqh)"></i>{/each}</div>
        {#each Object.entries(s.lights) as [id, l] (id)}
          <div class="lamp" class:has={s.found.includes(id)} style="--c:{byId(id).color}; transform:translate({l.x * 100}cqw, {l.y * 100}cqh)"><b>{byId(id).name}</b></div>
        {/each}
      </div>
    {:else if s.type === 'match'}
      <div class="twin">
        {#key s.round}
          <div class="round" in:scale={{ start: 0.7, duration: 320, easing: backOut }}>
            {#each s.cards[s.round] as k, i}<span style="rotate:{((k * 53 + i * 29) % 70) - 35}deg; scale:{0.85 + ((k * 7) % 4) * 0.08}">{#if t >= 0}{@html ico(THINGS[k])}{/if}</span>{/each}
          </div>
        {/key}
        <ol>
          {#each s.good.slice(0, 5) as id, i (id)}<li in:scale={{ start: 0.8, duration: 200 }}>{@render face(id)}<span>{byId(id).name}</span><b>+{[3, 2][i] ?? 1}</b></li>{/each}
          {#if s.good.length > 5}<li class="more">{tx(`and ${s.good.length - 5} more`, `et ${s.good.length - 5} de plus`)}</li>{/if}
        </ol>
      </div>
    {:else if s.type === 'pose'}
      <div class="pose">
        {#if cue}
          <div class="scene"><div class="phone" style="transform:rotateX(0) {TURN[cue.show]}"><i class="front"><u></u><em>{@html ico('⬆️')}</em></i><i class="rear"><u></u></i></div></div>
          <h2>{cue.trap ? tx('Don\'t move!', 'Ne bouge plus !') : tx(...POSE_NAMES[cue.show])}</h2>
          <div class="fuse"><i style="transform:scaleX({Math.max(0, 1 - (t - cue.at) / cue.ms)})"></i></div>
        {/if}
      </div>
    {:else if s.type === 'pong'}
      <svg viewBox="0 0 160 78">
        <polygon class="table" points={edge} />
        <line class="mid" x1={X(0, 0)} y1={Y(0)} x2={X(0, 1.12)} y2={Y(1.12)} />
        {#each CUPS.map((c, k) => ({ ...c, k })).reverse() as c (c.k)}
          {@const f = far(c.d)}
          {@const gone = now - s.gone[c.k] < BACK}
          <g class="cup" class:gold={c.k === s.gold} class:gone transform="translate({X(c.u + drift(Math.max(0, t)), c.d)} {Y(c.d)}) scale({f})">
            <g><path d="M -7.6 -15 L -5.6 1.6 Q 0 3.6 5.6 1.6 L 7.6 -15 Z" /><ellipse cy="-15" rx="7.6" ry="2.7" /><ellipse class="in" cy="-14.7" rx="6.4" ry="2" /></g>
          </g>
        {/each}
        {#each p.ids as id (id)}
          {@const q = byId(id)}
          <g transform="translate({X(s.lanes[id], 0)} 70)"><circle r="4" fill={q.color} />{#if portraits[q.avatar]}<image href={portraits[q.avatar]} x="-4" y="-5" width="8" height="8" />{/if}</g>
        {/each}
        {#each s.balls as b (b.id)}
          {@const k = Math.min(1, (now - b.at) / FLY)}
          {@const after = Math.max(0, now - b.at - FLY)}
          {@const x0 = s.lanes[b.pid]}
          {#if after < 420}
            <g opacity={1 - after / 420}>
              {#if b.hit}<text class="plus" x={X(b.u, b.d)} y={Y(b.d) - 12 - after / 60}>{byId(b.pid).name}</text>
              {:else}<circle cx={X(x0 + (b.u - x0) * k, b.d * k)} cy={Y(b.d * k) - 9 * far(b.d * k) * k - Math.sin(k * Math.PI) * 24 - Math.abs(Math.sin(after / 70)) * 3} r={2.7 * far(b.d * k)} fill="#fff" stroke={byId(b.pid).color} stroke-width="0.8" />{/if}
            </g>
          {/if}
        {/each}
      </svg>
    {:else if s.type === 'photo'}
      {#if t >= 0 && (!s.done || !s.shots.length)}
        <div class="hue" style="--hue:hsl({s.hue} 90% 52%)"><i></i><strong>{s.done ? tx('No photo at all…', 'Aucune photo…') : s.name}</strong></div>
      {/if}
      <ul class="shots" class:done={s.done} style="--n:{Math.max(4, Math.ceil(s.shots.length / (s.shots.length > 6 ? 2 : 1)))}">
        {#each s.shots as h, i (h.pid)}
          <li animate:flip={{ duration: 400, easing: cubicOut }} in:scale={{ start: 0.6, duration: 260, easing: backOut }} class:first={s.done && !i} style="--c:{byId(h.pid).color}"><img src={h.src} alt="" /><span>{byId(h.pid).name}</span>{#if s.done}<b>{h.score}</b>{/if}</li>
        {/each}
      </ul>
    {:else}
      {#if t >= 0}<div class="hue"><span class="big">{@html ico('🎨')}</span><strong>{tx('Draw your word on your phone', 'Dessine ton mot sur ton téléphone')}</strong></div>{/if}
    {/if}
    {#if t < 0}<b class="ready" out:fade={{ duration: 120 }}>{Math.ceil(-t / 1000)}</b>{/if}
  </main>

  <footer>
    {#each p.ids as id (id)}
      <span class="chip" class:on={lit(id)} class:out={p.out.includes(id)} style="--c:{byId(id).color}">
        {@render face(id)}<span class="nm">{byId(id).name}</span>
        {#if s.type === 'pose'}<span class="hearts">{#each { length: 3 } as _, i}<i class:no={i >= s.lives[id]}>{@html ico('♥')}</i>{/each}</span>
        {:else if s.type === 'draw'}{#if s.done.includes(id)}<b>{@html ico('✓')}</b>{/if}
        {:else if s.type !== 'photo'}<b>{p.points[id]}</b>{/if}
      </span>
    {/each}
  </footer>
</div>

<style>
  .crowd {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: var(--s3);
    padding: calc(var(--u) * 2) calc(var(--u) * 3.5);
    background: color-mix(in oklab, var(--ink) 94%, transparent);
    font: 600 var(--fs-m) / 1.3 var(--ui);
    pointer-events: none;
    transition: background 0.12s;
  }
  .trap {
    background: color-mix(in oklab, var(--blood) 72%, #000);
  }
  .go {
    background: color-mix(in oklab, var(--slime) 34%, var(--ink));
  }
  header {
    display: flex;
    align-items: center;
    gap: calc(var(--u) * 3);
  }
  header > div:first-child {
    flex: 1;
    min-width: 0;
  }
  h1 {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.4em;
    font: 800 var(--fs-xl) / 1.1 var(--ui);
  }
  h1 span {
    display: grid;
  }
  p {
    margin: 0.25em 0 0;
    max-width: 60ch;
    font-size: calc(var(--u) * 1.55);
    text-wrap: pretty;
  }
  .clock {
    min-width: 2ch;
    text-align: right;
    font: 700 calc(var(--u) * 5) / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .hurry {
    color: var(--blood);
  }
  .find {
    display: flex;
    align-items: center;
    gap: var(--s3);
    font-size: var(--fs-l);
    color: var(--candy);
  }
  .find b {
    display: grid;
    padding: 0.12em;
    border-radius: var(--r-m);
    background: var(--bone);
    color: var(--ink);
    font-size: calc(var(--u) * 5);
    line-height: 1;
  }
  main {
    position: relative;
    min-height: 0;
    display: grid;
    place-items: center;
  }
  .ready {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font: 800 calc(var(--u) * 15) / 1 var(--label);
    color: var(--candy);
    text-shadow: 0 0 calc(var(--u) * 2) var(--ink);
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--s1) var(--s2);
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.1em 0.7em 0.1em 0.2em;
    border-radius: var(--r-s);
    border-bottom: 3px solid var(--c);
    background: rgba(255, 255, 255, 0.09);
    transition: background 0.2s;
  }
  .chip.on {
    background: color-mix(in oklab, var(--slime) 45%, var(--ink));
  }
  .chip.out {
    opacity: 0.4;
  }
  .chip .face,
  li .face {
    width: 2em;
  }
  .chip b {
    font-variant-numeric: tabular-nums;
    color: var(--candy);
  }
  .hearts {
    display: flex;
    color: var(--blood);
  }
  .trap .chip {
    background: rgba(0, 0, 0, 0.45);
  }
  .hearts i {
    display: grid;
  }
  .hearts :global(svg) {
    fill: currentColor;
  }
  .hearts .no {
    opacity: 0.2;
  }

  /* ─── torch ─── */
  .dark {
    position: relative;
    height: 100%;
    max-width: 100%;
    container-type: size;
    isolation: isolate;
    overflow: hidden;
    border-radius: var(--r-m);
    background: color-mix(in oklab, var(--hex) 45%, #fff);
  }
  .thing {
    position: absolute;
    display: grid;
    translate: -50% -50%;
    font-size: 15cqh;
    line-height: 1;
    color: #1a1024;
    transition: scale 0.3s var(--out);
  }
  .thing.hit {
    scale: 1.5;
    z-index: 2;
    padding: 0.1em;
    border-radius: var(--r-m);
    background: var(--candy);
  }
  /* Black everywhere but in the lights: multiplied with what is under it. */
  .night {
    position: absolute;
    inset: 0;
    background: #000;
    mix-blend-mode: multiply;
    transition: opacity 0.3s;
  }
  .night.dawn {
    opacity: 0.45;
  }
  .night i,
  .lamp {
    position: absolute;
    left: -19cqh;
    top: -19cqh;
    width: 38cqh;
    height: 38cqh;
    border-radius: 50%;
    transition: transform 0.07s linear;
  }
  .night i {
    background: radial-gradient(circle, #fff 0 38%, #777 58%, transparent 70%);
    mix-blend-mode: lighten;
  }
  .lamp {
    display: grid;
    align-items: end;
    justify-items: center;
    z-index: 1;
  }
  .lamp::before {
    content: '';
    position: absolute;
    inset: 24%;
    border: 3px solid var(--c);
    border-radius: 50%;
  }
  .lamp.has::before {
    border-width: 8px;
  }
  .lamp b {
    margin-bottom: 8%;
    padding: 0 0.4em;
    border-radius: 4px;
    background: color-mix(in oklab, var(--c) 45%, var(--ink));
    color: #fff;
    font-size: var(--fs-s);
    white-space: nowrap;
  }

  /* ─── match ─── */
  .twin {
    height: 100%;
    display: grid;
    grid-template-columns: auto calc(var(--u) * 24);
    align-items: center;
    gap: calc(var(--u) * 5);
    padding-left: calc(var(--u) * 29);
  }
  .round {
    height: min(100%, calc(var(--u) * 36));
    aspect-ratio: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    place-items: center;
    padding: 9% 13%;
    border-radius: 50%;
    background: #fff6ea;
    color: #1a1024;
    font-size: calc(var(--u) * 9.4);
    line-height: 1;
  }
  .round span {
    display: grid;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--s2);
    font-size: var(--fs-l);
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.5em;
  }
  ol b {
    margin-left: auto;
    color: var(--candy);
  }
  .more {
    color: var(--bone-dim);
    font-size: var(--fs-m);
  }

  /* ─── pose ─── */
  .pose {
    display: grid;
    justify-items: center;
    gap: var(--s3);
  }
  .scene {
    height: 38vh;
    display: grid;
    place-items: center;
    perspective: 110vh;
  }
  .phone {
    position: relative;
    height: 35vh;
    aspect-ratio: 1 / 2;
    transform-style: preserve-3d;
    transition: transform 0.35s var(--out);
  }
  .phone > i {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border: 1.2vh solid #15101f;
    border-radius: 3vh;
    backface-visibility: hidden;
  }
  .front {
    background: linear-gradient(var(--candy), var(--ecto));
    color: #15101f;
    font-size: 12vh;
  }
  .front em {
    display: grid;
  }
  .front u {
    position: absolute;
    top: 1vh;
    width: 34%;
    height: 1.4vh;
    border-radius: 1vh;
    background: #15101f;
  }
  .rear {
    transform: rotateY(180deg);
    background: #3b3350;
  }
  .rear u {
    position: absolute;
    top: 2vh;
    right: 2vh;
    width: 6vh;
    height: 6vh;
    border-radius: 1.6vh;
    background: radial-gradient(circle, #000 0 40%, #8b83a3 42% 52%, #15101f 54%);
  }
  .pose h2 {
    margin: 0;
    font: 800 calc(var(--u) * 4) / 1.1 var(--ui);
  }
  .fuse {
    width: calc(var(--u) * 40);
    height: calc(var(--u) * 0.8);
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.2);
    overflow: hidden;
  }
  .fuse i {
    display: block;
    height: 100%;
    background: var(--bone);
    transform-origin: left;
  }

  /* ─── pong ─── */
  svg {
    width: 100%;
    height: 100%;
  }
  .table {
    fill: color-mix(in oklab, var(--hex) 55%, var(--ink));
    stroke: var(--bone);
    stroke-width: 0.7;
    stroke-linejoin: round;
  }
  .mid {
    stroke: var(--bone);
    stroke-width: 0.35;
    opacity: 0.5;
  }
  .cup path {
    fill: var(--blood);
  }
  .cup ellipse {
    fill: #fff;
  }
  .cup .in {
    fill: #e9a63a;
  }
  .cup.gold path {
    fill: #ffc62e;
    stroke: #fff;
    stroke-width: 0.6;
  }
  .cup > g {
    transition: transform 0.22s var(--out), opacity 0.22s;
  }
  .cup.gone > g {
    transform: translateY(-9px) scale(0.5);
    opacity: 0;
  }
  .plus {
    font: 800 5px var(--ui);
    fill: #fff;
    text-anchor: middle;
    paint-order: stroke;
    stroke: var(--ink);
    stroke-width: 1.2;
  }

  /* ─── photo, draw ─── */
  .hue {
    display: grid;
    justify-items: center;
    gap: var(--s3);
    font: 800 calc(var(--u) * 4) / 1.1 var(--ui);
  }
  .hue i {
    width: min(26vh, calc(var(--u) * 16));
    aspect-ratio: 1;
    border-radius: var(--r-l);
    background: var(--hue);
  }
  .big {
    display: grid;
    font-size: calc(var(--u) * 11);
  }
  /* The colour to find, and the photos beside it as they come in. */
  main:has(.hue + .shots li) {
    grid-template-columns: auto auto;
    justify-content: center;
    gap: calc(var(--u) * 5);
  }
  .shots {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--s2) var(--s3);
  }
  .hue + .shots {
    max-width: calc(var(--u) * 57);
    font-size: var(--fs-s);
  }
  .shots li {
    position: relative;
    display: grid;
    gap: 0.1em;
    justify-items: center;
    width: min(calc(var(--u) * 8), 14vh);
  }
  .shots.done li {
    width: min(calc(var(--u) * 82 / var(--n)), 26vh);
  }
  .shots img {
    width: 100%;
    aspect-ratio: 1;
    border-radius: var(--r-m);
    border: 4px solid var(--c);
  }
  .shots span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .shots b {
    position: absolute;
    top: 0.2em;
    right: 0.2em;
    padding: 0 0.35em;
    border-radius: 4px;
    background: var(--ink);
    color: var(--candy);
    font-size: var(--fs-l);
  }
  .shots .first img {
    border-color: var(--candy);
    border-width: 8px;
  }
</style>
