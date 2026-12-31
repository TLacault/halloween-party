<script lang="ts">
  // A finger drawing. It leaves as points ("x,y x,y;x,y…", 0 to 200) and is redrawn on the TV.
  import { onMount } from 'svelte'
  import Undo from '@lucide/svelte/icons/undo-2'
  import Eraser from '@lucide/svelte/icons/eraser'
  import { tx } from '../../lib/settings.svelte'
  import { md } from '../../ui/md'
  import type { GameProps } from './board'

  let { q, start, finish }: GameProps = $props()
  type P = [number, number]
  let strokes = $state<P[][]>([])
  let pen: number | null = null
  /** About 9 characters a point: stays well under what the TV accepts. */
  const MAX = 900
  const total = $derived(strokes.reduce((n, s) => n + s.length, 0))
  const point = (e: PointerEvent): P => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect()
    return [(e.clientX - r.x) / r.width, (e.clientY - r.y) / r.height].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 200)) as P
  }
  function down(e: PointerEvent) {
    if (pen !== null || total >= MAX) return
    pen = e.pointerId
    ;(e.currentTarget as SVGElement).setPointerCapture(pen)
    const [x, y] = point(e)
    strokes.push([[x, y], [Math.min(200, x + 1), y]]) // a tap leaves a dot
  }
  function move(e: PointerEvent) {
    if (pen !== e.pointerId || total >= MAX) return
    const s = strokes.at(-1)!, p = point(e), l = s.at(-1)!
    if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 3) s.push(p)
  }
  const up = (e: PointerEvent) => pen === e.pointerId && (pen = null)
  const line = (s: P[]) => s.map((p) => p.join(',')).join(' ')
  const done = () => finish(strokes.map(line).join(';'), tx('Sent', 'Envoyé'))
  onMount(() => {
    const end = setTimeout(done, start + q.duration - performance.now())
    return () => clearTimeout(end)
  })
</script>

<p>{@html md(q.text)}</p>
<svg viewBox="0 0 200 200" role="img" aria-label={tx('Your drawing', 'Ton dessin')} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
  {#each strokes as s}<polyline points={line(s)} />{/each}
</svg>
<div class="row">
  <button class="btn" disabled={!strokes.length} onclick={() => strokes.pop()} aria-label={tx('Undo', 'Annuler')}><Undo size={24} /></button>
  <button class="btn" disabled={!strokes.length} onclick={() => (strokes = [])} aria-label={tx('Clear', 'Effacer')}><Eraser size={24} /></button>
  <button class="btn main" disabled={!strokes.length} onclick={done}>{tx('Done', 'J\'ai fini')}</button>
</div>

<style>
  p {
    margin: 0;
    font-size: 24px;
    line-height: 1.3;
  }
  svg {
    flex: 0 1 auto;
    min-height: 0;
    width: 100%;
    max-width: 58vh;
    aspect-ratio: 1;
    margin: auto 0;
    border-radius: var(--r-l);
    background: #fff6ea;
    touch-action: none;
  }
  polyline {
    fill: none;
    stroke: #1a1024;
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .row {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr 2fr;
    gap: 10px;
  }
  .btn {
    display: grid;
    place-items: center;
    padding: 18px 10px;
  }
</style>
