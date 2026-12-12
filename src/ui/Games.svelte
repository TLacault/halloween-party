<script lang="ts">
  import { scale, fade } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import type { Panel } from '../lib/state.svelte'
  import { byId } from '../lib/state.svelte'
  import { pendulumAngle } from '../lib/director'
  import { seeded } from '../scene/models'
  import { tx } from '../lib/settings.svelte'
  import { WHEEL, cardLabel } from '../lib/rules'
  import { md } from './md'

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
      <div class="ghost" in:scale={{ start: 0.2, duration: 120 }}>☃️</div>
      <h1 class="now">{tx('NOW!', 'MAINTENANT !')}</h1>
    {:else}
      <h1 in:scale={{ start: 1.5, duration: 250 }}>{p.ms === 999 ? tx('Asleep?', 'Endormi ?') : `${p.ms} ms`}</h1>
    {/if}
    <div class="results">{#each p.results as r}<span>{r.name}: <b>{r.score}</b></span>{/each}</div>
  </div>
{:else if p.kind === 'seance'}
  <div class="game" in:scale={{ start: 0.85, duration: 300, easing: backOut }}>
    <p class="sub">{p.title} · {p.who} · {p.seq.length} {tx('bells', 'grelots')}</p>
    <h1>{p.phase === 'show' ? tx('Listen…', 'Écoute…') : p.phase === 'input' ? tx('Your turn', 'À toi') : p.phase === 'fail' ? tx('Out of tune', 'Fausse note') : tx('Perfect', 'Parfait')}</h1>
    <div class="candles">
      {#each ['A', 'B'] as side}
        <div class="candle" class:lit={p.lit === side}>
          <div class="bell">🔔</div>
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
      <div class="skull" style="--heat:{heat}; animation-duration:{Math.max(0.05, 0.5 - heat * 0.45)}s">💣</div>
    {/if}
    <div class="holder" style="--c:{holder.color}">{holder.name}</div>
  </div>
{:else if p.kind === 'bats'}
  {#if p.reveal}
    <div class="game" in:scale={{ start: 0.5, duration: 500, easing: backOut }}>
      <p class="sub">{tx('There were', 'Il y en avait')}</p>
      <div class="big">{p.count}</div>
      <h1>{tx('reindeer', 'rennes')}</h1>
      <p class="hint">{tx('Press to name the winner', 'Appuie pour désigner le gagnant')}</p>
    </div>
  {:else}
    <div class="bats">
      {#each batPaths as b}
        {@const t = (now - p.start - b.delay) / b.dur}
        {#if t > 0 && t < 1}
          <span
            class="bat"
            style="left:{(b.fromLeft ? t : 1 - t) * 110 - 5}vw; top:{b.y0 + (b.y1 - b.y0) * t + Math.sin(t * 12 + b.wob) * 4}vh; font-size:{b.size}px; transform:scaleX({b.fromLeft ? -1 : 1})">🦌</span>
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
{:else if p.kind === 'rng'}
  {@const T = { coin: 2200, wheel: 3600, card: 1500, d20: 2400 }[p.type]}
  {@const k = Math.min(1, (now - p.start) / T)}
  {@const e = 1 - Math.pow(1 - k, 3)}
  <div class="game" in:scale={{ start: 0.85, duration: 250, easing: backOut }}>
    <p class="sub">{p.title || p.who}</p>
    {#if p.type === 'coin'}
      <div class="coin-stage">
        <div class="coin" style="transform: translateY({-Math.sin(Math.PI * k) * 26}vh) rotateX({e * (360 * 8 + (p.value ? 0 : 180))}deg)">
          <div class="side heads">🎅<small>{tx('HEADS', 'FACE')}</small></div>
          <div class="side tails">🦌<small>{tx('TAILS', 'PILE')}</small></div>
        </div>
      </div>
    {:else if p.type === 'wheel'}
      <div class="wheel-wrap">
        <div class="pointer">▼</div>
        <svg viewBox="-110 -110 220 220" class="wheel" style="transform: rotate({e * (360 * 5 + 360 - (p.value * 36 + 18))}deg)">
          {#each WHEEL as seg, i}
            {@const a0 = ((i * 36 - 90) * Math.PI) / 180}
            {@const a1 = (((i + 1) * 36 - 90) * Math.PI) / 180}
            {@const am = (((i + 0.5) * 36 - 90) * Math.PI) / 180}
            <path d="M0 0 L{Math.cos(a0) * 100} {Math.sin(a0) * 100} A100 100 0 0 1 {Math.cos(a1) * 100} {Math.sin(a1) * 100} Z" fill={seg.drink === 'shot' ? '#1a1020' : seg.gifts ? '#1fbf5f' : i % 2 ? '#e01e3c' : '#f2ead6'} stroke="#ffc531" stroke-width="1.5" />
            <text x={Math.cos(am) * 68} y={Math.sin(am) * 68} transform="rotate({(i + 0.5) * 36} {Math.cos(am) * 68} {Math.sin(am) * 68})" class="seg" fill={i % 2 || seg.drink === 'shot' || seg.gifts ? '#fff' : '#3a0a12'}>{seg.steps}</text>
            <text x={Math.cos(am) * 40} y={Math.sin(am) * 40} transform="rotate({(i + 0.5) * 36} {Math.cos(am) * 40} {Math.sin(am) * 40})" class="segi">{seg.drink === 'shot' ? '🥃' : seg.drink ? '🍺' : seg.gifts ? '🎁' : ''}</text>
          {/each}
          <circle r="14" fill="#ffc531" stroke="#3a0a12" stroke-width="3" />
        </svg>
      </div>
    {:else if p.type === 'card'}
      {@const red = p.suit === '♥' || p.suit === '♦'}
      <div class="pcard-stage">
        <div class="pcard" style="transform: rotateY({180 - e * 180}deg) translateY({(1 - e) * 20}px)">
          <div class="pface" class:red>
            <span class="corner-tl">{cardLabel(p.value)}<br />{p.suit}</span>
            <span class="mid">{p.suit}</span>
            <span class="corner-br">{cardLabel(p.value)}<br />{p.suit}</span>
          </div>
          <div class="pback">🎄</div>
        </div>
      </div>
    {:else}
      {@const shown = p.done ? p.value : 1 + (Math.floor(now / (40 + k * k * 260)) * 7919) % 20}
      <div class="d20" class:crit={p.done && (p.value === 20 || p.value === 1)} style="transform: rotate({(1 - e) * 720}deg) scale({0.8 + e * 0.2})">
        <svg viewBox="-100 -100 200 200"><polygon points="0,-95 82,-47 82,47 0,95 -82,47 -82,-47" /><polygon class="in" points="0,-58 50,29 -50,29" /></svg>
        <span>{shown}</span>
      </div>
    {/if}
    {#if p.done}
      <div class="outcome" in:scale={{ start: 1.4, duration: 260, easing: backOut }}>{p.outcome}</div>
    {/if}
  </div>
{:else if p.kind === 'menu'}
  <div class="game menu" in:scale={{ start: 0.9, duration: 260, easing: backOut }}>
    <div class="micon">{p.icon}</div>
    <h1 class="mtitle">{p.title}</h1>
    <p class="mbody">{@html md(p.body)}</p>
    <ol class="options" class:grid={p.options.length > 6}>
      {#each p.options as o, i}
        <li class:on={i === p.index} class:off={o.off}>
          <span class="oi">{o.icon}</span>
          <span class="ol">{o.label}{#if o.sub}<small>{o.sub}</small>{/if}</span>
        </li>
      {/each}
    </ol>
    <div class="choices">
      <div class="choice b"><kbd>B</kbd>{tx('Next', 'Suivant')}</div>
      <div class="choice"><kbd>A</kbd>{tx('Choose', 'Choisir')}</div>
    </div>
  </div>
{:else if p.kind === 'mash'}
  {@const left = Math.max(0, p.duration - (now - p.start))}
  <div class="game">
    <p class="sub">{p.title} · {p.who}</p>
    <div class="present" style="--w:{Math.min(1, p.count / 45)}; transform: scale({1 + Math.min(0.6, p.count / 80)}) rotate({Math.sin(now / 40) * Math.min(8, p.count / 4)}deg)">🎁</div>
    <div class="big">{p.count}</div>
    <div class="fuse"><div style="width:{(left / p.duration) * 100}%"></div></div>
    <div class="results">{#each p.results as r}<span>{r.name}: <b>{r.score}</b></span>{/each}</div>
  </div>
{:else if p.kind === 'alt'}
  {@const left = Math.max(0, p.duration - (now - p.start))}
  {@const slipping = now - p.slip < 450}
  <div class="game">
    <p class="sub">{p.title} · {p.who}</p>
    <div class="track">
      <span class="deer" class:slip={slipping} style="left:{Math.min(92, p.count * 1.6)}%">🦌</span>
      <span class="flag">🏁</span>
    </div>
    <div class="big sm">{p.count}</div>
    <div class="keys">
      <kbd class:want={p.want === 'A'}>A</kbd>
      <kbd class:want={p.want === 'B'}>B</kbd>
    </div>
    <div class="fuse"><div style="width:{(left / p.duration) * 100}%"></div></div>
    <div class="results">{#each p.results as r}<span>{r.name}: <b>{r.score}</b></span>{/each}</div>
  </div>
{:else if p.kind === 'blind'}
  {@const ms = p.stopped ?? now - p.start}
  {@const vis = p.stopped !== undefined ? 1 : Math.max(0, Math.min(1, (4000 - ms) / 1000))}
  <div class="game">
    <p class="sub">{p.title} · {p.who}</p>
    <div class="clockface" class:hit={p.stopped !== undefined && Math.abs(p.stopped - p.target) < 150}>
      <span style="opacity:{vis}">{(ms / 1000).toFixed(2)}</span>
      {#if vis === 0}<span class="hidden">?</span>{/if}
    </div>
    {#if p.stopped !== undefined}
      <p class="delta" in:scale={{ start: 1.4, duration: 240 }}>{p.stopped >= p.target ? '+' : '−'}{(Math.abs(p.stopped - p.target) / 1000).toFixed(2)} s</p>
    {:else}
      <p class="hint">{tx('Press at exactly 10.00', 'Appuie à 10,00 pile')}</p>
    {/if}
    <div class="results">{#each p.results as r}<span>{r.name}: <b>{r.score}</b></span>{/each}</div>
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: radial-gradient(ellipse at center, rgba(8, 16, 31, 0.4), rgba(8, 16, 31, 0.85));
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
    filter: drop-shadow(0 0 80px #bfe8ff);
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
  .bell {
    font-size: clamp(110px, 9vw, 200px);
    line-height: 1;
    opacity: 0.35;
    filter: grayscale(0.6);
    transform-origin: 50% 10%;
    transition: opacity 0.08s, transform 0.12s, filter 0.12s;
  }
  .candle.lit .bell {
    opacity: 1;
    filter: drop-shadow(0 0 40px #ffc531);
    transform: rotate(-18deg) scale(1.25);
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
    filter: drop-shadow(0 0 10px #fff);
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
    border-radius: 14px;
    background:
      linear-gradient(90deg, transparent 43%, #ffc531 43% 57%, transparent 57%),
      linear-gradient(180deg, transparent 30%, #ffc531 30% 42%, transparent 42%),
      linear-gradient(180deg, #e01e3c, #8c0f24);
    border: 4px solid #ffdf7a;
    text-shadow: 0 4px 0 rgba(0, 0, 0, 0.5);
    display: grid;
    place-items: center;
    font: 800 clamp(70px, 6vw, 140px) / 1 var(--label);
    color: var(--bone);
    box-shadow: inset 0 -20px 40px rgba(0, 0, 0, 0.4);
  }
  .stone.next {
    background:
      linear-gradient(90deg, transparent 43%, #f2ead6 43% 57%, transparent 57%),
      linear-gradient(180deg, transparent 30%, #f2ead6 30% 42%, transparent 42%),
      linear-gradient(180deg, #1fbf5f, #0d6b33);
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
  /* ─── randomizers ─── */
  .coin-stage {
    perspective: 900px;
    margin: 40px 0 10px;
  }
  .coin {
    position: relative;
    width: clamp(220px, 16vw, 340px);
    aspect-ratio: 1;
    transform-style: preserve-3d;
  }
  .side {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    align-content: center;
    font-size: clamp(90px, 7vw, 150px);
    line-height: 1;
    backface-visibility: hidden;
    background: radial-gradient(circle at 35% 30%, #fff3b0, #ffc531 45%, #b37400);
    border: 10px solid #e0a100;
    box-shadow: inset 0 0 0 6px #ffe27a, 0 20px 60px rgba(0, 0, 0, 0.5);
  }
  .side small {
    font: 800 clamp(16px, 1.2vw, 24px) var(--label);
    color: #5a3a00;
    letter-spacing: 0.2em;
  }
  .side.tails {
    transform: rotateX(180deg);
  }
  .wheel-wrap {
    position: relative;
    margin: 10px 0;
  }
  .wheel {
    width: min(58vh, 640px);
    display: block;
    filter: drop-shadow(0 20px 50px rgba(0, 0, 0, 0.6));
  }
  .pointer {
    position: absolute;
    top: -14px;
    left: 50%;
    translate: -50% 0;
    z-index: 2;
    font-size: clamp(40px, 3vw, 64px);
    color: #ffc531;
    text-shadow: 0 0 20px #ffc531, 0 3px 0 #000;
  }
  .seg {
    font: 800 18px var(--label);
    text-anchor: middle;
    dominant-baseline: middle;
  }
  .segi {
    font-size: 14px;
    text-anchor: middle;
    dominant-baseline: middle;
  }
  .pcard-stage {
    perspective: 1000px;
    margin: 20px 0;
  }
  .pcard {
    position: relative;
    width: clamp(220px, 15vw, 320px);
    aspect-ratio: 0.7;
    transform-style: preserve-3d;
  }
  .pface,
  .pback {
    position: absolute;
    inset: 0;
    border-radius: 22px;
    backface-visibility: hidden;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }
  .pface {
    background: #fbf7ee;
    color: #15101c;
    font: 800 clamp(30px, 2.4vw, 52px) / 1 var(--label);
  }
  .pface.red {
    color: #d0102e;
  }
  .corner-tl,
  .corner-br {
    position: absolute;
    text-align: center;
  }
  .corner-tl {
    top: 14px;
    left: 16px;
  }
  .corner-br {
    bottom: 14px;
    right: 16px;
    rotate: 180deg;
  }
  .mid {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: clamp(110px, 8vw, 180px);
  }
  .pback {
    transform: rotateY(180deg);
    display: grid;
    place-items: center;
    font-size: 110px;
    background: repeating-linear-gradient(45deg, #e01e3c 0 14px, #b0122b 14px 28px);
    border: 8px solid #fbf7ee;
  }
  .d20 {
    position: relative;
    width: clamp(240px, 17vw, 360px);
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    margin: 20px 0;
  }
  .d20 svg {
    position: absolute;
    inset: 0;
    fill: #5b2bbf;
    stroke: #d9c8ff;
    stroke-width: 4;
    stroke-linejoin: round;
    filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.6));
  }
  .d20 svg .in {
    fill: #7a4ae0;
  }
  .d20 span {
    position: relative;
    font: 800 clamp(60px, 5vw, 110px) / 1 var(--label);
    color: #fff;
    text-shadow: 0 4px 0 rgba(0, 0, 0, 0.5);
  }
  .d20.crit svg {
    fill: #ffc531;
    filter: drop-shadow(0 0 60px #ffc531);
  }
  .outcome {
    margin-top: 10px;
    padding: 14px 30px;
    border-radius: 18px;
    background: var(--bone);
    color: var(--ink);
    font: 800 clamp(24px, 2vw, 44px) / 1.1 var(--label);
    box-shadow: 0 0 50px rgba(255, 197, 49, 0.5);
  }
  /* ─── menu ─── */
  .menu {
    gap: 4px;
  }
  .micon {
    font-size: clamp(60px, 4.5vw, 100px);
    line-height: 1;
  }
  .mtitle {
    margin: 4px 0 4px;
    font-size: clamp(44px, 3.6vw, 80px);
  }
  .mbody {
    margin: 0 0 18px;
    font-size: clamp(18px, 1.3vw, 26px);
    color: var(--bone-dim);
  }
  .options {
    list-style: none;
    margin: 0 0 22px;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(760px, 60vw);
  }
  .options.grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
  }
  .options li {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 14px 20px;
    border-radius: 18px;
    background: rgba(12, 22, 44, 0.85);
    border: 2px solid rgba(242, 234, 214, 0.15);
    text-align: left;
    transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), background 0.15s, border-color 0.15s;
  }
  .options li.on {
    transform: scale(1.04);
    background: var(--bone);
    color: var(--ink);
    border-color: var(--candy);
    box-shadow: 0 0 40px rgba(255, 197, 49, 0.45);
  }
  .options li.off {
    opacity: 0.35;
  }
  .oi {
    font-size: clamp(30px, 2.2vw, 46px);
  }
  .ol {
    display: flex;
    flex-direction: column;
    font: 800 clamp(18px, 1.35vw, 28px) / 1.15 var(--ui);
  }
  .ol small {
    font: 500 clamp(14px, 0.95vw, 19px) / 1.3 var(--ui);
    opacity: 0.75;
  }
  /* ─── minigames ─── */
  .present {
    font-size: clamp(160px, 14vw, 300px);
    line-height: 1;
    filter: drop-shadow(0 0 calc(var(--w) * 70px) #ffc531);
  }
  .big.sm {
    font-size: clamp(90px, 8vw, 180px);
  }
  .fuse {
    width: min(700px, 50vw);
    height: 14px;
    margin-top: 16px;
    border-radius: 99px;
    background: rgba(242, 234, 214, 0.15);
    overflow: hidden;
  }
  .fuse div {
    height: 100%;
    background: linear-gradient(90deg, #e01e3c, #ffc531);
  }
  .track {
    position: relative;
    width: min(1100px, 70vw);
    height: clamp(120px, 10vw, 200px);
    border-bottom: 6px dashed rgba(242, 234, 214, 0.4);
    margin-bottom: 10px;
  }
  .deer {
    position: absolute;
    bottom: 0;
    font-size: clamp(90px, 8vw, 170px);
    line-height: 1;
    transform: scaleX(-1);
    transition: left 0.12s ease-out;
  }
  .deer.slip {
    animation: trip 0.45s ease-out;
  }
  @keyframes trip {
    40% {
      transform: scaleX(-1) rotate(-50deg) translateY(10px);
    }
  }
  .flag {
    position: absolute;
    right: -10px;
    bottom: 0;
    font-size: clamp(50px, 4vw, 90px);
  }
  .keys {
    display: flex;
    gap: 30px;
  }
  .keys kbd {
    width: 2.6em;
    height: 2.6em;
    opacity: 0.3;
    transition: opacity 0.08s, transform 0.08s;
  }
  .keys kbd.want {
    opacity: 1;
    transform: scale(1.2);
    box-shadow: 0 0 30px var(--candy);
  }
  .clockface {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 6ch;
    padding: 20px 50px;
    border-radius: 28px;
    background: #0e0a16;
    border: 4px solid rgba(242, 234, 214, 0.25);
    font: 800 clamp(100px, 10vw, 220px) / 1 var(--label);
    font-variant-numeric: tabular-nums;
    color: #ff5a5a;
    text-shadow: 0 0 40px rgba(255, 60, 60, 0.6);
  }
  .clockface > span {
    grid-area: 1 / 1;
  }
  .clockface .hidden {
    color: rgba(242, 234, 214, 0.25);
    text-shadow: none;
  }
  .clockface.hit {
    border-color: var(--slime);
    color: var(--slime);
    text-shadow: 0 0 60px var(--slime);
  }
  .delta {
    font: 800 clamp(30px, 2.6vw, 56px) var(--label);
    color: var(--candy);
    margin: 14px 0 0;
  }
</style>
