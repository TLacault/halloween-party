<script lang="ts">
  import { I } from '../lib/theme'
  import { scale, fade } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import { ui, scene, byId, game, crews as hasCrews } from '../lib/state.svelte'
  import { md, splitCard } from './md'
  import { tx, tr } from '../lib/settings.svelte'
  import { BOARD, TILE_INFO, teamOf, teamRanking, teamScore, crew } from '../lib/rules'
  import { ITEMS } from '../lib/content'
  import Games from './Games.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { phones, waitingOn } from '../lib/phones.svelte'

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
  const crews = $derived(game.started && hasCrews())
  const lost = $derived(Object.keys(waitingOn).filter((id) => !phones.online[id] && game.players.some((q) => q.id === id)))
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

{#if lost.length}
  <div class="lost" transition:fade={{ duration: 200 }}>
    📵 {lost.map((id) => byId(id).name).join(', ')} · {tx('phone disconnected. Press Space to answer for them.', 'téléphone déconnecté. Espace pour répondre à sa place.')}
  </div>
{/if}

{#if p}
  {#key p}
    {#if p.kind === 'card'}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="card-wrap">
        <div class="flipper" style="--t:{TONE[p.tone]}; --tilt:{((p.flip ?? 0.5) - 0.5) * 6}deg" out:scale={{ start: 0.9, duration: 160 }}>
        <div class="back" aria-hidden="true">
          {@render corners()}
          <div class="sigil">{I.back}</div>
        </div>
        <article class="card">
          {@render corners()}
          {#if p.sub}<p class="sub">{p.sub}</p>{/if}
          <div class="icon">{p.icon}</div>
          <h1>{p.title}</h1>
          {#if splitCard(p.body, !!p.a).flavor}<p class="flavor">{splitCard(p.body, !!p.a).flavor}</p>{/if}
          <div class="body"><p>{@html md(splitCard(p.body, !!p.a).action)}</p></div>
          {#if p.a}
            <div class="choices">
              <div class="choice">{p.a}</div>
              <div class="choice b">{p.b}</div>
            </div>
          {/if}
          {#if p.who}
            <!-- Who has answered on their phone; then, when it's not secret, what they answered. -->
            <ul class="who-strip">
              {#each p.who as w (w.pid)}
                {@const q = byId(w.pid)}
                <li class:on={w.mark !== ''} style="--c:{q.color}">
                  <span class="wf">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>
                  {#key w.mark}<b in:scale={{ start: 1.8, duration: 300, easing: backOut }}>{w.mark || '…'}</b>{/key}
                </li>
              {/each}
            </ul>
          {/if}
          {#if p.hint}<p class="hint">{p.hint}</p>{/if}
        </article>
        </div>
      </div>
    {:else if p.kind === 'banner'}
      {@const from = teamOf(game, p.player.id).pos}
      {@const toStar = (game.star - from + BOARD.length) % BOARD.length}
      <div class="banner" style="--c:{p.player.color}" in:scale={{ start: 0.8, duration: 380, easing: backOut }} out:fade={{ duration: 150 }}>
        <div class="who">
          <div class="portrait">{#if portraits[p.player.avatar]}<img src={portraits[p.player.avatar]} alt="" />{/if}</div>
          <div>
            <p class="your">{hasCrews() ? tx('at the reins', 'aux rênes') : tx('your turn', 'à toi')} · {p.player.stars} {I.star} · {p.player.gifts} {I.gift}{#if p.player.items.length} · {p.player.items.map((k) => ITEMS[k].icon).join(' ')}{/if}</p>
            <h1>{p.player.name}</h1>
          </div>
        </div>
        <div class="road">
          {#each Array(12) as _, k}
            {@const i = (from + k + 1) % BOARD.length}
            {@const info = TILE_INFO[BOARD[i]]}
            <div class="rt" class:star={i === game.star} style="--tc:{info.color}">
              <span class="rn">{k + 1}</span>
              <span class="ri">{info.icon}</span>
              <span class="rp">{i === game.star ? I.star : game.piles[i] > 0 ? `${I.gift}${game.piles[i]}` : game.piles[i] < 0 ? I.coal : ''}</span>
            </div>
          {/each}
          {#if toStar > 12}<div class="far">{I.star} {tx(`in ${toStar}`, `dans ${toStar}`)}</div>{/if}
        </div>
        <p class="hint">📱 {p.player.name} {tx('chooses on their phone', 'choisit sur son téléphone')}</p>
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
        <p class="your">{tx('midnight · Kramptus has counted', 'minuit · Kramptus a compté')}</p>
        {#if crews}
          {@const teams = teamRanking(game)}
          <h1>{teams[0].name} {tx('rule the sleigh', 'règnent sur le traîneau')}</h1>
          <ol>
            {#each teams as t, i}
              {@const sc = teamScore(game, t)}
              <li style="--c:{t.color}">
                <span class="pos">{i === 0 ? '👑' : i === teams.length - 1 ? '🪨' : i + 1}</span>
                <span class="nm">{t.name}</span>
                <span class="st">{crew(game, t).map((q) => `🍺 ${q.sips + q.shots * 3}`).join(' · ')}</span>
                <span class="sl">{sc.stars} {I.star} · {sc.gifts} {I.gift}</span>
              </li>
            {/each}
          </ol>
        {:else}
        <h1>{p.ranking[0].name} {tx('rules the sleigh', 'règne sur le traîneau')}</h1>
        <ol>
          {#each p.ranking as q, i}
            <li style="--c:{q.color}">
              <span class="pos">{i === 0 ? '👑' : i === p.ranking.length - 1 ? '🪨' : i + 1}</span>
              <span class="nm">{q.name}</span>
              <span class="st">🍺 {q.sips} · 🥃 {q.shots} · 🍻 {q.bottoms}</span>
              <span class="sl">{q.stars} {I.star} · {q.gifts} {I.gift}</span>
            </li>
          {/each}
        </ol>
        {/if}
        <p class="hint">{tx('Click twice for a new game', 'Clique deux fois pour une nouvelle partie')}</p>
      </div>
    {:else}
      <Games panel={p} {now} />
    {/if}
  {/key}
{/if}

<style>
  .who-strip {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
  }
  .who-strip li {
    display: grid;
    justify-items: center;
    gap: 4px;
    opacity: 0.45;
    transition: opacity 0.2s;
  }
  .who-strip li.on {
    opacity: 1;
  }
  .wf {
    width: clamp(40px, 3vw, 58px);
    aspect-ratio: 1;
    border-radius: 14px;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 30%, var(--ink));
    box-shadow: 0 0 0 2px color-mix(in oklab, var(--c) 60%, transparent);
  }
  .who-strip li.on .wf {
    box-shadow: 0 0 0 3px var(--c);
  }
  .wf img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .who-strip b {
    font: 800 clamp(14px, 1vw, 20px) var(--label);
    line-height: 1;
  }
  .lost {
    position: fixed;
    z-index: 60;
    left: 50%;
    bottom: 24px;
    translate: -50% 0;
    padding: 12px 22px;
    border-radius: 999px;
    background: var(--blood);
    color: #fff;
    font: 700 clamp(14px, 1vw, 19px) var(--label);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  }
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
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--ink) 35%, transparent), color-mix(in oklab, var(--ink) 80%, transparent));
    pointer-events: none;
  }
  .scrim.light {
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--ink) 0%, transparent), color-mix(in oklab, var(--ink) 55%, transparent));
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
    width: min(600px, 34vw);
    min-height: min(52vh, 560px);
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
    font-size: clamp(56px, min(7vw, 12vh), 150px);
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
    font: 400 clamp(30px, min(3.2vw, 7vh), 72px) / 0.95 var(--display);
    margin: 12px 0 16px;
    color: var(--bone);
    text-wrap: balance;
  }
  .flavor {
    margin: 0 0 14px;
    font-size: clamp(14px, 1vw, 20px);
    font-style: italic;
    color: var(--bone-dim);
    text-wrap: balance;
  }
  .body {
    font: 600 clamp(20px, min(1.8vw, 3.6vh), 40px) / 1.25 var(--label);
    color: var(--bone);
    flex: 1;
    display: grid;
    place-items: center;
    text-wrap: balance;
  }
  .body p {
    margin: 0;
  }
  .body :global(strong) {
    color: var(--t);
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
    background: radial-gradient(circle at 50% 35%, color-mix(in oklab, var(--c) 70%, #fff 10%), color-mix(in oklab, var(--c) 30%, var(--ink)));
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
  .road {
    position: relative;
    display: flex;
    justify-content: center;
    gap: 6px;
    margin: 0 0 18px;
  }
  .rt {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: clamp(54px, 4.2vw, 84px);
    padding: 6px 0 8px;
    border-radius: 12px;
    background: color-mix(in oklab, var(--tc) 22%, var(--ink) 85%);
    border-bottom: 4px solid var(--tc);
  }
  .rt.star {
    box-shadow: 0 0 0 2px #ffd23f, 0 0 26px #ffd23f;
  }
  .rn {
    font: 800 clamp(12px, 0.8vw, 16px) var(--label);
    color: var(--bone-dim);
  }
  .ri {
    font-size: clamp(22px, 1.8vw, 36px);
    line-height: 1;
  }
  .rp {
    min-height: 1.3em;
    font: 800 clamp(13px, 0.95vw, 19px) var(--label);
    color: #ffd23f;
  }
  .far {
    position: absolute;
    right: -6.5em;
    top: 50%;
    translate: 0 -50%;
    font: 800 clamp(14px, 1vw, 20px) var(--label);
    color: #ffd23f;
    white-space: nowrap;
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
    background: color-mix(in oklab, var(--ink) 85%, transparent);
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
    grid-template-columns: 60px 1fr auto auto;
    align-items: center;
    gap: 16px;
    padding: 14px 22px;
    border-radius: 16px;
    background: rgba(12, 22, 44, 0.85);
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
