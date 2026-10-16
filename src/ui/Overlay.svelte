<script lang="ts">
  import { scale, fade } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import { ui, scene, byId } from '../lib/state.svelte'
  import { md } from './md'
  import { tx } from '../lib/settings.svelte'
  import Games from './Games.svelte'
  import { portraits } from '../scene/portraits.svelte'

  const TONE = { good: '#ffb000', bad: '#ff1f4b', scary: '#a35cff', party: '#3dff8a', neutral: '#00e5ff' }

  let now = $state(performance.now())
  $effect(() => {
    let raf = 0
    const loop = () => ((now = performance.now()), (raf = requestAnimationFrame(loop)))
    loop()
    return () => cancelAnimationFrame(raf)
  })

  let flash = $state(false)
  let lastScare = scene.scare
  $effect(() => {
    if (scene.scare !== lastScare) {
      lastScare = scene.scare
      flash = true
      setTimeout(() => (flash = false), 450)
    }
  })

  const p = $derived(ui.panel)
</script>

{#snippet corners()}
  {#each ['tl', 'tr', 'bl', 'br'] as c}
    <svg class="corner {c}" viewBox="0 0 60 60" aria-hidden="true">
      <path d="M5 58 V22 Q5 5 22 5 H58" fill="none" stroke="currentColor" stroke-width="2.5" />
      <path d="M13 58 V27 Q13 13 27 13 H58" fill="none" stroke="currentColor" stroke-width="1" opacity="0.55" />
      <path d="M22 22 Q35 23 37 37 Q23 35 22 22 Z" fill="currentColor" opacity="0.75" />
      <circle cx="22" cy="22" r="3.5" fill="currentColor" />
      <circle cx="44" cy="5" r="2" fill="currentColor" />
      <circle cx="5" cy="44" r="2" fill="currentColor" />
    </svg>
  {/each}
{/snippet}

{#if flash}<div class="flash" out:fade={{ duration: 400 }}></div>{/if}

{#if p}
  {#key p}
    {#if p.kind === 'card'}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="card-wrap">
        <div class="flipper" style="--t:{TONE[p.tone]}; --tilt:{((p.flip ?? 0.5) - 0.5) * 6}deg" out:scale={{ start: 0.9, duration: 160 }}>
        <div class="back" aria-hidden="true">
          {@render corners()}
          <div class="sigil">💀</div>
        </div>
        <article class="card">
          {@render corners()}
          {#if p.sub}<p class="sub">{p.sub}</p>{/if}
          <div class="icon">{p.icon}</div>
          <h1>{p.title}</h1>
          <p class="body">{@html md(p.body)}</p>
          {#if p.a}
            <div class="choices">
              <div class="choice"><kbd>A</kbd>{p.a}</div>
              <div class="choice b"><kbd>B</kbd>{p.b}</div>
            </div>
          {:else}
            <p class="hint">{tx('Press any button', 'Appuie sur un bouton')}</p>
          {/if}
        </article>
        </div>
      </div>
    {:else if p.kind === 'banner'}
      <div class="banner" style="--c:{p.player.color}" in:scale={{ start: 0.8, duration: 380, easing: backOut }} out:fade={{ duration: 150 }}>
        <div class="who">
          <div class="portrait">{#if portraits[p.player.avatar]}<img src={portraits[p.player.avatar]} alt="" />{/if}</div>
          <div>
            <p class="your">{tx('your turn', 'à toi de jouer')}</p>
            <h1>{p.player.name}</h1>
          </div>
        </div>
        <div class="choices">
          <div class="choice"><kbd>A</kbd>{tx('Roll the bone', 'Lancer l\'os')}</div>
          <div class="choice b"><kbd>B</kbd>{tx('Risky roll · 2 dice, a 1 = shot', 'Lancer risqué · 2 dés, un 1 = shot')}</div>
        </div>
      </div>
    {:else if p.kind === 'pick'}
      <div class="scrim light" transition:fade={{ duration: 150 }}></div>
      <div class="pick" in:scale={{ start: 0.85, duration: 300, easing: backOut }} out:fade={{ duration: 120 }}>
        <div class="icon sm">{p.icon}</div>
        <h1>{p.title}</h1>
        <p class="body">{@html md(p.body)}</p>
        <div class="people">
          {#each p.ids as id, i}
            {@const q = byId(id)}
            <div class="person" class:on={i === p.index} style="--c:{q.color}">{q.name}</div>
          {/each}
        </div>
        {#if !p.auto}
        <div class="choices">
          <div class="choice b"><kbd>B</kbd>{tx('Next', 'Suivant')}</div>
          <div class="choice"><kbd>A</kbd>{tx('Choose', 'Choisir')}</div>
        </div>
        {/if}
      </div>
    {:else if p.kind === 'timer'}
      {@const left = Math.max(0, p.seconds - (now - p.start) / 1000)}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="timer" in:scale={{ start: 0.6, duration: 300, easing: backOut }} out:fade={{ duration: 150 }}>
        <div class="icon">{p.icon}</div>
        <h1>{p.title}</h1>
        <p class="body">{@html md(p.body)}</p>
        <div class="count">{Math.ceil(left)}</div>
        <div class="fuse"><div style="width:{(left / p.seconds) * 100}%"></div></div>
      </div>
    {:else if p.kind === 'final'}
      <div class="scrim" transition:fade={{ duration: 300 }}></div>
      <div class="final" in:scale={{ start: 0.8, duration: 600, easing: backOut }}>
        <p class="your">{tx('midnight · the dead have counted', 'minuit · les morts ont compté')}</p>
        <h1>{p.ranking[0].name} {tx('rules the crypt', 'règne sur la crypte')}</h1>
        <ol>
          {#each p.ranking as q, i}
            <li style="--c:{q.color}">
              <span class="pos">{i === 0 ? '👑' : i === p.ranking.length - 1 ? '⚰️' : i + 1}</span>
              <span class="nm">{q.name}</span>
              <span class="st">🍺 {q.sips} · 🥃 {q.shots} · 🍻 {q.bottoms}</span>
              <span class="sl">{q.souls}</span>
            </li>
          {/each}
        </ol>
        <p class="hint">{tx('Press twice for a new game', 'Appuie deux fois pour une nouvelle partie')}</p>
      </div>
    {:else}
      <Games panel={p} {now} />
    {/if}
  {/key}
{/if}

<style>
  .flash {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: radial-gradient(circle, #fff 0%, #ff1f4b 60%, #000 100%);
    mix-blend-mode: screen;
    animation: strobe 0.45s steps(3) forwards;
  }
  @keyframes strobe {
    50% {
      opacity: 0.2;
    }
  }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: radial-gradient(ellipse at center, rgba(11, 6, 24, 0.35), rgba(11, 6, 24, 0.8));
    pointer-events: none;
  }
  .scrim.light {
    background: radial-gradient(ellipse at center, rgba(11, 6, 24, 0), rgba(11, 6, 24, 0.55));
  }
  .card-wrap {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    z-index: 20;
    pointer-events: none;
    perspective: 1400px;
  }
  /* The card arrives face down and turns over. */
  .flipper {
    position: relative;
    transform-style: preserve-3d;
    animation: deal 0.75s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  @keyframes deal {
    from {
      transform: translateY(60px) rotateY(180deg) rotateZ(-8deg) scale(0.7);
    }
    to {
      transform: rotateY(0) rotateZ(var(--tilt)) scale(1);
    }
  }
  .card,
  .back {
    backface-visibility: hidden;
  }
  .back {
    position: absolute;
    inset: 0;
    transform: rotateY(180deg);
    border-radius: 28px;
    border: 3px solid var(--t);
    background:
      repeating-linear-gradient(45deg, color-mix(in oklab, var(--t) 18%, transparent) 0 2px, transparent 2px 16px),
      repeating-linear-gradient(-45deg, color-mix(in oklab, var(--t) 18%, transparent) 0 2px, transparent 2px 16px),
      radial-gradient(circle, #2a1650, #0d0719 70%);
    color: var(--t);
    display: grid;
    place-items: center;
  }
  .sigil {
    font-size: clamp(90px, 8vw, 170px);
    filter: drop-shadow(0 0 30px var(--t));
  }
  .corner {
    position: absolute;
    width: clamp(44px, 3.6vw, 70px);
    color: var(--t);
    pointer-events: none;
  }
  .corner.tl {
    top: 10px;
    left: 10px;
  }
  .corner.tr {
    top: 10px;
    right: 10px;
    transform: scaleX(-1);
  }
  .corner.bl {
    bottom: 10px;
    left: 10px;
    transform: scaleY(-1);
  }
  .corner.br {
    bottom: 10px;
    right: 10px;
    transform: scale(-1, -1);
  }
  .card {
    position: relative;
    width: min(620px, 36vw);
    min-height: min(70vh, 760px);
    padding: clamp(28px, 2.5vw, 52px);
    border-radius: 28px;
    background:
      radial-gradient(ellipse at 50% 0%, color-mix(in oklab, var(--t) 35%, transparent), transparent 60%),
      linear-gradient(180deg, #1c1033, #0d0719);
    border: 3px solid var(--t);
    outline: 1px solid color-mix(in oklab, var(--t) 40%, transparent);
    outline-offset: -14px;
    box-shadow: 0 0 80px color-mix(in oklab, var(--t) 45%, transparent), 0 30px 80px rgba(0, 0, 0, 0.6);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .sub {
    text-transform: uppercase;
    letter-spacing: 0.25em;
    font: 700 clamp(11px, 0.8vw, 15px) var(--label);
    color: var(--t);
    margin: 0 0 8px;
  }
  .icon {
    font-size: clamp(80px, 7vw, 150px);
    line-height: 1.1;
    filter: drop-shadow(0 0 30px color-mix(in oklab, var(--t, #fff) 60%, transparent));
    animation: bob 3s ease-in-out infinite;
  }
  .icon.sm {
    font-size: clamp(56px, 4vw, 90px);
  }
  @keyframes bob {
    50% {
      transform: translateY(-8px) rotate(-3deg);
    }
  }
  h1 {
    font: 400 clamp(38px, 3.2vw, 72px) / 0.95 var(--display);
    margin: 12px 0 16px;
    color: var(--bone);
    text-wrap: balance;
  }
  .body {
    font-size: clamp(20px, 1.55vw, 34px);
    line-height: 1.35;
    color: #e6dcc6;
    margin: 0;
    flex: 1;
    text-wrap: pretty;
  }
  .hint {
    margin: 24px 0 0;
    color: var(--bone-dim);
    font-size: clamp(14px, 0.95vw, 18px);
    letter-spacing: 0.15em;
    text-transform: uppercase;
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.4;
    }
  }
  .choices {
    display: flex;
    gap: 14px;
    margin-top: 28px;
    flex-wrap: wrap;
    justify-content: center;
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
  kbd {
    display: grid;
    place-items: center;
    width: 1.7em;
    height: 1.7em;
    border-radius: 10px;
    background: var(--ink);
    color: var(--bone);
    font: 800 0.85em var(--label);
  }
  .choice.b kbd {
    background: var(--bone);
    color: var(--ink);
  }
  .banner {
    position: fixed;
    left: 50%;
    bottom: 7vh;
    transform: translateX(-50%);
    z-index: 20;
    text-align: center;
    pointer-events: none;
  }
  .banner .your,
  .final .your {
    text-transform: uppercase;
    letter-spacing: 0.4em;
    font-family: var(--label);
    font-weight: 700;
    color: var(--bone-dim);
    margin: 0;
    font-size: clamp(14px, 1vw, 20px);
  }
  .banner .who {
    display: flex;
    align-items: center;
    gap: clamp(16px, 1.6vw, 32px);
    justify-content: center;
    text-align: left;
    margin-bottom: 14px;
  }
  .portrait {
    width: clamp(110px, 9vw, 190px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 35%, color-mix(in oklab, var(--c) 70%, #fff 10%), color-mix(in oklab, var(--c) 30%, #0b0618));
    box-shadow: 0 0 0 5px var(--c), 0 0 60px var(--c);
    animation: pop 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
    flex-shrink: 0;
  }
  .portrait img {
    width: 100%;
    height: 100%;
    border-radius: 50%;
  }
  @keyframes pop {
    from {
      transform: scale(0.4) rotate(-20deg);
      opacity: 0;
    }
  }
  .banner h1 {
    font-size: clamp(72px, 7vw, 160px);
    color: var(--c);
    margin: 0;
    text-shadow: 0 0 60px var(--c), 0 6px 0 #000;
  }
  .banner .choices {
    margin-top: 0;
  }
  .pick,
  .timer {
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: 20;
    text-align: center;
    width: min(1100px, 60vw);
    pointer-events: none;
  }
  .pick {
    top: auto;
    bottom: 5vh;
    transform: translateX(-50%);
  }
  .pick h1 {
    margin: 4px 0 8px;
  }
  .people {
    display: flex;
    gap: 12px;
    justify-content: center;
    flex-wrap: wrap;
    margin-top: 24px;
  }
  .person {
    padding: 14px 26px;
    border-radius: 16px;
    border: 3px solid var(--c);
    background: rgba(11, 6, 24, 0.85);
    font: 700 clamp(18px, 1.4vw, 30px) var(--label);
    opacity: 0.55;
    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.15s, background 0.15s;
  }
  .person.on {
    opacity: 1;
    transform: scale(1.18) translateY(-6px);
    background: var(--c);
    color: var(--ink);
    box-shadow: 0 0 40px var(--c);
  }
  .count {
    font: 800 clamp(120px, 12vw, 280px) / 1 var(--label);
    color: var(--blood);
    text-shadow: 0 0 60px var(--blood);
  }
  .fuse {
    height: 14px;
    border-radius: 7px;
    background: rgba(242, 234, 214, 0.1);
    overflow: hidden;
    width: 60%;
    margin: 0 auto;
  }
  .fuse div {
    height: 100%;
    background: linear-gradient(90deg, var(--blood), var(--candy));
  }
  .final {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }
  .final h1 {
    font-size: clamp(56px, 5vw, 120px);
    color: var(--candy);
    text-shadow: 0 0 50px var(--candy);
  }
  .final ol {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 10px;
    width: min(900px, 55vw);
  }
  .final li {
    display: grid;
    grid-template-columns: 60px 1fr auto 100px;
    align-items: center;
    gap: 16px;
    padding: 14px 22px;
    border-radius: 16px;
    background: rgba(22, 12, 42, 0.85);
    font-size: clamp(18px, 1.4vw, 28px);
  }
  .final li:first-child {
    transform: scale(1.06);
    box-shadow: 0 0 40px color-mix(in oklab, var(--c) 50%, transparent);
  }
  .pos {
    display: grid;
    place-items: center;
    width: 1.9em;
    height: 1.9em;
    border-radius: 50%;
    background: var(--c);
    color: var(--ink);
    font-size: 1.2em;
    font-weight: 800;
  }
  .nm {
    font-weight: 800;
  }
  .st {
    color: var(--bone-dim);
  }
  .sl {
    font: 800 1.4em var(--label);
    text-align: right;
  }
</style>
