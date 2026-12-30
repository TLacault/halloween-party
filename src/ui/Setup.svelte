<script lang="ts">
  import { ico } from '../lib/icons'
  import { I, HW, DISCO, THEME, THEMES, setTheme } from '../lib/theme'
  import { game, lobby, loadSave, clearSave, scene } from '../lib/state.svelte'
  import { startAudio, sfx } from '../lib/audio'
  import { settings, menu, tx } from '../lib/settings.svelte'
  import { runGame } from '../lib/director'
  import { runTutorial } from '../lib/tutorial'
  import { onButton } from '../lib/input'
  import { ranking, BOARD, LOOP, makeTeams, placeStars, scatterPiles } from '../lib/rules'
  import { admin } from '../lib/admin.svelte'
  import { phones } from '../lib/phones.svelte'
  import { renderSVG } from 'uqr'
  import { portraits } from '../scene/portraits.svelte'
  import { scale } from 'svelte/transition'
  import { onMount } from 'svelte'

  // Until somebody picks a length: as many rounds as fit in about an hour and a half.
  const rounds = $derived(admin.rounds || [12, 10, 8, 6, 5].find((r) => minutes(r) <= 95) || 4)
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
  $effect(() => void (admin.canStart = canStart && !opening))
  let bigQr = $state(false)
  const qr = $derived(phones.url ? renderSVG(phones.url, { border: 0, blackColor: '#08101f', whiteColor: '#f6f1e4' }) : '')
  // host + path, so the address wraps between the two on the card
  const address = $derived(phones.url.replace(/^https?:\/\/|\/$/g, '').split(/(?=\/)(.*)/))
  const fmt = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`)

  async function begin(resume: boolean) {
    if (opening) return
    opening = true
    void startAudio()
    if (resume && saved) Object.assign(game, saved)
    else {
      clearSave()
      // The phone's id becomes the player id, so a phone that reconnects finds its player again.
      const players = ready.map((r) => ({
        id: r.id, name: r.name.trim().slice(0, 14), avatar: r.avatar, color: r.color,
        gifts: 10, stars: 0, items: [], sips: 0, shots: 0, bottoms: 0, given: 0, stolen: 0, wins: 0, effects: [],
      }))
      Object.assign(game, {
        players, teams: makeTeams(players, lobby.crew).map((t) => ({ ...t, pos: Math.floor(Math.random() * LOOP) })), // everyone starts somewhere else
        turn: 0, round: 1, rounds, mood: 'night', moodRounds: 0, lastEvent: '', over: false,
        stars: [], piles: Array(BOARD.length).fill(0),
      })
    }
    // The gate opens: camera swoop, gong, then the game.
    sfx.whoosh()
    sfx.gong()
    scene.intro = performance.now()
    game.started = true
    setTimeout(async () => {
      if (settings.tutorial && !resume) {
        // The tour shows the real stars and gifts, so they go on the board first (runGame then keeps them).
        placeStars(game)
        scatterPiles(game)
        await runTutorial()
      }
      runGame()
    }, 2600)
  }
</script>

{#if resumeAsk && saved && !opening}
  <div class="resume glass" data-ui in:scale={{ start: 0.94, duration: 260 }}>
    <p>{tx('A game is still running', 'Une partie est en cours')}</p>
    <h2>{tx('Round', 'Tour')} {saved.round}/{saved.rounds}</h2>
    <p>{tx('Next up:', 'Au tour de')} <strong>{saved.players[saved.turn]?.name}</strong></p>
    <ol>
      {#each ranking(saved.players) as p}
        <li class="pill" style="--c:{p.color}">
          <span class="face" style="--c:{p.color}">{#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}</span>
          {p.name}<b>{@html ico(I.star)} {p.stars}&ensp;{@html ico(I.gift)} {p.gifts}</b>
        </li>
      {/each}
    </ol>
    <div class="two">
      <button class="btn main" onclick={() => begin(true)}>{tx('Resume', 'Reprendre')} <kbd>A</kbd></button>
      <button class="btn" onclick={fresh}>{tx('New game', 'Nouvelle partie')} <kbd>B</kbd></button>
    </div>
  </div>
{:else if !opening}
  <h1 class:neon={DISCO} data-ui>
    {DISCO ? tx('The Last Dance', 'La Dernière Danse') : HW ? tx('Midnight Crypt', 'La Crypte de Minuit') : tx('Midnight Sleigh', 'Le Traîneau de Minuit')}
  </h1>

  <!-- The whole card toggles big, for the people at the back of the room. -->
  <button class="join glass" class:big={bigQr} data-ui aria-expanded={bigQr} onclick={(e) => ((bigQr = !bigQr), e.currentTarget.blur())}>
    <b>{tx('Scan to join', 'Scanne pour rejoindre')}</b>
    {#if qr}<span class="qr">{@html qr}</span>{/if}
    <span>{tx('or type this address', 'ou tape cette adresse')}</span>
    <strong class="url">{address[0]}<wbr />{address[1]}</strong>
    <span class="dim">{@html ico('💻')} {tx('A laptop works too, in any browser.', 'Un ordinateur marche aussi, dans n\'importe quel navigateur.')}</span>
  </button>

  <aside class="glass" data-ui>
    <section>
      <h2>{tx('Theme', 'Thème')}</h2>
      <div class="opts themes">
        {#each THEMES as th}
          <button class="btn" class:lit={THEME === th.id} aria-pressed={THEME === th.id} onclick={() => setTheme(th.id)}><i>{@html ico(th.icon)}</i>{th.name[settings.lang === 'fr' ? 1 : 0] /* no skin: it would rename Christmas */}</button>
        {/each}
      </div>
    </section>
    <section>
      <h2>{DISCO ? tx('Players per car', 'Joueurs par voiture') : tx('Riders per sleigh', 'Joueurs par traîneau')}</h2>
      <div class="opts crews">
        {#each [1, 2, 3, 4] as n}
          <button class="btn" class:lit={lobby.crew === n} aria-pressed={lobby.crew === n} onclick={() => (lobby.crew = n)}>{n}</button>
        {/each}
      </div>
      <p class="dim">
        {lobby.crew === 1
          ? tx('Everyone plays for themselves.', 'Chacun joue pour soi.')
          : tx(`${vehicles} crews drawn at random, one score each.`, `${vehicles} équipes tirées au hasard, un score par équipe.`)}
      </p>
    </section>
    <section>
      <h2>{tx('Rounds', 'Nombre de tours')}</h2>
      <div class="opts rounds">
        {#each [4, 5, 6, 8, 10, 12] as n}
          <button class="btn" class:lit={rounds === n} aria-pressed={rounds === n} onclick={() => (admin.rounds = n)}>{n}<small>{fmt(minutes(n))}</small></button>
        {/each}
      </div>
    </section>
    <button class="switch" role="switch" aria-checked={settings.tutorial} onclick={() => (settings.tutorial = !settings.tutorial)}>
      <span><b>{tx('Tutorial', 'Tutoriel')}</b><span class="dim">{tx('The rules in under 3 minutes', 'Les règles en moins de 3 minutes')}</span></span>
      <span class="track pill" class:lit={settings.tutorial}><i></i></span>
    </button>
    <div class="two">
      <button class="btn" onclick={() => (menu.open = true)}>{@html ico('⚙')} {tx('Settings', 'Réglages')} <kbd>{tx('Esc', 'Échap')}</kbd></button>
      <button class="btn" onclick={() => (settings.lang = settings.lang === 'fr' ? 'en' : 'fr')}>{settings.lang === 'fr' ? 'English' : 'Français'}</button>
    </div>
  </aside>

  <div class="go" data-ui>
    <p class="count pill">
      {#if named < 2}{tx('At least 2 players ready', 'Il faut au moins 2 personnes prêtes')}{:else if canStart}{tx(`${named} players, everyone is ready`, `${named} à jouer, tout le monde est prêt`)}{:else}{tx(`${named} ready out of ${lobby.players.length}`, `${named} sur ${lobby.players.length} ont validé`)}{/if}
    </p>
    <button class="btn main start" disabled={!canStart} onclick={() => begin(false)}>{tx('Let\'s go', 'C\'est parti')} <kbd>{tx('Space', 'Espace')}</kbd></button>
  </div>
{/if}

<style>
  h1 {
    position: fixed;
    z-index: 5;
    top: calc(var(--u) * 2);
    left: calc(var(--u) * 2.4);
    margin: 0;
    font: 400 calc(var(--u) * 5) / 1.05 var(--display);
    text-shadow: 0 0.04em 0 var(--ink), 0 0 0.5em color-mix(in oklab, var(--ink) 80%, transparent);
    pointer-events: none;
  }
  h1.neon {
    font-family: 'Monoton', var(--display);
    color: #fff;
    text-shadow: 0 0 0.08em var(--blood), 0 0 0.35em var(--blood), 0 0.03em 0 var(--ink), 0 0 0.9em var(--ink);
  }
  h2 {
    margin: 0;
    font: 700 var(--fs-m) var(--label);
  }
  p {
    margin: 0;
  }
  .dim {
    color: var(--bone-dim);
    font: 500 var(--fs-s) / 1.3 var(--ui);
  }

  .join {
    --c: var(--blood);
    position: fixed;
    z-index: 5;
    left: calc(var(--u) * 2.4);
    top: 55%;
    translate: 0 -50%;
    width: calc(var(--u) * 20);
    display: grid;
    gap: calc(var(--u) * 0.6);
    justify-items: center;
    padding: calc(var(--u) * 1.4);
    font: 500 var(--fs-m) / 1.2 var(--ui);
    text-align: center;
    cursor: zoom-in;
    transform-origin: left center;
    transition: transform 0.3s var(--out);
  }
  .join.big {
    z-index: 30;
    /* From its place on the left to filling the height of the screen. */
    transform: translateX(calc(50vw - var(--u) * 17.4)) scale(1.5);
    cursor: zoom-out;
  }
  .join > b {
    font: 700 calc(var(--u) * 1.5) / 1.2 var(--label);
  }
  .url {
    font: 800 calc(var(--u) * 1.75) / 1.1 var(--ui);
    color: var(--candy);
    overflow-wrap: anywhere;
    user-select: text;
  }
  .qr {
    display: block;
    width: 100%;
    padding: calc(var(--u) * 1.1);
    border-radius: 18px;
    background: #fffaf0;
  }
  .qr :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  aside {
    position: fixed;
    z-index: 5;
    right: calc(var(--u) * 2.4);
    top: 50%;
    translate: 0 -50%;
    width: calc(var(--u) * 25);
    display: grid;
    gap: calc(var(--u) * 1.5);
    padding: calc(var(--u) * 1.7);
  }
  section {
    display: grid;
    gap: calc(var(--u) * 0.7);
  }
  .opts {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: calc(var(--u) * 0.5);
  }
  .opts .btn,
  .two .btn {
    padding: 0.6em 0.3em;
    font-size: var(--fs-m);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .two .btn {
    white-space: nowrap;
    font-size: var(--fs-s);
    padding-inline: 1em;
  }
  .opts .btn:not(.lit) {
    --fill: 12%;
  }
  .opts .btn.lit {
    --c: var(--candy);
    border-color: var(--candy);
  }
  .themes .btn {
    display: grid;
    justify-items: center;
    gap: 0.4em;
    padding: 0.8em 0.2em;
    border-radius: 20px;
    font: 700 var(--fs-s) / 1.15 var(--ui);
    text-wrap: balance;
  }
  .themes i {
    font-size: calc(var(--u) * 2.4);
    line-height: 1;
  }
  .rounds .btn {
    display: grid;
    gap: 0.2em;
    border-radius: 20px;
  }
  .rounds small {
    font: 500 max(12px, calc(var(--u) * 0.9)) var(--ui);
    white-space: nowrap;
  }
  .switch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .switch b {
    display: block;
    font: 700 var(--fs-m) / 1.4 var(--label);
  }
  .track {
    width: calc(var(--u) * 4.4);
    height: calc(var(--u) * 2.4);
    padding: calc(var(--u) * 0.25);
  }
  .track.lit {
    --c: var(--candy);
  }
  .track i {
    display: block;
    height: 100%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.2s var(--out);
  }
  .track.lit i {
    transform: translateX(calc(var(--u) * 1.95));
  }
  .two {
    display: grid;
    grid-template-columns: 1.7fr 1fr;
    gap: calc(var(--u) * 0.6);
  }

  .go {
    position: fixed;
    z-index: 5;
    left: 50%;
    bottom: calc(var(--u) * 2.4);
    translate: -50% 0;
    display: grid;
    justify-items: center;
    gap: calc(var(--u) * 0.9);
  }
  .count {
    padding: 0.4em 1.2em;
    font: 600 var(--fs-m) var(--ui);
  }
  .start {
    padding: 0.55em 1.5em;
    font: 400 calc(var(--u) * 2.5) / 1.1 var(--display);
  }
  .start kbd {
    font-size: 0.42em;
    vertical-align: middle;
  }
  .start:disabled {
    opacity: 0.55;
  }

  .resume {
    position: fixed;
    z-index: 41;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    width: calc(var(--u) * 36);
    display: grid;
    gap: calc(var(--u) * 0.9);
    padding: calc(var(--u) * 2);
    text-align: center;
    font: 500 var(--fs-m) var(--ui);
  }
  .resume h2 {
    font: 400 calc(var(--u) * 4.4) / 1 var(--display);
  }
  .resume ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: calc(var(--u) * 0.4);
  }
  .resume li {
    display: flex;
    align-items: center;
    gap: calc(var(--u) * 0.8);
    padding: 0.25em 1.2em 0.25em 0.3em;
    font: 700 var(--fs-m) var(--label);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .resume li .face {
    width: calc(var(--u) * 2.3);
  }
  .resume li b {
    margin-left: auto;
  }
</style>
