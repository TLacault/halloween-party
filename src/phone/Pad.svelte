<script lang="ts">
  // The phone as a gamepad: a thumbstick that starts wherever the thumb lands, one big button, both at once.
  // Goes out at most every 50 ms, and right away when something is pressed or let go.
  import { onMount, untrack } from 'svelte'
  import type { Ask } from '../lib/protocol'
  import { tx } from '../lib/settings.svelte'
  import { ico } from '../lib/icons'
  import { md } from '../ui/md'
  import { link, send, buzz } from './link.svelte'
  import Tv from '@lucide/svelte/icons/tv'

  let { q, id }: { q: Extract<Ask, { kind: 'pad' }>; id: number } = $props()

  const R = 62 // how far the thumb travels for full speed, px
  let zone = $state<HTMLElement>()
  let origin = $state<{ x: number; y: number } | null>(null)
  let pos = $state({ x: 0, y: 0 }) // -1..1, y up
  let a = $state(false)
  let stickPointer = -1
  let actPointer = -1
  const held = new Set<string>()

  let last = 0
  let timer = 0
  function emit(now = false) {
    clearTimeout(timer)
    const wait = 50 - (performance.now() - last)
    if (!now && wait > 0) return void (timer = setTimeout(emit, wait, true) as unknown as number)
    last = performance.now()
    send({ t: 'pad', q: id, x: +pos.x.toFixed(3), y: +pos.y.toFixed(3), a })
  }

  function grab(e: PointerEvent) {
    if (stickPointer >= 0 || !zone) return
    stickPointer = e.pointerId
    zone.setPointerCapture?.(e.pointerId)
    const r = zone.getBoundingClientRect()
    const m = R + 24
    const keep = (v: number, size: number) => (size < 2 * m ? size / 2 : Math.max(m, Math.min(size - m, v)))
    origin = { x: keep(e.clientX - r.left, r.width), y: keep(e.clientY - r.top, r.height) }
    buzz(6)
    move(e)
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== stickPointer || !zone || !origin) return
    const r = zone.getBoundingClientRect()
    let x = (e.clientX - r.left - origin.x) / R
    let y = q.stick === 'x' ? 0 : (origin.y - (e.clientY - r.top)) / R
    const d = Math.hypot(x, y)
    if (d > 1) (x /= d), (y /= d)
    if (d < 0.12) x = y = 0
    const edge = (d < 0.12) !== (pos.x === 0 && pos.y === 0)
    pos = { x, y }
    emit(edge)
  }
  function drop(e: PointerEvent) {
    if (e.pointerId !== stickPointer) return
    stickPointer = -1
    origin = null
    pos = { x: 0, y: 0 }
    emit(true)
  }
  function press(e: PointerEvent) {
    actPointer = e.pointerId
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    act(true)
  }
  function act(on: boolean) {
    if (a === on) return
    a = on
    if (on) buzz(14)
    emit(true)
  }

  // Codes are places on the keyboard: KeyW KeyA KeyS KeyD are also Z Q S D on a French one.
  const DIR: Record<string, string> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }
  function key(e: KeyboardEvent, down: boolean) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Space' || e.code === 'Enter') return e.preventDefault(), void (q.a && act(down))
    const d = DIR[e.code]
    if (!d || q.stick === 'none') return
    e.preventDefault()
    if (e.repeat) return
    down ? held.add(d) : held.delete(d)
    const x = +held.has('r') - +held.has('l')
    const y = q.stick === 'x' ? 0 : +held.has('u') - +held.has('d')
    const k = x && y ? Math.SQRT1_2 : 1
    pos = { x: x * k, y: y * k }
    emit(true)
  }
  function reset() {
    held.clear()
    stickPointer = actPointer = -1
    origin = null
    pos = { x: 0, y: 0 }
    a = false
    emit(true)
  }
  // The line came back: the game may still think the button is held.
  $effect(() => {
    if (link.connected) untrack(() => emit(true))
  })
  onMount(() => reset)
  const zqsd = $derived(tx('WASD', 'ZQSD'))
</script>

<svelte:window onkeydown={(e) => key(e, true)} onkeyup={(e) => key(e, false)} onblur={reset} oncontextmenu={(e) => e.preventDefault()} />
<svelte:document onvisibilitychange={() => document.hidden && reset()} />

<div class="pad" class:solo={q.stick === 'none' || !q.a}>
  <div class="head">
    <h1><span class="ti">{@html ico(q.icon)}</span> {@html ico(q.title)}</h1>
    <p>{@html md(q.text)}</p>
    <p class="tv"><Tv size={16} /> {tx('Eyes on the screen', "Les yeux sur l'écran")}</p>
  </div>
  <div class="controls">
    {#if q.stick !== 'none'}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="zone glass" class:x={q.stick === 'x'} bind:this={zone} onpointerdown={grab} onpointermove={move} onpointerup={drop} onpointercancel={drop} onlostpointercapture={drop}>
        <div class="base" class:held={origin} style={origin ? `left:${origin.x}px;top:${origin.y}px` : ''}>
          <i class="ar l"></i><i class="ar r"></i>
          {#if q.stick === 'free'}<i class="ar u"></i><i class="ar d"></i>{/if}
          <div class="knob" style="transform:translate({pos.x * R}px, {-pos.y * R}px)"></div>
        </div>
        <span class="keys"><kbd>{q.stick === 'x' ? '← →' : '← ↑ ↓ →'}</kbd> <kbd>{q.stick === 'x' ? zqsd[1] + ' ' + zqsd[3] : zqsd}</kbd></span>
      </div>
    {/if}
    {#if q.a}
      <button
        class="act"
        class:down={a}
        onpointerdown={press}
        onpointerup={(e) => e.pointerId === actPointer && act(false)}
        onpointercancel={(e) => e.pointerId === actPointer && act(false)}
        onlostpointercapture={(e) => e.pointerId === actPointer && act(false)}
      >
        <b>{@html ico(q.a)}</b>
        <kbd>{tx('Space', 'Espace')}</kbd>
      </button>
    {/if}
  </div>
  <div class="bar"><i style="animation-duration:{q.ms}ms"></i></div>
</div>

<style>
  .pad {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .head {
    margin: auto 0;
    text-align: center;
  }
  h1 {
    margin: 0 0 8px;
    font: 800 24px/1.15 var(--label);
  }
  .ti {
    color: var(--candy);
  }
  p {
    margin: 0 auto;
    max-width: 34ch;
    font-size: 17px;
    line-height: 1.4;
  }
  .tv {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin-top: 10px;
    color: var(--bone-dim);
    font-size: 15px;
  }
  .controls {
    flex: 0 1 46vh;
    min-height: 200px;
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 12px;
  }
  .solo .controls {
    grid-template-columns: 1fr;
  }
  .zone {
    position: relative;
    overflow: hidden;
    touch-action: none;
    cursor: grab;
  }
  .base {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 156px;
    height: 156px;
    margin: -78px 0 0 -78px;
    border-radius: 50%;
    border: 2px solid color-mix(in oklab, var(--mine) 55%, transparent);
    background: radial-gradient(closest-side, rgba(0, 0, 0, 0.42), rgba(0, 0, 0, 0.14));
    opacity: 0.8;
    pointer-events: none;
  }
  .x .base {
    height: 96px;
    margin-top: -48px;
    border-radius: 48px;
  }
  .base.held {
    opacity: 1;
    border-color: var(--mine);
  }
  .knob {
    position: absolute;
    inset: 50% auto auto 50%;
    width: 72px;
    height: 72px;
    margin: -36px 0 0 -36px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 28%, #fff, var(--mine) 46%, color-mix(in oklab, var(--mine) 55%, #000));
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5), 0 0 26px color-mix(in oklab, var(--mine) 50%, transparent);
  }
  .ar {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0;
    height: 0;
    margin: -7px;
    border: 7px solid transparent;
    border-left-color: var(--bone-dim);
    border-right-width: 0;
  }
  .ar.r {
    transform: translateX(66px);
  }
  .ar.l {
    transform: translateX(-60px) rotate(180deg);
  }
  .ar.u {
    transform: translate(3px, -63px) rotate(-90deg);
  }
  .ar.d {
    transform: translate(3px, 63px) rotate(90deg);
  }
  .act {
    display: grid;
    place-content: center;
    gap: 8px;
    min-width: 0;
    padding: 10px;
    border: 2px solid rgba(255, 255, 255, 0.35);
    border-radius: 28px;
    background: radial-gradient(circle at 50% 22%, color-mix(in oklab, var(--blood) 62%, #fff), var(--blood) 52%, color-mix(in oklab, var(--blood) 62%, #000));
    box-shadow: inset 0 -8px 0 rgba(0, 0, 0, 0.22), 0 14px 40px color-mix(in oklab, var(--blood) 45%, transparent);
    color: #fff;
    touch-action: none;
  }
  .act b {
    font: 800 clamp(18px, 6vw, 30px)/1.05 var(--label);
    overflow-wrap: anywhere;
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  }
  .act.down {
    transform: scale(0.96);
    filter: brightness(1.25);
  }
  .keys {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 14px;
    text-align: center;
  }
  /* Phone on its side: the text goes on top in one line, the controls keep the height. */
  @media (max-height: 480px) and (orientation: landscape) {
    .controls {
      flex-basis: 260px;
      gap: 28%;
    }
    .tv {
      display: none;
    }
  }
</style>
