<script lang="ts">
  // The phone is a needle. It was held towards the TV when this started, so the TV is at 0. The big screen judges.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import { md } from '../../ui/md'
  import type { GameProps } from './board'
  import { slot, wrap } from './logic'
  import { sensed, turning } from './sensors'

  let { q, start, progress, finish }: GameProps = $props()
  let node: HTMLDivElement
  let at = $state(0)
  let real = $state(sensed())
  onMount(() => {
    const needle = turning(node, true)
    let raf = 0, last = performance.now()
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now()
      needle.read(Math.min(0.05, (now - last) / 1000))
      last = now
      real = sensed()
      at = needle.t.at
      const v = Math.round(wrap(at)) % 360
      progress(v)
      if (now - start >= q.duration) cancelAnimationFrame(raf), finish(v, tx('Got it', 'C\'est noté'))
    }
    loop()
    return () => cancelAnimationFrame(raf)
  })
  // A phone that turns keeps its needle up and turns the room; a finger turns the needle.
  const room = $derived(real ? -at : 0)
  const aim = $derived(q.ring ? slot(at, q.ring.length) : -1)
</script>

<p>{@html md(q.text)}</p>
<div class="rose" bind:this={node}>
  <svg viewBox="-120 -120 240 240">
    <circle r="92" fill="var(--ink-2)" stroke="var(--bone-dim)" stroke-width="2" />
    <g transform="rotate({room})">
      {#each { length: 24 } as _, i}<line y1="-90" y2={i % 6 ? -84 : -78} stroke="var(--bone-dim)" stroke-width="2" transform="rotate({i * 15})" />{/each}
      {#if q.ring}
        {#each q.ring as name, i}
          {@const a = (i * 360) / q.ring.length}
          <g transform="rotate({a}) translate(0 -106) rotate({-a - room})"><text class:aim={i === aim}>{name.slice(0, 9)}</text></g>
        {/each}
      {:else}
        <g transform="translate(0 -106) rotate({-room})"><text class="aim">{tx('TV', 'Télé')}</text></g>
      {/if}
    </g>
    <path d="M 0 -76 L 20 26 L 0 12 L -20 26 Z" fill="var(--candy)" transform="rotate({room + at})" />
  </svg>
</div>
{#if q.ring}<strong>{q.ring[aim]}</strong>{/if}

<style>
  p {
    margin: 0;
    font-size: 19px;
    line-height: 1.35;
    max-width: 28ch;
  }
  .rose {
    flex: 1;
    min-height: 0;
    width: 100%;
    touch-action: none;
  }
  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  text {
    font: 700 13px var(--ui);
    fill: var(--bone-dim);
    text-anchor: middle;
    dominant-baseline: middle;
  }
  text.aim {
    fill: var(--candy);
  }
  strong {
    font: 800 30px var(--ui);
    color: var(--candy);
  }
</style>
