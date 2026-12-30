<script lang="ts">
  // Hold to gather strength, let go when it is full. Too long and it slips. The rope itself is on the big screen.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import type { GameProps } from './board'

  let { q, start, progress, finish }: GameProps = $props()
  /** Ms to fill up, how long it stays full, and the wait after a slip. */
  const FILL = 850, FULL = 420, SLIP = 1300

  let now = $state(performance.now())
  let since = $state(0)
  let slipped = $state(-1e4)
  let shot = $state({ at: -1e4, power: 0 })
  let sum = 0
  const load = $derived(since ? (now - since) / FILL : 0)
  const down = $derived(now - slipped < SLIP)

  function hold(e?: PointerEvent) {
    if (since || down) return
    if (e) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    since = now = performance.now()
    buzz(8)
  }
  function pull() {
    if (!since) return
    const k = Math.min(1, (performance.now() - since) / FILL)
    since = 0
    // Half full is worth a quarter: a full pull always beats two rushed ones.
    const power = Math.round(k * k * 100)
    shot = { at: performance.now(), power }
    sum += power
    progress(sum)
    buzz(power > 95 ? [20, 20, 50] : 15)
  }
  onMount(() => {
    let raf = 0
    let full = false
    const loop = () => {
      raf = requestAnimationFrame(loop)
      now = performance.now()
      if (load >= 1 && !full) buzz(30)
      full = load >= 1
      if (since && now - since > FILL + FULL) (since = 0), (slipped = now), buzz(200)
      if (now - start >= q.duration) cancelAnimationFrame(raf), finish(sum, tx('Phew!', 'Ouf !'))
    }
    loop()
    return () => cancelAnimationFrame(raf)
  })
  const space = (e: KeyboardEvent) => e.code === 'Space' && !e.repeat
</script>

<svelte:window onkeydown={(e) => space(e) && hold()} onkeyup={(e) => space(e) && pull()} />
<div
  class="pull glass" class:full={load >= 1} class:down
  style="--c:{q.team ? 'var(--ecto)' : 'var(--blood)'}"
  role="button" tabindex="-1" aria-label={tx('Pull', 'Tirer')}
  onpointerdown={hold} onpointerup={pull} onpointercancel={pull}
>
  <i style="transform:scaleY({Math.min(1, load)})"></i>
  <strong>
    {#if down}{tx('It slipped!', 'Ça glisse !')}
    {:else if load >= 1}{tx('Let go!', 'Lâche !')}
    {:else if since}{tx('Hold…', 'Tiens…')}
    {:else if now - shot.at < 450}{shot.power > 95 ? tx('Full power!', 'À fond !') : tx('Too soon', 'Trop tôt')}
    {:else}{tx('Press and hold', 'Reste appuyé')}{/if}
  </strong>
</div>

<style>
  .pull {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    display: grid;
    place-items: center;
    overflow: hidden;
    touch-action: none;
  }
  i {
    position: absolute;
    inset: 0;
    background: var(--c);
    opacity: 0.75;
    transform-origin: bottom;
  }
  .full i {
    background: var(--slime);
    opacity: 1;
  }
  .down {
    opacity: 0.45;
  }
  strong {
    position: relative;
    font: 800 38px var(--ui);
  }
  .full strong {
    color: var(--ink);
    font-size: 58px;
  }
</style>
