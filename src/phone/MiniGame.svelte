<script lang="ts">
  import { ico } from '../lib/icons'
  // A minigame running on this phone only. Three seconds to get ready, then play; the raw result goes
  // back to the game (taps, ms, a streak…), which ranks everyone. Progress is sent as it happens so the
  // big screen can show the race.
  import { onMount } from 'svelte'
  import type { Ask } from '../lib/protocol'
  import { tx } from '../lib/settings.svelte'
  import { md } from '../ui/md'
  import { buzz } from './link.svelte'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import CircleAlert from '@lucide/svelte/icons/circle-alert'
  import Tv from '@lucide/svelte/icons/tv'
  import { DISCO } from '../lib/theme'

  type G = Extract<Ask, { kind: 'game' }>
  let { q, done, live }: { q: G; done: (v: number, label: string) => void; live: (v: number, label?: string) => void } = $props()

  const COUNTDOWN = 3000
  const t0 = performance.now()
  let now = $state(t0)
  let over = $state<string | null>(null)
  const t = $derived(now - t0 - COUNTDOWN) // ms since the start, negative during the countdown
  const playing = $derived(t >= 0 && !over)

  function finish(v: number, label = String(v)) {
    if (over) return
    over = label
    buzz([30, 40, 30])
    done(v, label)
  }

  let lastLive = 0
  const progress = (v: number, label?: string) => {
    if (performance.now() - lastLive < 120) return
    lastLive = performance.now()
    live(v, label)
  }

  // ─── mash / alt ───
  let count = $state(0)
  let want = $state<'L' | 'R'>('L')
  let stunned = $state(false)
  function tap() {
    if (!playing) return
    if (q.game === 'freeze' && !green) {
      if (t - redAt < 250) return // the time to see it
      count -= 3
      buzz(120)
    } else count++, buzz(8)
    progress(count)
  }
  function side(s: 'L' | 'R') {
    if (!playing || stunned) return
    if (s !== want) {
      stunned = true
      buzz(120)
      setTimeout(() => (stunned = false), 450)
      return
    }
    count++
    want = want === 'L' ? 'R' : 'L'
    buzz(6)
    progress(count)
  }

  // ─── freeze: green and red stretches, the same on every phone ───
  const lights: number[] = [] // green from the first one to the second, red to the third…
  if (q.game === 'freeze') for (let at = 0, k = 0; at < q.duration; k++) lights.push(at), (at += (k % 2 ? 900 : 1500) + ((q.seed * 9973 * (k + 1)) % 1) * (k % 2 ? 900 : 1500))
  const light = $derived(lights.filter((at) => at <= t).length - 1)
  const green = $derived(light % 2 === 0)
  const redAt = $derived(lights[light])

  // ─── beat: each beat is worth 0 to 100, on the first tap closest to it ───
  const PERIOD = 720 + q.seed * 200
  const beats = Math.floor(q.duration / PERIOD) - 1
  let tapped = 0 // last beat tapped
  let sum = 0
  let hit = $state<{ n: number; at: number } | null>(null)
  const phase = $derived((Math.max(0, t) % PERIOD) / PERIOD)
  function onBeat() {
    if (!playing) return
    const k = Math.round(t / PERIOD)
    if (k < 1 || k > beats || k === tapped) return
    tapped = k
    const n = Math.max(0, Math.round(100 - Math.abs(t - k * PERIOD) / 2.5))
    sum += n
    hit = { n, at: t }
    buzz(n > 60 ? 12 : 60)
    progress(Math.round(sum / beats), `${Math.round(sum / beats)}/100`)
  }

  // ─── axe ───
  const speed = 2.6 + q.seed * 1.6 // the prompt never changes under a mounted game (keyed by id)
  const angle = $derived(Math.sin((Math.max(0, t) / 1000) * speed) * 1.1)
  let stoppedAt = $state<number | null>(null)
  function chop() {
    if (!playing) return
    stoppedAt = angle
    const s = Math.max(0, Math.round(100 - Math.abs(angle) * 100))
    finish(s, `${s}/100`)
  }

  // ─── blind ───
  let hid = false
  $effect(() => {
    if (q.game === 'blind' && !hid && t >= 3000) (hid = true), live(0, '🙈 ?.??')
  })
  function stopClock() {
    if (!playing) return
    const ms = Math.round(t)
    finish(ms, `${ms < 10000 ? '−' : '+'}${(Math.abs(ms - 10000) / 1000).toFixed(2)} s`)
  }

  // ─── snowball ───
  const goAt = 1500 + Math.random() * 3500
  let early = $state(false)
  function draw() {
    if (!playing) return
    if (t < goAt) return (early = true), finish(9999, tx('Too early!', 'Trop tôt !'))
    const ms = Math.round(t - goAt)
    finish(ms, `${ms} ms`)
  }

  // ─── bells: watch, then repeat ───
  const PADS = ['var(--blood)', 'var(--slime)', 'var(--candy)', 'var(--ecto)']
  let seq = $state<number[]>([])
  let lit = $state<number | null>(null)
  let input = $state(0)
  let showing = $state(false)
  let reached = 0
  const rnd = () => Math.floor(Math.random() * 4)
  const BELLS_MAX = 8
  async function nextRound() {
    seq = seq.length ? [...seq, rnd()] : [rnd(), rnd()] // start at two: one bell is no game
    input = 0
    showing = true
    live(reached, `👀 ${seq.length}`)
    await sleep(600)
    for (const k of seq) {
      if (over) return
      lit = k
      buzz(20)
      await sleep(Math.max(240, 440 - seq.length * 25))
      lit = null
      await sleep(120)
    }
    showing = false
  }
  function pad(k: number) {
    if (!playing || showing) return
    lit = k
    setTimeout(() => lit === k && (lit = null), 160)
    if (seq[input] !== k) return finish(reached, String(reached))
    buzz(8)
    if (++input < seq.length) progress(reached + input / seq.length, `${input}/${seq.length}`)
    if (input === seq.length) {
      reached = seq.length
      live(reached, `✓ ${reached}`)
      if (reached >= BELLS_MAX) return finish(reached)
      nextRound()
    }
  }

  // ─── guess: higher or lower ───
  const LABEL = (r: number) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[r] ?? String(r)
  let card = $state(2 + Math.floor(Math.random() * 11))
  let reveal = $state<{ next: number; right: boolean } | null>(null)
  let streak = $state(0)
  async function guess(up: boolean) {
    if (!playing || reveal) return
    let next = card
    while (next === card) next = 1 + Math.floor(Math.random() * 13)
    const right = up ? next > card : next < card
    live(streak, `${LABEL(card)} ${up ? '▲' : '▼'}`)
    reveal = { next, right }
    buzz(right ? 15 : 120)
    await sleep(900)
    if (!right) return finish(streak)
    streak++
    live(streak, `✓ ${streak}`)
    card = next
    reveal = null
    if (streak >= 10) finish(streak)
  }

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

  /** On a laptop: Space does the tap, the arrows pick a side (bells: 1 to 4). */
  function key(e: KeyboardEvent) {
    if (e.repeat) return
    const left = e.key === 'ArrowLeft' || e.key === 'ArrowUp'
    if (e.key === ' ' || e.key === 'Enter') ({ mash: tap, freeze: tap, beat: onBeat, axe: chop, blind: stopClock, snowball: draw } as Partial<Record<G['game'], () => void>>)[q.game]?.()
    else if (q.game === 'bells' && '1234'.includes(e.key)) pad(+e.key - 1)
    else if (!e.key.startsWith('Arrow')) return
    else if (q.game === 'alt') side(left ? 'L' : 'R')
    else if (q.game === 'guess') guess(left)
    e.preventDefault()
  }

  onMount(() => {
    let raf = 0
    let started = false
    const loop = () => {
      now = performance.now()
      if (t >= 0 && !started) {
        started = true
        buzz(60)
        if (q.game === 'bells') nextRound()
      }
      if (t >= q.duration && !over) {
        // Time's up: what you have is what you score.
        if (q.game === 'mash' || q.game === 'alt' || q.game === 'freeze') finish(count)
        else if (q.game === 'beat') finish(Math.round(sum / beats), `${Math.round(sum / beats)}/100`)
        else if (q.game === 'blind') finish(20000, '20.00 s')
        else if (q.game === 'axe') finish(0, '0/100')
        else if (q.game === 'snowball') finish(1500, '1500 ms')
        else if (q.game === 'bells') finish(reached)
        else finish(streak)
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  })
</script>

<svelte:window onkeydown={key} />

<div class="mg" class:dark={q.game === 'snowball' && playing && t < goAt}>
  <header>
    <span class="icon">{@html ico(q.icon)}</span>
    <h1>{@html ico(q.title)}</h1>
  </header>

  {#if t < 0}
    <p class="rules">{@html md(q.text)}</p>
    {#key Math.ceil(-t / 1000)}<div class="count">{Math.ceil(-t / 1000)}</div>{/key}
  {:else if over}
    <div class="over">
      <p class:bad={early}>{#if early}<CircleAlert size={64} strokeWidth={1.75} />{:else}<CircleCheck size={64} strokeWidth={1.75} />{/if}</p>
      <strong>{over}</strong>
      <span><Tv size={16} /> {tx('Look at the screen', 'Regarde l\'écran')}</span>
    </div>
  {:else if q.game === 'mash'}
    <p class="score">{count}</p>
    <button class="big glass lit" onpointerdown={tap}>{@html ico(q.icon)}</button>
    <div class="timer"><i style="transform:scaleX({1 - t / q.duration})"></i></div>
  {:else if q.game === 'freeze'}
    <p class="score">{count}</p>
    <button class="big light glass lit" class:red={!green} onpointerdown={tap}>{@html ico(green ? q.icon : '🧊')}<small>{green ? tx('Dance!', 'Danse !') : tx('Freeze!', 'Stop !')}</small></button>
    <div class="timer"><i style="transform:scaleX({1 - t / q.duration})"></i></div>
  {:else if q.game === 'beat'}
    <button class="beat glass" onpointerdown={onBeat} aria-label={tx('Tap on the beat', 'Tape en rythme')}>
      <span class="disc" style="transform:scale({1 + 0.12 * (1 - phase) * (t < q.duration / 2 ? 1 : 0)})">{@html ico(q.icon)}</span>
      {#if t < q.duration / 2}<i style="transform:scale({2.6 - 1.6 * phase}); opacity:{0.25 + phase * 0.75}"></i>{/if}
      {#if hit && t - hit.at < 500}<strong class:off={hit.n < 40}>{hit.n > 80 ? tx('Perfect!', 'Parfait !') : hit.n >= 40 ? tx('Good', 'Bien') : tx('Off', 'À côté')}</strong>
      {:else if t > q.duration / 2}<strong>{tx('Keep the beat', 'Garde le rythme')}</strong>{/if}
    </button>
    <div class="timer"><i style="transform:scaleX({1 - t / q.duration})"></i></div>
  {:else if q.game === 'alt'}
    <p class="score">{count}</p>
    <div class="sides" class:stunned>
      <button class="glass" class:want={want === 'L'} onpointerdown={() => side('L')} aria-label={tx('Left', 'Gauche')}><ChevronLeft size={72} strokeWidth={2.5} /></button>
      <button class="glass" class:want={want === 'R'} onpointerdown={() => side('R')} aria-label={tx('Right', 'Droite')}><ChevronRight size={72} strokeWidth={2.5} /></button>
    </div>
    <div class="timer"><i style="transform:scaleX({1 - t / q.duration})"></i></div>
  {:else if q.game === 'blind'}
    <button class="clock glass" onpointerdown={stopClock}>
      <span>{t < 3000 ? (10 - t / 1000).toFixed(2) : '?.??'}</span>
      <small>{t < 3000 ? tx('memorise the pace…', 'retiens le rythme…') : tx('tap at zero', 'tape à zéro')}</small>
    </button>
  {:else if q.game === 'axe'}
    <button class="axe glass" onpointerdown={chop} aria-label={tx('Stop', 'Stop')}>
      <svg viewBox="-200 -20 400 300">
        <path d="M -160 250 A 260 260 0 0 1 160 250" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="4" />
        <rect x="-16" y="200" width="32" height="70" fill="var(--slime)" opacity="0.5" rx="4" />
        <g transform="rotate({(-(stoppedAt ?? angle) * 180) / Math.PI * 0.6})">
          <line x1="0" y1="0" x2="0" y2="230" stroke="var(--bone-dim)" stroke-width="6" />
          <path d={DISCO ? 'M -30 205 H 30 V 240 H 12 L 0 268 L -12 240 H -30 Z' : 'M -48 222 Q 0 290 48 222 L 0 236 Z'} fill="var(--bone)" stroke="var(--blood)" stroke-width="3" />
        </g>
        <circle r="10" fill="var(--blood)" />
      </svg>
      <small>{tx('Tap anywhere to stop it in the green', 'Tape n\'importe où pour l\'arrêter dans le vert')}</small>
    </button>
  {:else if q.game === 'snowball'}
    <button class="draw glass" class:go={t >= goAt} onpointerdown={draw}>
      {#if t >= goAt}<span class="go-icon">{@html ico(q.icon)}</span><strong>{tx('NOW!', 'MAINTENANT !')}</strong>
      {:else}<strong>{tx('Wait for it…', 'Attends…')}</strong>{/if}
    </button>
  {:else if q.game === 'bells'}
    <p class="score" class:word={showing}>{showing ? tx('Watch…', 'Regarde…') : `${input} / ${seq.length}`}</p>
    <div class="pads">
      {#each PADS as c, k}
        <button class="pad glass" class:lit={lit === k} style="--p:{c}" disabled={showing} onpointerdown={() => pad(k)} aria-label={String(k + 1)}>{@html ico(q.icon)}</button>
      {/each}
    </div>
  {:else if q.game === 'guess'}
    <p class="score">{tx('Streak', 'Série')} {streak}</p>
    <div class="cards">
      <div class="card">{LABEL(card)}</div>
      <div class="card next" class:right={reveal?.right} class:wrong={reveal && !reveal.right}>{reveal ? LABEL(reveal.next) : '?'}</div>
    </div>
    <div class="hl">
      <button class="btn" onpointerdown={() => guess(true)} disabled={!!reveal}>▲ {tx('Higher', 'Plus haute')}</button>
      <button class="btn" onpointerdown={() => guess(false)} disabled={!!reveal}>▼ {tx('Lower', 'Plus basse')}</button>
    </div>
  {/if}
</div>

<style>
  .mg {
    position: fixed;
    inset: 0;
    z-index: 30; /* above the pocket view and any question sheet */
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(20px + env(safe-area-inset-bottom, 0px));
    background: radial-gradient(circle at 50% 0%, color-mix(in oklab, var(--hex) 34%, var(--ink)), transparent 60%), radial-gradient(circle at 50% 110%, color-mix(in oklab, var(--blood) 30%, var(--ink)), transparent 55%), var(--ink);
    text-align: center;
    overflow: hidden;
    transition: background 0.15s;
  }
  .mg > * {
    flex-shrink: 0;
  }
  .mg > .big,
  .mg > .beat,
  .mg > .sides,
  .mg > .clock,
  .mg > .axe,
  .mg > .draw,
  .mg > .pads {
    flex-shrink: 1;
    min-height: 0;
  }
  .mg.dark {
    background: #000;
  }
  header {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .icon {
    font-size: 28px;
  }
  h1 {
    margin: 0;
    font: 700 18px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .rules {
    margin: auto 0 0;
    font-size: 20px;
    line-height: 1.4;
    max-width: 26ch;
  }
  .count {
    margin: 0 0 auto;
    font: 800 120px / 1 var(--label);
    color: var(--candy);
    animation: pop 0.9s ease-out both;
  }
  @keyframes pop {
    from {
      transform: scale(1.6);
      opacity: 0;
    }
    30% {
      opacity: 1;
    }
  }
  .over {
    margin: auto 0;
    display: grid;
    gap: 10px;
  }
  .over p {
    margin: 0;
    color: var(--slime);
  }
  .over p.bad {
    color: var(--blood);
  }
  .over strong {
    font: 800 44px var(--label);
    color: var(--candy);
  }
  .over span {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--bone-dim);
  }
  .score {
    margin: 0;
    font: 800 56px / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .score.word {
    font-size: 34px;
    line-height: 56px;
  }
  .big {
    flex: 1;
    width: 100%;
    --c: var(--blood);
    display: grid;
    place-content: center;
    justify-items: center;
    font-size: 140px;
    transition: transform 60ms;
  }
  .big small {
    font: 800 34px var(--label);
  }
  .big.light {
    --c: var(--slime);
  }
  .big.light.red {
    --c: var(--blood);
  }
  .beat {
    flex: 1;
    width: 100%;
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
  }
  .beat > * {
    grid-area: 1 / 1;
  }
  .disc,
  .beat i {
    width: 136px;
    aspect-ratio: 1;
    border-radius: 50%;
    display: grid;
    place-items: center;
  }
  .disc {
    font-size: 62px;
    background: var(--candy);
    color: var(--ink);
  }
  .beat i {
    border: 7px solid var(--ecto);
  }
  .beat strong {
    align-self: end;
    margin-bottom: 8%;
    font: 800 28px var(--label);
    color: var(--slime);
  }
  .beat strong.off {
    color: var(--blood);
  }
  .big:active {
    transform: scale(0.95);
  }
  .timer {
    width: 100%;
    height: 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
    overflow: hidden;
  }
  .timer i {
    display: block;
    height: 100%;
    background: var(--candy);
    transform-origin: left;
  }
  .sides {
    flex: 1;
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .sides button {
    display: grid;
    place-items: center;
    font-size: 80px;
    transition: transform 0.06s;
  }
  .sides button.want {
    --c: var(--slime);
    --fill: 70%;
  }
  .sides button:active {
    transform: scale(0.96);
  }
  .sides.stunned button {
    --c: var(--blood);
    --fill: 70%;
  }
  .clock,
  .axe,
  .draw {
    flex: 1;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
  }
  .clock span {
    font: 800 76px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .clock small,
  .axe small {
    color: var(--bone-dim);
    font-size: 15px;
  }
  .axe svg {
    width: 100%;
    max-height: 60vh;
  }
  .draw {
    background: #000;
  }
  .draw strong {
    font: 800 30px var(--label);
    color: var(--bone-dim);
  }
  .draw.go {
    background: var(--slime);
  }
  .draw.go strong {
    color: var(--ink);
    font-size: clamp(26px, 8.5vw, 40px);
  }
  .go-icon {
    font-size: 140px;
  }
  .pads {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .pad {
    display: grid;
    place-items: center;
    min-height: 0;
    --c: var(--p);
    --fill: 34%;
    font-size: 56px;
    transition: transform 0.08s;
  }
  .pad.lit {
    --fill: 100%;
    transform: scale(1.03);
  }
  .pad:disabled {
    cursor: default;
  }
  .cards {
    margin: auto 0;
    display: flex;
    gap: 18px;
  }
  .card {
    width: 120px;
    height: 170px;
    border-radius: 16px;
    display: grid;
    place-items: center;
    font: 800 64px var(--label);
    background: var(--bone);
    color: var(--ink);
  }
  .card.next {
    background: rgba(255, 255, 255, 0.14);
    color: var(--bone);
  }
  .card.right {
    background: var(--slime);
    color: var(--ink);
  }
  .card.wrong {
    background: var(--blood);
  }
  .hl {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .hl button {
    padding: 28px 10px;
    font-size: 18px;
  }
</style>
