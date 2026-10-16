<script lang="ts">
  import { scale, fade } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import { ui, scene, byId } from '../lib/state.svelte'
  import { md } from './md'
  import { tx } from '../lib/settings.svelte'
  import Games from './Games.svelte'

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

{#if flash}<div class="flash" out:fade={{ duration: 400 }}></div>{/if}

{#if p}
  {#key p}
    {#if p.kind === 'card'}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="card-wrap">
        <article class="card" style="--t:{TONE[p.tone]}; --tilt:{((p.flip ?? 0.5) - 0.5) * 6}deg" in:scale={{ start: 0.6, duration: 420, easing: backOut }} out:scale={{ start: 0.9, duration: 160 }}>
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
    {:else if p.kind === 'banner'}
      <div class="banner" style="--c:{p.player.color}" in:scale={{ start: 0.8, duration: 380, easing: backOut }} out:fade={{ duration: 150 }}>
        <p class="your">{tx('your turn', 'à toi de jouer')}</p>
        <h1>{p.player.name}</h1>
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
        <div class="choices">
          <div class="choice b"><kbd>B</kbd>{tx('Next', 'Suivant')}</div>
          <div class="choice"><kbd>A</kbd>{tx('Choose', 'Choisir')}</div>
        </div>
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
  .card {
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
    transform: rotate(var(--tilt));
  }
  .sub {
    text-transform: uppercase;
    letter-spacing: 0.25em;
    font-size: clamp(12px, 0.85vw, 16px);
    color: var(--t);
    margin: 0 0 8px;
    font-weight: 800;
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
    font: 400 1em var(--display);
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
    font-weight: 800;
    color: var(--bone-dim);
    margin: 0;
    font-size: clamp(14px, 1vw, 20px);
  }
  .banner h1 {
    font-size: clamp(72px, 7vw, 160px);
    color: var(--c);
    margin: 0 0 8px;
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
    font: 800 clamp(20px, 1.6vw, 34px) var(--ui);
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
    font: 400 clamp(140px, 14vw, 320px) / 1 var(--display);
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
    font: 400 1.6em var(--display);
    text-align: right;
  }
</style>
