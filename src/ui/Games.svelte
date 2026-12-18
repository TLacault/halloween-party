<script lang="ts">
  import { ico } from '../lib/icons'
  import { HW } from '../lib/theme'
  import { scale, fade } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import type { Panel } from '../lib/state.svelte'
  import { byId } from '../lib/state.svelte'
  import { flip } from 'svelte/animate'
  import { seeded } from '../scene/models'
  import { tx } from '../lib/settings.svelte'
  import { md } from './md'
  import { portraits } from '../scene/portraits.svelte'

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

{#if p.kind !== 'rng'}
  <div class="scrim" class:light={p.kind === 'hits'} transition:fade={{ duration: 150 }}></div>
{/if}

{#if p.kind === 'hotskull'}
  {@const left = Math.max(0, p.fuse - (now - p.start))}
  {@const heat = 1 - left / p.fuse}
  {@const holder = byId(p.holder)}
  <div class="game" in:scale={{ start: 0.85, duration: 300, easing: backOut }}>
    <p class="sub">{@html ico(p.title)} · {tx('say one, then pass it on your phone', 'dis-en un, puis passe-la sur ton téléphone')}</p>
    <h1 class="cat">{p.category}</h1>
    {#if p.boom}
      <div class="skull boom" in:scale={{ start: 0.3, duration: 400 }}>{@html ico('💥')}</div>
    {:else}
      <div class="skull" style="--heat:{heat}; animation-duration:{Math.max(0.05, 0.5 - heat * 0.45)}s">{@html ico('💣')}</div>
    {/if}
    {#key holder.id}<div class="holder" style="--c:{holder.color}" in:scale={{ start: 1.4, duration: 220 }}>{holder.name}</div>{/key}
  </div>
{:else if p.kind === 'bats'}
  {#if p.reveal}
    <div class="game" in:scale={{ start: 0.5, duration: 500, easing: backOut }}>
      <p class="sub">{tx('There were', 'Il y en avait')}</p>
      <div class="big">{p.count}</div>
      <h1>{tx('reindeer', 'rennes')}</h1>
    </div>
  {:else}
    <div class="bats">
      {#each batPaths as b}
        {@const t = (now - p.start - b.delay) / b.dur}
        {#if t > 0 && t < 1}
          <span
            class="bat"
            style="left:{(b.fromLeft ? t : 1 - t) * 110 - 5}vw; top:{b.y0 + (b.y1 - b.y0) * t + Math.sin(t * 12 + b.wob) * 4}vh; font-size:{b.size}px; transform:scaleX({b.fromLeft ? -1 : 1})">{@html ico('🦌')}</span>
        {/if}
      {/each}
    </div>
  {/if}
{:else if p.kind === 'rng'}
  <!-- The object itself is 3D on the altar: only the label and the result here. -->
  <div class="rng-top" in:fade={{ duration: 200 }}>{@html ico(p.title || p.who)}</div>
  {#if p.done}
    <div class="rng-out" in:scale={{ start: 1.4, duration: 280, easing: backOut }}>{@html ico(p.outcome)}</div>
  {/if}
{:else if p.kind === 'hits'}
  <div class="game hits" in:scale={{ start: 0.85, duration: 280, easing: backOut }} out:fade={{ duration: 150 }}>
    {#if p.title}
      <div class="htitle">{#if p.icon}<span>{@html ico(p.icon)}</span>{/if}{@html ico(p.title)}</div>
    {/if}
    {#each p.items as h, i}
      {@const q = byId(h.pid)}
      <div class="hit {h.tone}" style="--c:{q.color}; animation-delay:{i * 90}ms">
        <span class="hface">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>
        <span class="hname">{q.name}</span>
        <span class="hwhat"><i>{@html ico(h.icon)}</i>{@html ico(h.text)}</span>
      </div>
    {/each}
  </div>
{:else if p.kind === 'menu'}
  <div class="game menu" in:scale={{ start: 0.9, duration: 260, easing: backOut }}>
    <div class="micon">{@html ico(p.icon)}</div>
    <h1 class="mtitle">{@html ico(p.title)}</h1>
    <p class="mbody">{@html md(p.body)}</p>
    <ol class="options" class:grid={p.options.length > 6}>
      {#each p.options as o, i}
        <li class:on={i === p.index} class:off={o.off}>
          <span class="oi">{@html ico(o.icon)}</span>
          <span class="ol">{@html ico(o.label)}{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}</span>
        </li>
      {/each}
    </ol>
  </div>
{:else if p.kind === 'live'}
  <!-- A minigame running on every phone at once: the screen is the stands. -->
  {@const count = Math.ceil((p.start - now) / 1000)}
  {@const top = Math.max(1, ...p.rows.map((r) => r.progress))}
  {@const rows = p.done ? [...p.rows].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) : p.rows}
  <div class="game" in:scale={{ start: 0.9, duration: 300, easing: backOut }}>
    <p class="sub">{@html ico(p.icon)} {@html ico(p.title)}</p>
    {#if count > 0}
      <p class="rules">{@html md(p.text)}</p>
      {#key count}<div class="big count" in:scale={{ start: 1.8, duration: 400 }}>{count}</div>{/key}
      <p class="hint">{@html ico('📱')} {tx('On your phones!', 'Sur vos téléphones !')}</p>
    {:else}
      <ol class="lanes" class:many={p.rows.length > 6}>
        {#each rows as r (r.pid)}
          {@const q = byId(r.pid)}
          <li class="lane" class:done={r.done} style="--c:{q.color}" animate:flip={{ duration: 400 }}>
            <span class="lrank">{@html ico(p.done ? (r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank) : '')}</span>
            <span class="hface">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>
            <span class="lname">{q.name}</span>
            <span class="lbar"><i style="transform:scaleX({r.progress / top})"></i></span>
            <span class="lval">{@html ico(r.label || (r.done ? '' : '…'))}</span>
          </li>
        {/each}
      </ol>
    {/if}
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--ink) 40%, transparent), color-mix(in oklab, var(--ink) 85%, transparent));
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
  .results {
    display: flex;
    gap: 24px;
    margin-top: 16px;
    font-size: clamp(18px, 1.3vw, 26px);
    color: var(--bone-dim);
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
  .choice.b {
    background: transparent;
    color: var(--bone);
    border: 2px solid rgba(242, 234, 214, 0.5);
  }
  /* ─── randomizers (the objects are 3D) ─── */
  .rules {
    font-size: clamp(20px, 1.6vw, 30px);
    max-width: 34ch;
    margin: 8px auto 0;
    line-height: 1.35;
  }
  .count {
    margin: 10px 0;
  }
  .lanes {
    width: min(1100px, 58vw);
    list-style: none;
    margin: 18px 0 0;
    padding: 0;
    display: grid;
    gap: 10px;
    text-align: left;
  }
  .lanes.many {
    grid-template-columns: 1fr 1fr;
    column-gap: 22px;
  }
  .lane {
    display: grid;
    grid-template-columns: 2.2em auto minmax(5em, 9em) 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 8px 14px 8px 8px;
    border-radius: 16px;
    background: color-mix(in oklab, var(--c) 14%, rgba(8, 16, 31, 0.7));
    box-shadow: inset 4px 0 0 var(--c);
    font: 700 clamp(15px, 1.15vw, 22px) var(--label);
  }
  .lane.done {
    background: color-mix(in oklab, var(--c) 26%, rgba(8, 16, 31, 0.8));
  }
  .lrank {
    text-align: center;
    font-size: 1.3em;
  }
  .lname {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .lbar {
    height: 14px;
    border-radius: 999px;
    background: rgba(242, 234, 214, 0.08);
    overflow: hidden;
  }
  .lbar i {
    display: block;
    height: 100%;
    background: var(--c);
    transform-origin: left;
    transition: transform 0.2s ease-out;
    box-shadow: 0 0 14px var(--c);
  }
  .lval {
    min-width: 4.5em;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .rng-top {
    position: fixed;
    top: 6vh;
    left: 50%;
    translate: -50% 0;
    z-index: 20;
    font: 800 clamp(18px, 1.4vw, 30px) var(--label);
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--candy);
    text-shadow: 0 2px 0 #000, 0 0 20px rgba(0, 0, 0, 0.8);
    pointer-events: none;
  }
  .rng-out {
    position: fixed;
    bottom: 9vh;
    left: 50%;
    translate: -50% 0;
    z-index: 20;
    padding: 18px 40px;
    border-radius: 22px;
    background: var(--bone);
    color: var(--ink);
    font: 800 clamp(30px, 2.6vw, 56px) / 1.1 var(--label);
    white-space: nowrap;
    box-shadow: 0 0 60px rgba(255, 197, 49, 0.55), 0 20px 40px rgba(0, 0, 0, 0.5);
    pointer-events: none;
  }
  /* ─── what just happened ─── */
  .scrim.light {
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--ink) 55%, transparent), color-mix(in oklab, var(--ink) 75%, transparent));
  }
  .hits {
    gap: 14px;
  }
  .htitle {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 10px;
    font: 400 clamp(44px, 4vw, 90px) / 1 var(--display);
    color: var(--bone);
    text-shadow: 0 4px 0 #000;
  }
  .hit {
    display: grid;
    grid-template-columns: auto auto auto;
    align-items: center;
    gap: 22px;
    padding: 12px 34px 12px 12px;
    border-radius: 999px;
    background: color-mix(in oklab, var(--ink) 92%, transparent);
    box-shadow: 0 0 0 3px var(--c), 0 16px 40px rgba(0, 0, 0, 0.5);
    animation: slam 0.42s cubic-bezier(0.2, 1.6, 0.4, 1) both;
  }
  @keyframes slam {
    from {
      transform: scale(1.6);
      opacity: 0;
    }
  }
  .hface {
    width: clamp(64px, 5vw, 104px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: color-mix(in oklab, var(--c) 45%, var(--ink));
    box-shadow: 0 0 0 4px var(--c);
    overflow: hidden;
  }
  .hface img {
    width: 100%;
    height: 100%;
  }
  .hname {
    font: 800 clamp(30px, 2.6vw, 58px) / 1 var(--label);
    color: var(--c);
    text-transform: uppercase;
  }
  .hwhat {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 24px;
    border-radius: 999px;
    font: 800 clamp(28px, 2.4vw, 54px) / 1 var(--label);
    background: var(--bone);
    color: var(--ink);
  }
  .hwhat i {
    font-style: normal;
  }
  .hit.drink .hwhat {
    background: #ffc531;
    box-shadow: 0 0 40px rgba(255, 197, 49, 0.7);
    animation: wobble 0.9s ease-in-out 0.4s 2;
  }
  .hit.loss .hwhat {
    background: var(--blood);
    color: #fff;
  }
  .hit.gain .hwhat {
    background: var(--slime);
  }
  .hit.block .hwhat {
    background: #5cc8ff;
  }
  @keyframes wobble {
    25% {
      transform: rotate(-4deg) scale(1.06);
    }
    75% {
      transform: rotate(4deg) scale(1.06);
    }
  }
  .ptxt {
    margin: 10px 0 0;
    font: 700 clamp(18px, 1.3vw, 28px) var(--label);
    text-transform: uppercase;
    letter-spacing: 0.25em;
    color: var(--bone-dim);
  }
  .pname {
    color: var(--c);
    margin: 0 0 10px;
    font-size: clamp(80px, 8vw, 180px);
    text-shadow: 0 0 60px var(--c), 0 6px 0 #000;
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
