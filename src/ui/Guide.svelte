<script lang="ts">
  import { ico } from '../lib/icons'
  import { scale, fade } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import type { ui } from '../lib/state.svelte'
  import { tx } from '../lib/settings.svelte'
  import { press } from '../lib/input'
  import { STEP_MS } from '../lib/tutorial'
  import { md } from './md'

  let { panel }: { panel: Extract<typeof ui.panel, { kind: 'guide' }> } = $props()

  // Rows of mirrors on a ball of radius 40: narrower towards the edges and the poles.
  const facets = [-3, -2, -1, 0, 1, 2, 3].flatMap((r) => {
    const y = (a: number) => Math.sin((a * Math.PI) / 7.4) * 40
    const x = (a: number, h: number) => Math.sin((a * Math.PI) / 8.2) * Math.sqrt(Math.max(0, 1600 - h * h))
    const [y0, y1] = [y(r - 0.46), y(r + 0.46)]
    return [-3, -2, -1, 0, 1, 2, 3].map((c) => ({
      d: `M${x(c - 0.46, y0)} ${y0}L${x(c + 0.46, y0)} ${y0}L${x(c + 0.46, y1)} ${y1}L${x(c - 0.46, y1)} ${y1}Z`,
      k: (r * 5 + c * 3 + 40) % 7,
    }))
  })
</script>

<div class="guide glass" data-ui in:scale={{ start: 0.94, duration: 300, easing: cubicOut }} out:fade={{ duration: 180 }}>
  <svg class="ball" viewBox="-60 -66 120 124" aria-hidden="true">
    <g class="bob">
      <path d="M0 -66V-44" stroke="#fff" stroke-opacity=".5" stroke-width="2" />
      <rect x="-8" y="-49" width="16" height="9" rx="3" fill="var(--candy)" />
      <path class="arm wave" d="M36 8q14 -4 18 -20" />
      <path class="arm" d="M-36 8q-12 4 -16 16" />
      <circle r="42" fill="var(--ink-2)" />
      {#each facets as f}<path d={f.d} class="k{f.k}" />{/each}
      <ellipse cx="-15" cy="-22" rx="13" ry="7" fill="#fff" opacity=".35" transform="rotate(-28 -15 -22)" />
      <g class="eyes">
        <ellipse cx="-13" cy="-3" rx="8" ry="10" fill="#fff" /><ellipse cx="13" cy="-3" rx="8" ry="10" fill="#fff" />
        <circle cx="-11" cy="-1" r="4.4" fill="#1b1026" /><circle cx="15" cy="-1" r="4.4" fill="#1b1026" />
      </g>
      <path d="M-11 14q11 13 22 0z" fill="#1b1026" stroke="#fff" stroke-width="2" stroke-linejoin="round" />
    </g>
  </svg>

  {#key panel.step}
    <div class="text" in:fade={{ duration: 180 }}>
      <h1>{@html ico(panel.title)}</h1>
      <p>{@html md(panel.body)}</p>
    </div>
  {/key}

  <div class="side">
    <button class="btn main" onclick={() => press('A')}>{panel.step + 1 < panel.steps ? tx('Next', 'Suivant') : tx('Play', 'Jouer')} <kbd>{tx('Space', 'Espace')}</kbd></button>
    <button class="btn" onclick={() => press('B')}>{tx('Skip all', 'Tout passer')} <kbd>{@html ico('⬅')}</kbd></button>
    <p class="phones">{@html ico('📱')} {tx('or from any phone', 'ou depuis un téléphone')}</p>
  </div>

  <div class="steps" aria-label="{panel.step + 1}/{panel.steps}">
    {#each { length: panel.steps } as _, i}
      <span class:done={i < panel.step}>{#if i === panel.step}<i style="animation-duration:{STEP_MS}ms"></i>{/if}</span>
    {/each}
  </div>
</div>

<style>
  .guide {
    --c: var(--hex);
    position: fixed;
    z-index: 20;
    left: 50%;
    bottom: calc(var(--u) * 2.2);
    margin-left: calc(var(--u) * -37);
    width: calc(var(--u) * 74);
    display: grid;
    grid-template-columns: calc(var(--u) * 13) 1fr auto;
    align-items: center;
    gap: calc(var(--u) * 1.2) calc(var(--u) * 2.2);
    padding: calc(var(--u) * 1.5) calc(var(--u) * 2) calc(var(--u) * 1.3);
  }
  .ball {
    width: 100%;
    margin-top: calc(var(--u) * -5);
    overflow: visible;
  }
  .bob {
    animation: bob 2.6s ease-in-out infinite;
    transform-origin: 0 -66px;
  }
  @keyframes bob {
    0%,
    100% {
      transform: rotate(-5deg);
    }
    50% {
      transform: rotate(5deg) translateY(3px);
    }
  }
  .arm {
    fill: none;
    stroke: #fff6ea;
    stroke-width: 6;
    stroke-linecap: round;
  }
  .wave {
    transform-origin: 36px 8px;
    animation: wave 1.3s ease-in-out infinite alternate;
  }
  @keyframes wave {
    from {
      transform: rotate(-14deg);
    }
    to {
      transform: rotate(16deg);
    }
  }
  .eyes {
    transform-origin: 0 -3px;
    animation: blink 4.2s linear infinite;
  }
  @keyframes blink {
    0%,
    95%,
    100% {
      transform: scaleY(1);
    }
    97.5% {
      transform: scaleY(0.08);
    }
  }
  .k0, .k3 { fill: #d9d2ea; }
  .k1 { fill: var(--blood); animation: glint 2.1s 0.3s ease-in-out infinite; }
  .k2 { fill: #a99cc6; }
  .k4 { fill: var(--ecto); animation: glint 2.7s ease-in-out infinite; }
  .k5 { fill: var(--candy); animation: glint 1.9s 0.8s ease-in-out infinite; }
  .k6 { fill: #857a9f; }
  @keyframes glint {
    50% {
      opacity: 0.45;
    }
  }

  h1 {
    margin: 0 0 0.2em;
    font: 400 calc(var(--u) * 3.2) / 1 var(--display);
  }
  .text p {
    margin: 0;
    min-height: 4.05em; /* three lines: the card keeps its height from step to step */
    font: 500 calc(var(--u) * 1.6) / 1.35 var(--ui);
    text-wrap: pretty;
  }
  .text :global(strong) {
    color: var(--candy);
  }
  .side {
    display: grid;
    gap: calc(var(--u) * 0.6);
  }
  .side .btn {
    font-size: var(--fs-m);
    white-space: nowrap;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .phones {
    margin: 0;
    text-align: center;
    font: 500 var(--fs-s) var(--ui);
    color: var(--bone-dim);
  }
  .steps {
    grid-column: 1 / -1;
    display: flex;
    gap: calc(var(--u) * 0.4);
  }
  .steps span {
    flex: 1;
    height: calc(var(--u) * 0.4);
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.18);
    overflow: hidden;
  }
  .steps .done {
    background: var(--candy);
  }
  .steps i {
    display: block;
    height: 100%;
    background: var(--candy);
    transform-origin: left;
    animation: fill linear both;
  }
  @keyframes fill {
    from {
      transform: scaleX(0);
    }
  }
</style>
