<script lang="ts">
  // A safe to crack: turn the dial, the phone trembles as you get close, hold still on the number and it gives.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import type { GameProps } from './board'
  import { apart, combination } from './logic'
  import { turning } from './sensors'

  let { q, start, progress, finish }: GameProps = $props()
  const code = combination(q.seed)
  /** How wide a number is (degrees each way), how long to stay on it (ms), from how far it can be felt. */
  const GRIP = 9, HOLD = 550, FEEL = 75

  let node: HTMLDivElement
  let at = $state(0)
  let got = $state(0)
  let near = $state(0) // 0 cold … 1 on it
  let held = $state(0) // 0 … 1
  let shake = $state(0)
  let opened = 0

  onMount(() => {
    const dial = turning(node)
    let raf = 0, last = performance.now(), pulse = 0, tick = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000)
      last = now
      dial.read(dt)
      at = dial.t.at
      const off = apart(at, code[got])
      near = Math.max(0, 1 - Math.max(0, off - GRIP) / FEEL)
      shake = Math.sin(now / 11) * near ** 3 * 7
      // Knocks that get closer together; a faint click for each notch otherwise.
      if (near > 0.05 && now > pulse) buzz(near === 1 ? 45 : 8 + near * 18), (pulse = now + 700 - near * 590)
      else if (!near && Math.round(at / 15) !== tick) buzz(4)
      tick = Math.round(at / 15)
      held = near === 1 ? held + (dt * 1000) / HOLD : 0
      const t = now - start
      if (held >= 1) {
        held = 0
        got++
        opened = q.duration - t
        buzz([60, 40, 90])
        progress(got, `${got}/${code.length}`)
      }
      if (got === code.length || t >= q.duration) cancelAnimationFrame(raf), finish(got * 100000 + Math.max(0, Math.round(opened)), got === code.length ? tx('Cracked!', 'Ouvert !') : `${got}/${code.length}`)
    }
    loop()
    progress(0, `0/${code.length}`)
    return () => cancelAnimationFrame(raf)
  })
  const word = $derived(near === 1 ? tx('Hold still', 'Bouge plus') : near > 0.6 ? tx('Burning', 'Ça brûle') : near > 0.25 ? tx('Warm', 'Tu chauffes') : near > 0 ? tx('Lukewarm', 'Tiède') : tx('Cold', 'Froid'))
</script>

<ol>{#each code as _, i}<li class:open={i < got} class:now={i === got}></li>{/each}</ol>
<div class="dial" bind:this={node} style="--near:{near}">
  <svg viewBox="-110 -110 220 220" style="transform:translateX({shake}px)">
    <circle r="104" fill="var(--ink-2)" stroke="color-mix(in oklab, var(--candy) {near * 100}%, var(--bone-dim))" stroke-width="3" />
    <circle r="96" fill="none" stroke="var(--slime)" stroke-width="7" pathLength="1" stroke-dasharray="{Math.min(1, held)} 1" transform="rotate(-90)" />
    <g transform="rotate({-at})">
      <circle r="86" fill="color-mix(in oklab, var(--hex) 30%, var(--ink-2))" />
      {#each { length: 60 } as _, i}
        <line y1="-84" y2={i % 5 ? -78 : -72} stroke="var(--bone)" stroke-width={i % 5 ? 1.2 : 2.5} transform="rotate({i * 6})" />
        {#if i % 10 === 0}<text y="-56" transform="rotate({i * 6})">{i}</text>{/if}
      {/each}
      <circle r="38" fill="var(--bone)" />
      {#each [0, 60, 120] as r}<rect x="-6" y="-44" width="12" height="88" rx="4" fill="var(--bone)" transform="rotate({r})" />{/each}
      <circle r="16" fill="var(--ink-2)" />
    </g>
    <path d="M -9 -109 H 9 L 0 -88 Z" fill="var(--candy)" />
  </svg>
</div>
<p style="color:color-mix(in oklab, var(--candy) {near * 100}%, var(--bone-dim))">{word}</p>

<style>
  ol {
    display: flex;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    width: 44px;
    height: 12px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.14);
  }
  li.now {
    background: var(--bone-dim);
  }
  li.open {
    background: var(--slime);
  }
  .dial {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: grid;
    place-items: center;
    touch-action: none;
  }
  svg {
    width: 100%;
    height: 100%;
    max-height: 100vw;
  }
  text {
    font: 700 13px var(--ui);
    fill: var(--bone);
    text-anchor: middle;
  }
  p {
    margin: 0;
    font: 800 30px var(--ui);
  }
</style>
