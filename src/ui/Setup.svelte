<script lang="ts">
  import { ico } from '../lib/icons'
  import { I, HW, THEME, THEMES, setTheme } from '../lib/theme'
  import { game, lobby, loadSave, clearSave, scene } from '../lib/state.svelte'
  import { startAudio, sfx } from '../lib/audio'
  import { voiceStatus, say } from '../lib/voice.svelte'
  import { spotify } from '../lib/spotify.svelte'
  import { settings, menu, tx, tr } from '../lib/settings.svelte'
  import { runGame } from '../lib/director'
  import { onButton } from '../lib/input'
  import { ranking, clockTime, BOARD, makeTeams } from '../lib/rules'
  import { phones } from '../lib/phones.svelte'
  import { renderSVG } from 'uqr'
  import ScanLine from '@lucide/svelte/icons/scan-line'
  import Maximize2 from '@lucide/svelte/icons/maximize-2'
  import Minimize2 from '@lucide/svelte/icons/minimize-2'
  import { scale, fade } from 'svelte/transition'
  import { onMount } from 'svelte'

  let rounds = $state(8)
  const saved = loadSave()
  let opening = $state(false)
  let resumeAsk = $state(!!saved)

  function fresh() {
    clearSave()
    resumeAsk = false
  }
  // The keyboard works too: on the resume prompt A resumes and B starts over; otherwise A starts once everyone is ready.
  onMount(() => onButton((b) => (resumeAsk ? (b === 'A' ? begin(true) : fresh()) : b === 'A' && canStart && begin(false))))

  const ready = $derived(lobby.players.filter((r) => r.ready && r.name.trim()))
  const named = $derived(ready.length)
  const canStart = $derived(named >= 2 && lobby.players.every((e) => e.ready || phones.online[e.id] === false))
  const vehicles = $derived(Math.ceil(Math.max(2, named) / lobby.crew))
  // ~75 s per vehicle turn, plus a ~45 s minigame everyone plays at once each round.
  const minutes = (r: number) => Math.round((r * (vehicles * 75 + 45)) / 60)
  let bigQr = $state(false)
  const qr = $derived(phones.url ? renderSVG(phones.url, { border: 0, blackColor: '#08101f', whiteColor: '#f6f1e4' }) : '')
  const fmt = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`)

  async function begin(resume: boolean) {
    if (opening) return
    opening = true
    await startAudio()
    if (resume && saved) Object.assign(game, saved)
    else {
      clearSave()
      // The phone's id becomes the player id, so a phone that reconnects finds its player again.
      const players = ready.map((r) => ({
        id: r.id, name: r.name.trim().slice(0, 14), avatar: r.avatar, color: r.color,
        gifts: 10, stars: 0, items: [], sips: 0, shots: 0, bottoms: 0, given: 0, stolen: 0, wins: 0, effects: [],
      }))
      Object.assign(game, {
        players, teams: makeTeams(players, lobby.crew),
        turn: 0, round: 1, rounds, mood: 'night', moodRounds: 0, lastEvent: '', over: false,
        star: 24, piles: Array(BOARD.length).fill(0), wild: 'coin',
      })
    }
    // The gate opens: camera swoop, gong, then the game.
    sfx.whoosh()
    sfx.gong()
    scene.intro = performance.now()
    game.started = true
    say(tx('All aboard.', 'Tous à bord.'))
    setTimeout(runGame, 2600)
  }
</script>

{#if resumeAsk && saved && !opening}
  {@const t = clockTime(saved.round, saved.rounds)}
  <div class="veil" transition:fade={{ duration: 200 }} data-ui></div>
  <div class="resume" data-ui in:scale={{ start: 0.92, duration: 300 }}>
    <p class="kicker">{tx('A game is still running', 'Une partie est en cours')}</p>
    <h2 class="big">{String(t.h).padStart(2, '0')}:{String(t.m).padStart(2, '0')}</h2>
    <p class="sub">{tx(`Round ${saved.round} of ${saved.rounds}`, `Tour ${saved.round} sur ${saved.rounds}`)} · {tx('next up', 'au tour de')} <strong>{saved.players[saved.turn]?.name}</strong></p>
    <ol>
      {#each ranking(saved.players) as p}
        <li style="--c:{p.color}"><span class="dot"></span>{p.name}<b>{p.stars} {@html ico(I.star)} {p.gifts} {@html ico(I.gift)}</b></li>
      {/each}
    </ol>
    <div class="actions">
      <button class="start" onclick={() => begin(true)}><kbd>A</kbd> {tx('Resume', 'Reprendre')}</button>
      <button class="ghost" onclick={fresh}><kbd>B</kbd> {tx('New game', 'Nouvelle partie')}</button>
    </div>
  </div>
{:else if !opening}
  <div class="logo" data-ui>
    <p class="kicker">{tx('A Christmas drinking game · play from your phone', 'Un jeu à boire de Noël · on joue avec son téléphone')}</p>
    {#if HW}
      <h1>{tx('Midnight', 'La Crypte')} <span>{tx('Crypt', 'de Minuit')}</span></h1>
    {:else}
      <h1>{tx('Midnight', 'Le Traîneau')} <span>{tx('Sleigh', 'de Minuit')}</span></h1>
    {/if}
  </div>

  {#if bigQr}<button class="scrim" data-ui tabindex="-1" aria-label={tx('Shrink', 'Réduire')} onclick={() => (bigQr = false)}></button>{/if}
  <!-- A ticket: the whole thing toggles big (for the people at the back of the room) and back. -->
  <button
    class="join"
    class:big={bigQr}
    data-ui
    aria-expanded={bigQr}
    onclick={(e) => ((bigQr = !bigQr), e.currentTarget.blur())}
  >
    {#if qr}<span class="qr">{@html qr}</span>{/if}
    <span class="cap">
      <ScanLine size={bigQr ? 30 : 18} strokeWidth={2.25} />
      <span>{tx('Scan to join', 'Scanne pour rejoindre')}</span>
      <span class="zi">{#if bigQr}<Minimize2 size={bigQr ? 24 : 16} />{:else}<Maximize2 size={16} />{/if}</span>
    </span>
  </button>

  <aside class="card" data-ui>
    <h2>{tx('Theme', 'Thème')}</h2>
    <div class="themes">
      {#each THEMES as th}
        <button class="theme" class:on={THEME === th.id} onclick={() => setTheme(th.id)}>
          <span>{@html ico(th.icon)}</span>{th.name[settings.lang === 'fr' ? 1 : 0]}
        </button>
      {/each}
      <button class="theme soon" disabled><span>{@html ico('✨')}</span>{tx('More soon', 'Bientôt')}</button>
    </div>
    <h2>{tx('Riders per sleigh', 'Joueurs par traîneau')}</h2>
    <div class="crews">
      {#each [1, 2, 3, 4] as n}
        <button class="crew" class:on={lobby.crew === n} onclick={() => (lobby.crew = n)}>{n === 1 ? tx('Solo', 'Solo') : n}</button>
      {/each}
    </div>
    <p class="crewnote">
      {lobby.crew === 1
        ? tx('Everyone drives their own sleigh.', 'Chacun conduit son traîneau.')
        : tx(`Random crews of ${lobby.crew}: ${Math.ceil(Math.max(2, named) / lobby.crew)} sleighs, shared score.`, `Équipes de ${lobby.crew} au hasard : ${Math.ceil(Math.max(2, named) / lobby.crew)} traîneaux, score commun.`)}
    </p>
    <h2>{tx('Until midnight', 'Jusqu\'à minuit')}</h2>
    <div class="clocks">
      {#each [6, 8, 10, 12] as n}
        {@const m = minutes(n)}
        <button class="clock" class:on={rounds === n} onclick={() => (rounds = n)}>
          <svg viewBox="-20 -20 40 40" aria-hidden="true">
            <circle r="18" class="face" />
            <path d="M0 0 L0 -16 A16 16 0 {m / 120 > 0.5 ? 1 : 0} 1 {Math.sin((m / 120) * 2 * Math.PI) * 16} {-Math.cos((m / 120) * 2 * Math.PI) * 16} Z" class="wedge" />
            <line y2="-13" class="hand" transform="rotate({(m / 120) * 360})" />
            <circle r="2" class="pin" />
          </svg>
          <strong>{n} {tx('rounds', 'tours')}</strong>
          <span>~{fmt(m)}</span>
        </button>
      {/each}
    </div>

    <div class="status">
      <span class="pill" class:ok={spotify.ok && spotify.playing} title={spotify.error}>
        {@html ico('♪')} {spotify.track ? spotify.track : tx('No music', 'Pas de musique')}
      </span>
      <span class="pill" class:ok={voiceStatus.state === 'ready'}>
        {@html ico('🗣')} {voiceStatus.state === 'ready' ? tx('Narrator ready', 'Narrateur prêt') : voiceStatus.state === 'loading' ? `${Math.round(voiceStatus.progress * 100)} %` : tx('Browser voice', 'Voix navigateur')}
      </span>
    </div>
    <div class="row">
      <button class="ghost" onclick={() => (menu.open = true)}>{@html ico('⚙')} {tx('Settings', 'Réglages')} <kbd>Esc</kbd></button>
      <button class="ghost" onclick={() => (settings.lang = settings.lang === 'fr' ? 'en' : 'fr')}>{settings.lang === 'fr' ? 'EN' : 'FR'}</button>
    </div>

    <button class="start" disabled={!canStart} onclick={() => begin(false)}>{tx('All aboard', 'Tous à bord')}{named >= 2 ? ` (${named})` : ''}</button>
    {#if named < 2}<p class="need">{tx('At least 2 ready phones', 'Au moins 2 téléphones prêts')}</p>
    {:else if !canStart}<p class="need">{tx('Waiting for everyone to be ready…', 'On attend que tout le monde soit prêt…')}</p>{/if}
  </aside>
{/if}

<style>
  .join {
    position: fixed;
    left: clamp(20px, 3vw, 64px);
    top: clamp(130px, 17vh, 230px);
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: clamp(200px, 14vw, 260px);
    padding: 16px 16px 14px;
    border: 0;
    border-radius: 22px;
    background: #f6f1e4;
    color: #08101f;
    box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.6), 0 2px 0 rgba(0, 0, 0, 0.15);
    cursor: zoom-in;
    transition:
      width 0.45s cubic-bezier(0.16, 1, 0.3, 1),
      left 0.45s cubic-bezier(0.16, 1, 0.3, 1),
      top 0.45s cubic-bezier(0.16, 1, 0.3, 1),
      translate 0.45s cubic-bezier(0.16, 1, 0.3, 1),
      padding 0.45s cubic-bezier(0.16, 1, 0.3, 1),
      rotate 0.2s ease-out;
    rotate: -2deg;
  }
  @media (hover: hover) and (pointer: fine) {
    .join:not(.big):hover {
      rotate: 0deg;
    }
  }
  .join:active {
    scale: 0.98;
  }
  .join.big {
    z-index: 30;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    width: min(72vh, 88vw);
    padding: 28px 28px 22px;
    gap: 20px;
    rotate: 0deg;
    cursor: zoom-out;
  }
  .cap {
    display: flex;
    align-items: center;
    gap: 8px;
    font: 800 15px / 1.1 var(--ui);
    white-space: nowrap;
  }
  .join.big .cap {
    gap: 14px;
    font-size: clamp(24px, 2.4vw, 42px);
  }
  .zi {
    display: flex;
    margin-left: auto;
    opacity: 0.45;
  }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 29;
    border: 0;
    background: rgba(4, 8, 18, 0.72);
    cursor: zoom-out;
  }
  .qr {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  .qr :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .crews {
    display: grid;
    grid-template-columns: 1.6fr 1fr 1fr 1fr;
    gap: 8px;
  }
  .crew {
    padding: 10px 4px;
    border-radius: 14px;
    border: 1px solid rgba(242, 234, 214, 0.12);
    background: rgba(242, 234, 214, 0.03);
    color: var(--bone);
    font: 700 14px var(--label);
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
  }
  .crewnote {
    margin: -8px 0 0;
    font-size: 13px;
    color: var(--bone-dim);
  }
  .crew.on {
    border-color: var(--candy);
    background: color-mix(in oklab, var(--candy) 14%, transparent);
  }
  .themes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 18px;
  }
  .theme {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 4px;
    border-radius: 14px;
    border: 1px solid rgba(242, 234, 214, 0.12);
    background: rgba(242, 234, 214, 0.03);
    color: var(--bone);
    font: 700 13px var(--label);
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, transform 0.12s;
  }
  .theme span {
    font-size: 30px;
  }
  .theme:hover:not(:disabled) {
    transform: translateY(-2px);
  }
  .theme.on {
    border-color: var(--candy);
    background: color-mix(in oklab, var(--candy) 18%, transparent);
  }
  .theme.soon {
    opacity: 0.4;
    cursor: default;
  }
  .logo {
    position: fixed;
    top: clamp(20px, 3vh, 48px);
    left: clamp(20px, 3vw, 64px);
    z-index: 5;
    pointer-events: none;
  }
  .kicker {
    font: 600 13px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.3em;
    color: var(--candy);
    margin: 0 0 6px;
  }
  h1 {
    font: 400 clamp(52px, 5.4vw, 120px) / 0.9 var(--display);
    margin: 0;
    text-shadow: 0 0 40px rgba(255, 31, 75, 0.35), 0 4px 0 #000;
  }
  h1 span {
    color: var(--blood);
  }
  .card {
    position: fixed;
    right: clamp(16px, 2.4vw, 48px);
    top: 50%;
    translate: 0 -50%;
    width: clamp(300px, 22vw, 420px);
    z-index: 5;
    max-height: calc(100vh - 32px);
    overflow: hidden auto;
    padding: 22px;
    border-radius: 22px;
    background: linear-gradient(180deg, rgba(16, 30, 58, 0.92), rgba(9, 17, 33, 0.95));
    border: 1px solid rgba(242, 234, 214, 0.14);
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  h2 {
    margin: 0;
    font: 700 14px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.2em;
    color: var(--bone-dim);
  }
  .clocks {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .clock {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 4px;
    border-radius: 14px;
    border: 1px solid rgba(242, 234, 214, 0.12);
    background: rgba(242, 234, 214, 0.03);
    color: var(--bone);
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, transform 0.12s;
  }
  .clock:hover {
    background: rgba(242, 234, 214, 0.08);
  }
  .clock:active {
    transform: scale(0.96);
  }
  .clock.on {
    border-color: var(--blood);
    background: rgba(255, 31, 75, 0.12);
  }
  .clock svg {
    width: 52px;
    height: 52px;
  }
  .face {
    fill: #efe6d2;
    stroke: #2a0a12;
    stroke-width: 2;
  }
  .wedge {
    fill: rgba(179, 0, 27, 0.55);
  }
  .clock:not(.on) .wedge {
    fill: rgba(42, 10, 18, 0.25);
  }
  .hand {
    stroke: #14060a;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .pin {
    fill: #b3001b;
  }
  .clock strong {
    font: 700 13px var(--label);
  }
  .clock span {
    font-size: 12px;
    color: var(--bone-dim);
  }
  .status {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pill {
    display: block;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(242, 234, 214, 0.06);
    color: var(--bone-dim);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pill.ok {
    color: var(--slime);
    background: rgba(61, 255, 138, 0.08);
  }
  .row {
    display: flex;
    gap: 8px;
  }
  .ghost {
    padding: 9px 14px;
    border-radius: 10px;
    border: 1px solid rgba(242, 234, 214, 0.25);
    background: rgba(242, 234, 214, 0.04);
    color: var(--bone);
    font: 600 14px var(--ui);
    cursor: pointer;
    display: inline-flex;
    gap: 8px;
    align-items: center;
  }
  .ghost:hover {
    background: rgba(242, 234, 214, 0.12);
  }
  kbd {
    font: 600 11px var(--ui);
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(242, 234, 214, 0.15);
  }
  .start {
    padding: 18px;
    border-radius: 16px;
    border: 0;
    background: var(--blood);
    color: #fff;
    font: 400 clamp(26px, 1.9vw, 36px) / 1 var(--display);
    cursor: pointer;
    box-shadow: 0 0 40px rgba(255, 31, 75, 0.45);
    transition: transform 0.12s, opacity 0.2s;
  }
  .start:active {
    transform: scale(0.97);
  }
  .start:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .veil {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(5, 2, 12, 0.6);
    backdrop-filter: blur(4px);
  }
  .resume {
    position: fixed;
    z-index: 41;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    width: min(520px, 90vw);
    padding: 28px;
    border-radius: 24px;
    background: linear-gradient(180deg, #1c1033, #0d0719);
    border: 2px solid rgba(255, 31, 75, 0.5);
    box-shadow: 0 30px 100px rgba(0, 0, 0, 0.6), 0 0 60px rgba(255, 31, 75, 0.2);
    text-align: center;
  }
  .resume .big {
    font: 800 clamp(56px, 5vw, 88px) / 1 var(--label);
    margin: 4px 0;
    letter-spacing: 0;
    color: var(--bone);
    text-transform: none;
  }
  .resume .sub {
    color: var(--bone-dim);
    margin: 0 0 18px;
  }
  .resume ol {
    list-style: none;
    padding: 0;
    margin: 0 0 22px;
    display: grid;
    gap: 6px;
    text-align: left;
  }
  .resume li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 14px;
    border-radius: 10px;
    background: rgba(242, 234, 214, 0.05);
    font: 700 15px var(--label);
  }
  .resume li .dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: 0 0 10px var(--c);
  }
  .resume li b {
    margin-left: auto;
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .actions .start,
  .actions .ghost {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 12px;
  }
  .actions .ghost {
    padding: 14px;
    font-size: 16px;
  }
  .need {
    margin: -8px 0 0;
    text-align: center;
    color: var(--bone-dim);
    font-size: 13px;
  }
</style>
