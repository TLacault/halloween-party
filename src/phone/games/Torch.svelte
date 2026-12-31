<script lang="ts">
  // The phone is a torch pointed at the TV. The light is on the big screen: nothing to look at here.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import type { GameProps } from './board'
  import { pointing } from './sensors'

  let { q, start, progress, finish }: GameProps = $props()
  let node: HTMLDivElement
  let at = $state({ x: 0.5, y: 0.5 })
  let hand: ReturnType<typeof pointing> | undefined
  onMount(() => {
    hand = pointing(node)
    let raf = 0, last = performance.now()
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now()
      hand!.read(Math.min(0.05, (now - last) / 1000))
      last = now
      at = { ...hand!.at }
      progress(Math.round(at.x * 999) * 1000 + Math.round(at.y * 999))
      if (now - start >= q.duration) cancelAnimationFrame(raf), finish(0, tx('Lights on!', 'Lumière !'))
    }
    loop()
    return () => cancelAnimationFrame(raf)
  })
</script>

<p>{tx('Your light is on the TV', 'Ta lumière est sur la télé')}</p>
<div class="pad" bind:this={node}><i style="left:{at.x * 100}%; top:{at.y * 100}%"></i></div>
<button class="btn" onclick={() => hand?.centre()}>{tx('Bring my light back to the middle', 'Ramener ma lumière au milieu')}</button>

<style>
  p {
    margin: 0;
    font: 800 26px var(--ui);
  }
  .pad {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    overflow: hidden;
    border: 2px solid var(--bone-dim);
    border-radius: var(--r-l);
    background: #000;
    touch-action: none;
  }
  i {
    position: absolute;
    width: 42vw;
    aspect-ratio: 1;
    translate: -50% -50%;
    border-radius: 50%;
    background: radial-gradient(circle, #fff6d8 0 20%, rgba(255, 240, 190, 0.55) 45%, transparent 70%);
  }
  .btn {
    width: 100%;
    padding: 18px;
  }
</style>
