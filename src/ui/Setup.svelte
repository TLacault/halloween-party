<script lang="ts">
  import { game, loadSave, clearSave } from '../lib/state.svelte'
  import { startAudio, sfx } from '../lib/audio'
  import { voiceStatus } from '../lib/voice.svelte'
  import { spotify } from '../lib/spotify.svelte'
  import { settings, menu, tx } from '../lib/settings.svelte'
  import { runGame } from '../lib/director'

  const AVATARS = ['character-vampire', 'character-skeleton', 'character-zombie', 'character-ghost', 'character-keeper']
  const AVATAR_ICON: Record<string, string> = {
    'character-vampire': '🧛', 'character-skeleton': '💀', 'character-zombie': '🧟', 'character-ghost': '👻', 'character-keeper': '🪦',
  }
  const COLORS = ['#ff3b5c', '#ffb000', '#3dff8a', '#00e5ff', '#a35cff', '#ff4fd8', '#ff7a1a', '#c6ff3d', '#5c7cff', '#f2ead6']

  let roster = $state([
    { name: 'Tim', avatar: AVATARS[0] },
    { name: '', avatar: AVATARS[1] },
    { name: '', avatar: AVATARS[2] },
  ])
  let rounds = $state(12)
  const saved = loadSave()

  const named = $derived(roster.filter((r) => r.name.trim()).length)
  const minutes = $derived(Math.round((rounds * Math.max(2, named) * 75) / 60))

  function add() {
    if (roster.length < 10) roster.push({ name: '', avatar: AVATARS[roster.length % AVATARS.length] })
  }
  const cycle = (i: number) => (roster[i].avatar = AVATARS[(AVATARS.indexOf(roster[i].avatar) + 1) % AVATARS.length])

  async function begin(resume: boolean) {
    await startAudio()
    if (resume && saved) Object.assign(game, saved)
    else {
      clearSave()
      const ps = roster.filter((r) => r.name.trim())
      Object.assign(game, {
        players: ps.map((r, i) => ({
          id: crypto.randomUUID(), name: r.name.trim().slice(0, 14), avatar: r.avatar, color: COLORS[i],
          pos: 0, souls: 10, sips: 0, shots: 0, bottoms: 0, given: 0, effects: [],
        })),
        turn: 0, round: 1, rounds, mood: 'night', moodRounds: 0, lastEvent: '', over: false,
      })
    }
    game.started = true
    sfx.gong()
    runGame()
  }
</script>

<div class="setup" data-ui>
  <header>
    <p class="kicker">{tx('A drinking game for the living', 'Un jeu à boire pour les vivants')}</p>
    <h1>Midnight<br /><span>Crypt</span></h1>
    <p class="lede">{tx('Race around the graveyard. Collect souls. At midnight, the poorest soul goes bottoms up.', 'Faites le tour du cimetière. Récoltez des âmes. À minuit, l\'âme la plus pauvre boit cul sec.')}</p>
  </header>

  <section class="players">
    <h2>{tx('Who\'s playing', 'Les joueurs')} <small>{roster.length}/10</small></h2>
    <ul>
      {#each roster as r, i}
        <li style="--c:{COLORS[i]}">
          <button class="avatar" onclick={() => cycle(i)} title={tx('Change monster', 'Changer de monstre')}>{AVATAR_ICON[r.avatar]}</button>
          <input bind:value={r.name} placeholder="{tx('Player', 'Joueur')} {i + 1}" maxlength="14" onkeydown={(e) => e.key === 'Enter' && add()} />
          {#if roster.length > 2}<button class="x" onclick={() => roster.splice(i, 1)} aria-label={tx('Remove', 'Retirer')}>✕</button>{/if}
        </li>
      {/each}
    </ul>
    {#if roster.length < 10}<button class="ghost-btn" onclick={add}>+ {tx('Add a mortal', 'Ajouter un mortel')}</button>{/if}
  </section>

  <section class="side">
    <div class="block">
      <h3>{tx('How long until midnight', 'Durée avant minuit')}</h3>
      <div class="seg">
        {#each [8, 12, 16, 20] as n}
          <button class:on={rounds === n} onclick={() => (rounds = n)}>{n} {tx('rounds', 'tours')}</button>
        {/each}
      </div>
      <p class="note">{tx(`About ${minutes} min with this crowd.`, `Environ ${minutes} min avec cette équipe.`)}</p>
    </div>

    <div class="block status">
      <p><span class="dot" class:ok={spotify.ok && spotify.playing}></span> ♪ {spotify.track ? `${spotify.track} · ${spotify.artist}` : spotify.error || tx('Spotify not connected', 'Spotify non connecté')}</p>
      <p>
        <span class="dot" class:ok={voiceStatus.state === 'ready'}></span>
        {voiceStatus.state === 'ready' ? tx('Narrator ready', 'Narrateur prêt') : voiceStatus.state === 'loading' ? tx(`Narrator downloading… ${Math.round(voiceStatus.progress * 100)} %`, `Téléchargement du narrateur… ${Math.round(voiceStatus.progress * 100)} %`) : tx('Browser voice', 'Voix du navigateur')}
      </p>
      <div class="row">
        <button class="ghost-btn" onclick={() => (menu.open = true)}>⚙ {tx('Settings', 'Réglages')} <kbd>Esc</kbd></button>
        <button class="ghost-btn" onclick={() => (settings.lang = settings.lang === 'fr' ? 'en' : 'fr')}>{settings.lang === 'fr' ? '🇬🇧 English' : '🇫🇷 Français'}</button>
      </div>
    </div>

    <div class="go">
      {#if saved}
        <button class="start alt" onclick={() => begin(true)}>{tx(`Resume round ${saved.round}`, `Reprendre (tour ${saved.round})`)}</button>
      {/if}
      <button class="start" disabled={named < 2} onclick={() => begin(false)}>{tx('Open the gate', 'Ouvrir la grille')}</button>
    </div>
  </section>
</div>

<style>
  .setup {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-columns: 1.1fr 1fr 1fr;
    gap: clamp(24px, 3vw, 64px);
    align-items: center;
    padding: clamp(24px, 4vw, 80px);
    background:
      radial-gradient(ellipse at 20% 60%, rgba(11, 6, 24, 0.2), rgba(11, 6, 24, 0.85) 70%),
      linear-gradient(90deg, rgba(11, 6, 24, 0.92) 0%, rgba(11, 6, 24, 0.4) 45%, rgba(11, 6, 24, 0.85) 100%);
    overflow: auto;
  }
  .kicker {
    text-transform: uppercase;
    letter-spacing: 0.3em;
    font-size: 14px;
    color: var(--candy);
    margin: 0 0 12px;
  }
  h1 {
    font: 400 clamp(64px, 8vw, 168px) / 0.85 var(--display);
    margin: 0;
    color: var(--bone);
    text-shadow: 0 0 40px rgba(255, 31, 75, 0.35);
  }
  h1 span {
    color: var(--blood);
  }
  .lede {
    font-size: clamp(18px, 1.3vw, 26px);
    max-width: 28ch;
    color: var(--bone-dim);
    line-height: 1.35;
  }
  h2,
  h3 {
    margin: 0 0 12px;
    font-weight: 800;
  }
  h2 {
    font-size: clamp(22px, 1.6vw, 30px);
  }
  h2 small {
    color: var(--bone-dim);
    font-weight: 400;
    font-size: 0.6em;
  }
  h3 {
    font-size: 18px;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0 0 12px;
    display: grid;
    gap: 8px;
  }
  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px 6px 6px;
    border-radius: 14px;
    background: color-mix(in oklab, var(--c) 12%, transparent);
    border: 1px solid color-mix(in oklab, var(--c) 45%, transparent);
  }
  .avatar {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    border: 0;
    background: color-mix(in oklab, var(--c) 35%, var(--ink));
    font-size: 24px;
    cursor: pointer;
  }
  input {
    flex: 1;
    background: transparent;
    border: 0;
    color: var(--bone);
    font: 600 22px var(--ui);
    outline: none;
    min-width: 0;
  }
  input::placeholder {
    color: rgba(242, 234, 214, 0.3);
  }
  .x {
    background: none;
    border: 0;
    color: var(--bone-dim);
    font-size: 16px;
    cursor: pointer;
    padding: 8px;
  }
  .block {
    padding: 16px 0;
    border-top: 1px solid rgba(242, 234, 214, 0.12);
  }
  .note,
  .status p {
    color: var(--bone-dim);
    margin: 0 0 10px;
    font-size: 15px;
    line-height: 1.4;
  }
  .status p {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 6px;
  }
  .seg {
    display: flex;
    gap: 6px;
    margin-bottom: 8px;
    flex-wrap: wrap;
  }
  button {
    font-family: var(--ui);
  }
  .seg button,
  .ghost-btn {
    padding: 10px 16px;
    border-radius: 10px;
    border: 1px solid rgba(242, 234, 214, 0.25);
    background: rgba(242, 234, 214, 0.04);
    color: var(--bone);
    font-weight: 600;
    font-size: 15px;
    cursor: pointer;
    transition: background 0.15s, transform 0.1s;
    display: inline-flex;
    gap: 8px;
    align-items: center;
  }
  .seg button:hover,
  .ghost-btn:hover {
    background: rgba(242, 234, 214, 0.12);
  }
  .seg button:active,
  .ghost-btn:active,
  .start:active {
    transform: scale(0.97);
  }
  .seg button.on {
    background: var(--bone);
    color: var(--ink);
    border-color: var(--bone);
  }
  kbd {
    font: 600 11px var(--ui);
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(242, 234, 214, 0.15);
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #555;
    flex-shrink: 0;
  }
  .dot.ok {
    background: var(--slime);
    box-shadow: 0 0 10px var(--slime);
  }
  .go {
    display: flex;
    gap: 12px;
    padding-top: 20px;
  }
  .start {
    flex: 1;
    padding: 20px 24px;
    border-radius: 16px;
    border: 0;
    background: var(--blood);
    color: #fff;
    font: 400 clamp(24px, 1.9vw, 36px) / 1 var(--display);
    cursor: pointer;
    box-shadow: 0 0 40px rgba(255, 31, 75, 0.45);
    transition: transform 0.1s, box-shadow 0.2s;
  }
  .start.alt {
    background: transparent;
    border: 2px solid var(--blood);
    box-shadow: none;
  }
  .start:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  @media (max-width: 1100px) {
    .setup {
      grid-template-columns: 1fr;
    }
  }
</style>
