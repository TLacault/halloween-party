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
  const late = $derived(lobby.players.filter((e) => !ready.includes(e) && phones.online[e.id] !== false).map((e) => e.name.trim()).filter(Boolean))
  const list = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ` ${tx('and', 'et')} $1`)
  const status = $derived.by(() => {
    const all = lobby.players.length
    if (!all) return tx('Nobody here yet', 'Personne pour l\'instant')
    if (canStart) return tx(`${named} players · everyone's ready`, `${named} joueurs · tout le monde est prêt`)
    if (all < 2) return tx('You need at least 2 players', 'Il faut être au moins 2 pour jouer')
    const n = tx(`${named} of ${all} ready`, `${named} ${named > 1 ? 'prêts' : 'prêt'} sur ${all}`)
    return late.length && late.length < 4 ? `${n} · ${tx('waiting for', 'on attend')} ${list(late)}` : n
  })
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

{#snippet label(text: string)}<h3>{text}</h3>{/snippet}

{#if resumeAsk && saved && !opening}
  <div class="resume glass" data-ui in:scale={{ start: 0.96, duration: 220 }}>
    <header>
      <h2>{tx('Pick up where you left off?', 'On reprend la partie ?')}</h2>
      <p class="dim">{tx(`Round ${saved.round} of ${saved.rounds}, ${saved.players[saved.turn]?.name} is up.`, `Tour ${saved.round} sur ${saved.rounds}, c'est à ${saved.players[saved.turn]?.name} de jouer.`)}</p>
    </header>
    <ol style="--n:{saved.players.length > 8 ? Math.ceil(saved.players.length / 2) : saved.players.length}">
      {#each ranking(saved.players) as p}
        <li>
          <span class="face">{#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}</span>
          <span class="who" style="--c:{p.color}">{p.name}</span>
          <b>{@html ico(I.star)} {p.stars}</b><b>{@html ico(I.gift)} {p.gifts}</b>
        </li>
      {/each}
    </ol>
    <div class="two">
      <button class="btn" onclick={fresh}>{tx('New game', 'Nouvelle partie')} <kbd>{@html ico('⬅')}</kbd></button>
      <button class="btn main" onclick={() => begin(true)}>{tx('Resume', 'Reprendre')} <kbd>{tx('Space', 'Espace')}</kbd></button>
    </div>
  </div>
{:else if !opening}
  <h1 data-ui>
    {DISCO ? tx('The Last Dance', 'La Dernière Danse') : HW ? tx('Midnight Crypt', 'La Crypte de Minuit') : tx('Midnight Sleigh', 'Le Traîneau de Minuit')}
  </h1>

  <!-- The whole card toggles big, for the people at the back of the room. -->
  <button class="join glass" class:big={bigQr} data-ui aria-expanded={bigQr} onclick={(e) => ((bigQr = !bigQr), e.currentTarget.blur())}>
    <b>{tx('Scan to play', 'Scanne pour jouer')}</b>
    {#if qr}<span class="qr">{@html qr}</span>{/if}
    <span class="dim">{tx('or type this in a browser', 'ou tape ça dans un navigateur')}</span>
    <strong class="url">{address[0]}<wbr />{address[1]}</strong>
  </button>

  <aside class="glass" data-ui>
    <section>
      {@render label(tx('Theme', 'Thème'))}
      <div class="opts themes">
        {#each THEMES as th}
          <button class="btn" class:inv={THEME === th.id} aria-pressed={THEME === th.id} onclick={() => setTheme(th.id)}><i>{@html ico(th.icon)}</i>{th.name[settings.lang === 'fr' ? 1 : 0] /* no skin: it would rename Christmas */}</button>
        {/each}
      </div>
    </section>
    <section>
      {@render label(DISCO ? tx('Players per car', 'Joueurs par voiture') : tx('Players per sleigh', 'Joueurs par traîneau'))}
      <div class="opts">
        {#each [1, 2, 3, 4] as n}
          <button class="btn" class:inv={lobby.crew === n} aria-pressed={lobby.crew === n} onclick={() => (lobby.crew = n)}>{n}</button>
        {/each}
      </div>
      <p class="dim">
        {lobby.crew === 1 ? tx('Every man for himself', 'Chacun pour soi') : tx(`${vehicles} crews, drawn at random`, `${vehicles} équipes tirées au sort`)}
      </p>
    </section>
    <section>
      {@render label(tx('Rounds', 'Nombre de tours'))}
      <div class="opts">
        {#each [4, 5, 6, 8, 10, 12] as n}
          <button class="btn" class:inv={rounds === n} aria-pressed={rounds === n} onclick={() => (admin.rounds = n)}>{n}</button>
        {/each}
      </div>
      <p class="dim">{tx(`About ${fmt(minutes(rounds))}`, `Environ ${fmt(minutes(rounds))}`)}</p>
    </section>
    <button class="switch" role="switch" aria-checked={settings.tutorial} onclick={() => (settings.tutorial = !settings.tutorial)}>
      <span>{@render label(tx('Tutorial', 'Tutoriel'))}<span class="dim">{tx('The rules in 3 minutes', 'Les règles en 3 minutes')}</span></span>
      <span class="track" class:on={settings.tutorial}><i></i></span>
    </button>
    <div class="two">
      <button class="btn" onclick={() => (menu.open = true)}>{@html ico('⚙')} {tx('Settings', 'Réglages')}</button>
      <button class="btn" onclick={() => (settings.lang = settings.lang === 'fr' ? 'en' : 'fr')}>{settings.lang === 'fr' ? 'English' : 'Français'}</button>
    </div>
    <p class="admin">{tx('Run the game from a phone:', 'Pour lancer la partie depuis un téléphone\u00a0:')} <span>{address[0]}<wbr />{address[1]?.replace('phone', 'admin')}</span></p>
  </aside>

  <div class="go" data-ui>
    <p class="count glass">{status}</p>
    <button class="btn main start" disabled={!canStart} onclick={() => begin(false)}>{tx('Let\'s go', 'C\'est parti')} <kbd>{tx('Space', 'Espace')}</kbd></button>
  </div>
{/if}

<style>
  h1 {
    position: fixed;
    z-index: 5;
    top: var(--s4);
    left: var(--s5);
    margin: 0;
    font: 400 calc(var(--u) * 4.2) / 1.05 var(--display);
    text-shadow: 0 0.04em 0 var(--ink);
    pointer-events: none;
  }
  h2 {
    margin: 0;
    font: 400 calc(var(--u) * 2.8) / 1.1 var(--display);
  }
  h3 {
    margin: 0;
    font: 600 var(--fs-m) / 1.25 var(--ui);
  }
  p {
    margin: 0;
  }
  .dim {
    color: var(--bone-dim);
    font: 500 var(--fs-s) / 1.3 var(--ui);
  }

  .join,
  aside {
    position: fixed;
    z-index: 5;
    top: 52%;
    translate: 0 -50%;
    width: calc(var(--u) * 21);
    display: grid;
    padding: var(--s4);
  }
  .join {
    left: var(--s5);
    gap: var(--s1);
    text-align: left;
    cursor: zoom-in;
    transform-origin: left center;
    transition: transform 0.3s var(--out);
  }
  .join.big {
    z-index: 60;
    /* From its place on the left to filling the height of the screen. */
    transform: translateX(calc(50vw - var(--u) * 18.2)) scale(1.5);
    cursor: zoom-out;
  }
  .join > b {
    font: 700 calc(var(--u) * 1.9) / 1.2 var(--ui);
  }
  .url {
    font: 700 calc(var(--u) * 1.6) / 1.2 var(--ui);
    overflow-wrap: anywhere;
    user-select: text;
  }
  .qr {
    display: block;
    margin: var(--s1) 0 var(--s2);
    padding: var(--s2);
    border-radius: var(--r-s);
    background: #f6f1e4;
  }
  .qr :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  aside {
    right: var(--s5);
    gap: var(--s4);
  }
  section {
    display: grid;
    gap: var(--s1);
  }
  .opts {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: var(--s1);
  }
  .opts .btn,
  .two .btn {
    padding: 0.5em 0.2em;
    border-radius: var(--r-s);
    font: 600 var(--fs-m) / 1.3 var(--ui);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .themes .btn {
    display: grid;
    justify-items: center;
    gap: var(--s1);
    padding-block: var(--s2);
    font-size: calc(var(--u) * 0.98);
  }
  .themes i {
    font-size: calc(var(--u) * 2);
    line-height: 1;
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
  .track {
    width: calc(var(--u) * 3.8);
    padding: 3px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.18);
    transition: background 0.2s;
  }
  .track.on {
    background: var(--bone);
  }
  .track i {
    display: block;
    width: 50%;
    height: calc(var(--u) * 1.6);
    border-radius: 4px;
    background: #fff;
    transition: transform 0.2s var(--out);
  }
  .track.on i {
    background: var(--ink);
    transform: translateX(100%);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s1);
  }
  aside .two .btn {
    font-size: var(--fs-s);
  }
  .admin {
    padding-top: var(--s3);
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    font: 500 max(12px, calc(var(--u) * 0.85)) / 1.4 var(--ui);
    color: var(--bone-dim);
  }
  .admin span {
    display: block;
    user-select: text;
  }

  .go {
    position: fixed;
    z-index: 5;
    left: 50%;
    bottom: var(--s5);
    translate: -50% 0;
    display: grid;
    justify-items: center;
    gap: var(--s2);
  }
  .count {
    padding: var(--s1) var(--s3);
    border-radius: var(--r-s);
    font: 600 var(--fs-m) / 1.4 var(--ui);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .start {
    min-width: calc(var(--u) * 24);
    padding: 0.5em 1.4em;
    font: 700 calc(var(--u) * 2.2) / 1.3 var(--ui);
  }
  .start kbd {
    margin-left: 0.4em;
    font-size: 0.5em;
    vertical-align: middle;
  }
  .start:disabled {
    opacity: 0.6;
  }

  .resume {
    position: fixed;
    z-index: 41;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    min-width: calc(var(--u) * 40);
    display: grid;
    gap: var(--s4);
    padding: var(--s5);
  }
  .resume header {
    display: grid;
    gap: var(--s1);
  }
  .resume header p {
    font-size: var(--fs-m);
  }
  .resume ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-rows: repeat(var(--n), auto);
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    column-gap: var(--s5);
  }
  .resume li {
    display: grid;
    grid-template-columns: auto 1fr auto calc(var(--u) * 3.6);
    align-items: center;
    gap: var(--s2);
    font: 600 var(--fs-m) / 1.1 var(--ui);
  }
  .resume li .face {
    width: calc(var(--u) * 2.9);
  }
  .resume li b {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
</style>
