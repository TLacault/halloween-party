<script lang="ts">
  import { scale, fade } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import type { Panel } from '../lib/state.svelte'
  import { byId } from '../lib/state.svelte'
  import { pendulumAngle } from '../lib/director'
  import { seeded } from '../scene/models'
  import { tx } from '../lib/settings.svelte'

  let { panel: p, now }: { panel: Panel; now: number } = $props()

  // Bat flight paths, fixed per round so they don't jump around between frames.
  const batPaths = $derived.by(() => {
    if (p.kind !== 'bats' || p.reveal) return []
    const r = seeded(Math.floor(p.seed * 1e6) + 1)
    return Array.from({ length: p.count }, () => {
      const fromLeft = r() < 0.5
      return {
        delay: r() * (p.duration - 2200),
        dur: 1400 + r() * 1400,
        y0: 10 + r() * 70,
        y1: 10 + r() * 70,
        fromLeft,
        size: 50 + r() * 70,
        wob: r() * 6,
      }
    })
  })
</script>

<div class="scrim" class:dark={p.kind === 'reaction'} transition:fade={{ duration: 150 }}></div>

{#if p.kind === 'pendulum'}
  {@const a = p.stopped ?? pendulumAngle(p.start, p.speed, now)}
  <div class="game" in:scale={{ start: 0.85, duration: 300, easing: backOut }}>
    <p class="sub">{p.title}</p>
    <h1>{p.who}</h1>
    <svg viewBox="-200 -20 400 300" class="pend">
      <path d="M -160 250 A 260 260 0 0 1 160 250" fill="none" stroke="rgba(242,234,214,0.15)" stroke-width="4" />
      <rect x="-14" y="200" width="28" height="70" fill="#3dff8a" opacity="0.35" rx="4" />
      <g transform="rotate({(-a * 180) / Math.PI * 0.6})">
        <line x1="0" y1="0" x2="0" y2="230" stroke="#b9ae96" stroke-width="5" />
        <path d="M -48 222 Q 0 290 48 222 L 0 236 Z" fill="#f2ead6" stroke="#ff1f4b" stroke-width="3" />
      </g>
      <circle r="10" fill="#ff1f4b" />
    </svg>
    {#if p.stopped !== undefined}
      <div class="score" in:scale={{ start: 1.6, duration: 300 }}>{Math.max(0, Math.round(100 - Math.abs(p.stopped) * 100))}<small>/100</small></div>
    {:else}
      <p class="hint">{tx('Press to stop it in the green', 'Appuie pour l\'arrêter dans le vert')}</p>
    {/if}
    <div class="results">{#each p.results as r}<span>{r.name}: <b>{r.score}</b></span>{/each}</div>
  </div>
{:else if p.kind === 'reaction'}
  <div class="game reaction">
    {#if p.phase === 'wait'}
      <p class="sub">{p.title}</p>
      <h1>{p.who}</h1>
      <p class="wait">{tx('wait for it…', 'attends…')}</p>
    {:else if p.phase === 'early'}
      <h1 class="bad" in:scale={{ start: 1.5, duration: 250 }}>{tx('TOO EARLY', 'TROP TÔT')}</h1>
      <p class="wait">{tx('999 ms penalty', 'pénalité 999 ms')}</p>
    {:else if p.phase === 'go'}
      <div class="ghost" in:scale={{ start: 0.2, duration: 120 }}>👻</div>
      <h1 class="now">{tx('NOW!', 'MAINTENANT !')}</h1>
    {:else}
      <h1 in:scale={{ start: 1.5, duration: 250 }}>{p.ms === 999 ? tx('Asleep?', 'Endormi ?') : `${p.ms} ms`}</h1>
    {/if}
    <div class="results">{#each p.results as r}<span>{r.name}: <b>{r.score} ms</b></span>{/each}</div>
  </div>
{:else if p.kind === 'seance'}
  <div class="game" in:scale={{ start: 0.85, duration: 300, easing: backOut }}>
    <p class="sub">{p.title} · {p.seq.length} {tx('candles', 'bougies')}</p>
    <h1>{p.phase === 'show' ? tx('Watch…', 'Regarde…') : p.phase === 'input' ? tx('Your turn', 'À toi') : p.phase === 'fail' ? tx('The spirits are angry', 'Les esprits sont furieux') : tx('Perfect', 'Parfait')}</h1>
    <div class="candles">
      {#each ['A', 'B'] as side}
        <div class="candle" class:lit={p.lit === side}>
          <div class="flame"></div>
          <div class="wax"></div>
          <kbd>{side}</kbd>
        </div>
      {/each}
    </div>
    <div class="dots">
      {#each p.seq as _, i}
        <span class:done={p.phase === 'show' ? i < p.shown : i < p.input}></span>
      {/each}
    </div>
  </div>
{:else if p.kind === 'hotskull'}
  {@const left = Math.max(0, p.fuse - (now - p.start))}
  {@const heat = 1 - left / p.fuse}
  {@const holder = byId(p.holder)}
  <div class="game" in:scale={{ start: 0.85, duration: 300, easing: backOut }}>
    <p class="sub">{p.title} · {tx('say one, then pass', 'dis-en un, puis passe')}</p>
    <h1 class="cat">{p.category}</h1>
    {#if p.boom}
      <div class="skull boom" in:scale={{ start: 0.3, duration: 400 }}>💥</div>
    {:else}
      <div class="skull" style="--heat:{heat}; animation-duration:{Math.max(0.05, 0.5 - heat * 0.45)}s">💀</div>
    {/if}
    <div class="holder" style="--c:{holder.color}">{holder.name}</div>
  </div>
{:else if p.kind === 'bats'}
  {#if p.reveal}
    <div class="game" in:scale={{ start: 0.5, duration: 500, easing: backOut }}>
      <p class="sub">{tx('There were', 'Il y en avait')}</p>
      <div class="big">{p.count}</div>
      <h1>{tx('bats', 'chauves-souris')}</h1>
      <p class="hint">{tx('Press to name the winner', 'Appuie pour désigner le gagnant')}</p>
    </div>
  {:else}
    <div class="bats">
      {#each batPaths as b}
        {@const t = (now - p.start - b.delay) / b.dur}
        {#if t > 0 && t < 1}
          <span
            class="bat"
            style="left:{(b.fromLeft ? t : 1 - t) * 110 - 5}vw; top:{b.y0 + (b.y1 - b.y0) * t + Math.sin(t * 12 + b.wob) * 4}vh; font-size:{b.size}px; transform:scaleX({b.fromLeft ? -1 : 1})">🦇</span>
        {/if}
      {/each}
    </div>
  {/if}
{:else if p.kind === 'grave'}
  <div class="game" in:scale={{ start: 0.85, duration: 300, easing: backOut }}>
    <p class="sub">{p.title} · {p.who}</p>
    <div class="graves">
      <div class="stone">{p.current}</div>
      <div class="stone next" class:right={p.result === 'right'} class:wrong={p.result === 'wrong'}>{p.next ?? '?'}</div>
    </div>
    {#if !p.result}
      <div class="choices">
        <div class="choice"><kbd>A</kbd>{tx('Higher', 'Plus haut')}</div>
        <div class="choice b"><kbd>B</kbd>{tx('Lower', 'Plus bas')}</div>
      </div>
    {/if}
    <div class="dots">{#each Array(p.target) as _, i}<span class:done={i < p.streak}></span>{/each}</div>
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: radial-gradient(ellipse at center, rgba(11, 6, 24, 0.4), rgba(11, 6, 24, 0.85));
    pointer-events: none;
  }
  .scrim.dark {
    background: #000;
  }
  .game {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    pointer-events: none;
  }
  .sub {
    text-transform: uppercase;
    letter-spacing: 0.3em;
    font-weight: 800;
    color: var(--candy);
    margin: 0;
    font-size: clamp(14px, 1vw, 20px);
  }
  h1 {
    font: 400 clamp(52px, 5vw, 110px) / 1 var(--display);
    margin: 8px 0 16px;
  }
  .hint {
    color: var(--bone-dim);
    letter-spacing: 0.15em;
    text-transform: uppercase;
    font-size: clamp(14px, 1vw, 20px);
  }
  .pend {
    width: min(720px, 45vw);
    overflow: visible;
  }
  .score {
    font: 800 clamp(70px, 6vw, 140px) / 1 var(--label);
    color: var(--slime);
  }
  .score small {
    font-size: 0.35em;
    color: var(--bone-dim);
  }
  .results {
    display: flex;
    gap: 24px;
    margin-top: 16px;
    font-size: clamp(18px, 1.3vw, 26px);
    color: var(--bone-dim);
  }
  .results b {
    color: var(--bone);
  }
  .wait {
    font-size: clamp(24px, 2vw, 40px);
    color: #555;
    animation: pulse 1.2s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  .ghost {
    font-size: clamp(200px, 22vw, 480px);
    line-height: 1;
    filter: drop-shadow(0 0 80px #7dffcf);
  }
  .now {
    color: var(--slime);
  }
  .bad {
    color: var(--blood);
  }
  .candles {
    display: flex;
    gap: clamp(80px, 10vw, 220px);
    margin: 20px 0;
  }
  .candle {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .flame {
    width: 50px;
    height: 80px;
    border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
    background: radial-gradient(ellipse at 50% 70%, #fff 0%, #ffd36b 30%, #ff7a1a 60%, transparent 70%);
    opacity: 0.12;
    transform: scale(0.6);
    transition: opacity 0.08s, transform 0.12s;
  }
  .candle.lit .flame {
    opacity: 1;
    transform: scale(1.5);
    filter: drop-shadow(0 0 40px #ffb000);
  }
  .wax {
    width: 70px;
    height: 180px;
    border-radius: 10px 10px 4px 4px;
    background: linear-gradient(90deg, #d8cdb2, #f2ead6, #b9ae96);
  }
  .candle.lit .wax {
    box-shadow: 0 -30px 80px rgba(255, 176, 0, 0.6);
  }
  kbd {
    display: grid;
    place-items: center;
    width: 1.8em;
    height: 1.8em;
    margin-top: 10px;
    border-radius: 10px;
    background: var(--bone);
    color: var(--ink);
    font: 800 clamp(18px, 1.3vw, 28px) var(--label);
  }
  .dots {
    display: flex;
    gap: 10px;
    margin-top: 20px;
  }
  .dots span {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid var(--bone-dim);
  }
  .dots span.done {
    background: var(--candy);
    border-color: var(--candy);
    box-shadow: 0 0 14px var(--candy);
  }
  .cat {
    color: var(--slime);
    max-width: 60vw;
  }
  .skull {
    font-size: clamp(180px, 18vw, 380px);
    line-height: 1;
    animation: shake 0.4s linear infinite;
    filter: drop-shadow(0 0 calc(20px + var(--heat) * 80px) rgb(255 calc(200 - var(--heat) * 200) 0));
  }
  .skull.boom {
    animation: none;
  }
  @keyframes shake {
    25% {
      transform: rotate(calc(var(--heat) * 12deg)) translateX(calc(var(--heat) * 10px));
    }
    75% {
      transform: rotate(calc(var(--heat) * -12deg)) translateX(calc(var(--heat) * -10px));
    }
  }
  .holder {
    margin-top: 12px;
    padding: 14px 36px;
    border-radius: 18px;
    background: var(--c);
    color: var(--ink);
    font: 800 clamp(32px, 2.8vw, 64px) / 1 var(--label);
    text-transform: uppercase;
    box-shadow: 0 0 50px var(--c);
  }
  .bats {
    position: fixed;
    inset: 0;
    z-index: 20;
    pointer-events: none;
    overflow: hidden;
  }
  .bat {
    position: absolute;
    filter: drop-shadow(0 0 10px #a35cff);
  }
  .big {
    font: 800 clamp(150px, 15vw, 340px) / 1 var(--label);
    color: var(--candy);
    text-shadow: 0 0 80px var(--candy);
  }
  .graves {
    display: flex;
    gap: 60px;
    margin: 20px 0;
  }
  .stone {
    width: clamp(180px, 13vw, 280px);
    aspect-ratio: 0.75;
    border-radius: 50% 50% 10px 10px / 35% 35% 10px 10px;
    background: linear-gradient(180deg, #6b6478, #3a3445);
    border: 4px solid #8a8396;
    display: grid;
    place-items: center;
    font: 800 clamp(70px, 6vw, 140px) / 1 var(--label);
    color: var(--bone);
    box-shadow: inset 0 -20px 40px rgba(0, 0, 0, 0.4);
  }
  .stone.next {
    color: var(--bone-dim);
  }
  .stone.right {
    border-color: var(--slime);
    color: var(--slime);
    box-shadow: 0 0 50px var(--slime);
  }
  .stone.wrong {
    border-color: var(--blood);
    color: var(--blood);
    box-shadow: 0 0 50px var(--blood);
  }
  .choices {
    display: flex;
    gap: 14px;
  }
  .choice {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 22px 12px 12px;
    border-radius: 16px;
    background: var(--bone);
    color: var(--ink);
    font: 800 clamp(18px, 1.35vw, 30px) / 1.1 var(--ui);
  }
  .choice kbd {
    margin: 0;
    background: var(--ink);
    color: var(--bone);
  }
  .choice.b {
    background: transparent;
    color: var(--bone);
    border: 2px solid rgba(242, 234, 214, 0.5);
  }
  .choice.b kbd {
    background: var(--bone);
    color: var(--ink);
  }
</style>
