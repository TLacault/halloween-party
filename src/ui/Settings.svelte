<script lang="ts">
  import { ico } from '../lib/icons'
  import { fade, scale } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import { settings, menu, persist, tx, type Gfx } from '../lib/settings.svelte'
  import { applyVolumes, startAudio } from '../lib/audio'
  import { voiceStatus, loadVoice, say } from '../lib/voice.svelte'
  import { spotify, ensureMusic, skip, previous, toggle, setMusicVolume } from '../lib/spotify.svelte'
  import { learnKey, learnedKeys } from '../lib/input'
  import { game, clearSave } from '../lib/state.svelte'
  import Catalog from './Catalog.svelte'

  let tab = $state<'general' | 'audio' | 'music' | 'gfx' | 'cards'>('general')
  let keys = $state({ ...learnedKeys() })
  let learning = $state<'' | 'A' | 'B'>('')
  let quitting = $state(false)

  // Save and apply whenever anything changes.
  $effect(() => {
    JSON.stringify(settings)
    persist()
    applyVolumes()
  })
  $effect(() => loadVoice(settings.lang))

  async function teach() {
    learning = 'A'
    keys.A = await learnKey('A')
    learning = 'B'
    keys.B = await learnKey('B')
    learning = ''
  }

  const GFX: { id: Gfx; en: string; fr: string; den: string; dfr: string }[] = [
    { id: 'low', en: 'Low', fr: 'Bas', den: 'No post effects, no shadows, half the props, lower resolution. For laptops.', dfr: 'Sans effets, sans ombres, moitié moins de décor, résolution réduite. Pour les portables.' },
    { id: 'medium', en: 'Medium', fr: 'Moyen', den: 'Glow only, simple shadows, full scene.', dfr: 'Lueurs uniquement, ombres simples, décor complet.' },
    { id: 'high', en: 'High', fr: 'Élevé', den: 'Everything: glow, film grain, chromatic aberration, soft shadows.', dfr: 'Tout : lueurs, grain, aberration chromatique, ombres douces.' },
  ]

  const TABS = $derived([
    ['general', tx('General', 'Général')],
    ['audio', tx('Sound', 'Son')],
    ['music', tx('Music', 'Musique')],
    ['gfx', tx('Graphics', 'Graphismes')],
    ['cards', tx('All cards', 'Toutes les cartes')],
  ] as const)

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
  function quit() {
    game.over = true // so the close-tab warning doesn't fire on purpose
    clearSave()
    location.reload()
  }
</script>

{#if menu.open}
  <div class="backdrop" transition:fade={{ duration: 150 }} data-ui></div>
  <div class="panel" role="dialog" aria-label="Settings" data-ui in:scale={{ start: 0.94, duration: 260, easing: backOut }} out:fade={{ duration: 120 }}>
    <header>
      <h1>{tx('Settings', 'Réglages')}</h1>
      <button class="close" onclick={() => (menu.open = false)}>{tx('Resume', 'Reprendre')} <kbd>Esc</kbd></button>
    </header>

    <nav>
      {#each TABS as [id, label]}
        <button class:on={tab === id} onclick={() => (tab = id)}>{@html ico(label)}</button>
      {/each}
    </nav>

    <section>
      {#if tab === 'general'}
        <div class="row">
          <span class="label">{tx('Language', 'Langue')}</span>
          <div class="seg">
            <button class:on={settings.lang === 'fr'} onclick={() => (settings.lang = 'fr')}>Français</button>
            <button class:on={settings.lang === 'en'} onclick={() => (settings.lang = 'en')}>English</button>
          </div>
        </div>
        <div class="row">
          <span class="label">{tx('Remote', 'Télécommande')}</span>
          <div class="col">
            <button class="btn" onclick={teach} disabled={!!learning}>
              {learning ? tx(`Press button ${learning} on the remote…`, `Appuie sur le bouton ${learning} de la télécommande…`) : tx('Teach my remote', 'Apprendre ma télécommande')}
            </button>
            <p class="note">
              {tx('Arrows, space, page up/down and mouse clicks always work.', 'Les flèches, espace, page haut/bas et les clics marchent toujours.')}
              {#if keys.A}A = <code>{keys.A}</code>, B = <code>{keys.B ?? '…'}</code>{/if}
            </p>
          </div>
        </div>
        <div class="row">
          <span class="label">{tx('Screen', 'Écran')}</span>
          <button class="btn" onclick={fullscreen}>{tx('Toggle fullscreen', 'Plein écran')}</button>
        </div>
        {#if game.started}
          <div class="row">
            <span class="label">{tx('Game', 'Partie')}</span>
            {#if quitting}
              <div class="seg">
                <button class="danger" onclick={quit}>{tx('Yes, end it', 'Oui, terminer')}</button>
                <button onclick={() => (quitting = false)}>{tx('Cancel', 'Annuler')}</button>
              </div>
            {:else}
              <button class="btn" onclick={() => (quitting = true)}>{tx('End game and go back to setup', 'Terminer la partie et revenir au menu')}</button>
            {/if}
          </div>
        {/if}
      {:else if tab === 'audio'}
        {#each [['master', tx('Master', 'Général')], ['sfx', tx('Sound effects', 'Effets sonores')], ['ambient', tx('Spooky ambience', 'Ambiance')], ['voice', tx('Narrator', 'Narrateur')]] as [k, label]}
          <label class="row">
            <span class="label">{@html ico(label)}</span>
            <input type="range" min="0" max="1" step="0.05" bind:value={settings[k as 'master']} />
            <span class="val">{Math.round(settings[k as 'master'] * 100)}</span>
          </label>
        {/each}
        <label class="row">
          <span class="label">{tx('Narrator on', 'Narrateur activé')}</span>
          <input type="checkbox" bind:checked={settings.voiceOn} />
        </label>
        <label class="row">
          <span class="label">{tx('Read cards aloud', 'Lire les cartes à voix haute')}</span>
          <input type="checkbox" bind:checked={settings.readCards} />
          <span class="note inline">{tx('Title, action and A/B choices', 'Titre, action et choix A/B')}</span>
        </label>
        <label class="row">
          <span class="label">{tx('Demonic voice effect', 'Effet voix démoniaque')}</span>
          <input type="checkbox" bind:checked={settings.voiceFx} />
          <span class="note inline">{tx('Off = clear voice', 'Désactivé = voix claire')}</span>
        </label>
        <div class="row">
          <span class="label">{tx('Voice', 'Voix')}</span>
          <div class="col">
            <p class="note">
              {#if voiceStatus.state === 'ready'}{tx('Ready', 'Prête')} · {voiceStatus.voice}
              {:else if voiceStatus.state === 'loading'}{tx('Downloading the voice', 'Téléchargement de la voix')} {Math.round(voiceStatus.progress * 100)} %… ({tx('the browser voice stands in meanwhile', 'la voix du navigateur la remplace en attendant')})
              {:else}{tx('Using the browser voice', 'Voix du navigateur')}{/if}
            </p>
            <button class="btn" onclick={async () => (await startAudio(), say(tx('Ho ho ho. Welcome aboard, little elves.', 'Ho ho ho. Bienvenue à bord, petits lutins.')))}>{tx('Test voice', 'Tester la voix')}</button>
          </div>
        </div>
      {:else if tab === 'cards'}
        <Catalog />
      {:else if tab === 'music'}
        <div class="music">
          {#if spotify.art}<img src={spotify.art} alt="" />{:else}<div class="noart">{@html ico('♪')}</div>{/if}
          <div class="col">
            <strong>{spotify.track || tx('Nothing playing', 'Rien en lecture')}</strong>
            <span class="note">{spotify.artist || spotify.error || tx('Open Spotify on this computer', 'Ouvre Spotify sur cet ordinateur')}</span>
            <div class="seg">
              <button onclick={previous} aria-label="Previous">{@html ico('⏮')}</button>
              <button onclick={toggle} aria-label="Play/pause">{@html ico(spotify.playing ? '⏸' : '▶')}</button>
              <button onclick={skip} aria-label="Next">{@html ico('⏭')}</button>
            </div>
          </div>
        </div>
        <label class="row">
          <span class="label">{tx('Music volume', 'Volume musique')}</span>
          <input type="range" min="0" max="100" step="1" value={spotify.volume} oninput={(e) => setMusicVolume(+(e.target as HTMLInputElement).value)} />
          <span class="val">{spotify.volume}</span>
        </label>
        <div class="row">
          <span class="label">{tx('Playlist', 'Playlist')}</span>
          <button class="btn" onclick={ensureMusic}>{tx('Play a Christmas playlist', 'Lancer une playlist de Noël')}</button>
        </div>
        <label class="row">
          <span class="label">{tx('Events change the music', 'Les événements changent la musique')}</span>
          <input type="checkbox" bind:checked={settings.moods} />
        </label>
      {:else}
        <div class="gfx">
          {#each GFX as g}
            <button class:on={settings.gfx === g.id} onclick={() => (settings.gfx = g.id)}>
              <strong>{tx(g.en, g.fr)}</strong>
              <span>{tx(g.den, g.dfr)}</span>
            </button>
          {/each}
        </div>
        <div class="row">
          <span class="label">{tx('Frame rate cap', 'Limite d\'images/s')}</span>
          <div class="seg">
            {#each [[30, '30'], [60, '60'], [0, tx('Unlimited', 'Illimité')]] as [v, l]}
              <button class:on={settings.fps === v} onclick={() => (settings.fps = v as number)}>{l}</button>
            {/each}
          </div>
        </div>
        <p class="note">{tx('If the laptop heats up or stutters: Low + 30 fps.', 'Si le portable chauffe ou rame : Bas + 30 images/s.')}</p>
      {/if}
    </section>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 200;
    background: rgba(5, 2, 12, 0.7);
    backdrop-filter: blur(6px);
  }
  .panel {
    position: fixed;
    z-index: 201;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    width: min(880px, 92vw);
    max-height: 88vh;
    overflow: auto;
    padding: clamp(20px, 2.4vw, 40px);
    border-radius: 24px;
    background: linear-gradient(180deg, var(--ink-2), var(--ink));
    border: 2px solid rgba(163, 92, 255, 0.5);
    box-shadow: 0 30px 100px rgba(0, 0, 0, 0.6), 0 0 60px rgba(163, 92, 255, 0.2);
    color: var(--bone);
    font-size: 17px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }
  h1 {
    font: 400 clamp(36px, 3vw, 56px) / 1 var(--display);
    margin: 0;
  }
  nav {
    display: flex;
    gap: 6px;
    margin: 20px 0;
    border-bottom: 1px solid rgba(242, 234, 214, 0.12);
  }
  nav button {
    padding: 12px 18px;
    background: none;
    border: 0;
    border-bottom: 3px solid transparent;
    color: var(--bone-dim);
    font: 700 17px var(--ui);
    cursor: pointer;
  }
  nav button.on {
    color: var(--bone);
    border-bottom-color: var(--blood);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 12px 0;
    border-bottom: 1px solid rgba(242, 234, 214, 0.06);
  }
  .label {
    width: 240px;
    flex-shrink: 0;
    font-weight: 700;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
    min-width: 0;
  }
  .note {
    color: var(--bone-dim);
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
  }
  .note.inline {
    margin-left: 4px;
  }
  .val {
    width: 3ch;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--bone-dim);
  }
  input[type='range'] {
    flex: 1;
    accent-color: var(--blood);
  }
  input[type='checkbox'] {
    width: 22px;
    height: 22px;
    accent-color: var(--blood);
  }
  code {
    color: var(--candy);
  }
  .seg {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .seg button,
  .btn,
  .close {
    padding: 10px 16px;
    border-radius: 10px;
    border: 1px solid rgba(242, 234, 214, 0.25);
    background: rgba(242, 234, 214, 0.04);
    color: var(--bone);
    font: 600 16px var(--ui);
    cursor: pointer;
    transition: background 0.15s, transform 0.1s;
  }
  .seg button:hover,
  .btn:hover,
  .close:hover {
    background: rgba(242, 234, 214, 0.12);
  }
  .seg button:active,
  .btn:active {
    transform: scale(0.97);
  }
  .seg button.on {
    background: var(--bone);
    color: var(--ink);
  }
  .danger {
    background: var(--blood) !important;
    border-color: var(--blood) !important;
  }
  .close {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  kbd {
    font: 600 12px var(--ui);
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(242, 234, 214, 0.15);
  }
  .music {
    display: flex;
    gap: 18px;
    align-items: center;
    padding-bottom: 12px;
  }
  .music img,
  .noart {
    width: 110px;
    height: 110px;
    border-radius: 12px;
    flex-shrink: 0;
  }
  .noart {
    display: grid;
    place-items: center;
    font-size: 40px;
    background: rgba(242, 234, 214, 0.06);
  }
  .gfx {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 8px;
  }
  .gfx button {
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: left;
    padding: 16px;
    border-radius: 14px;
    border: 2px solid rgba(242, 234, 214, 0.15);
    background: rgba(242, 234, 214, 0.03);
    color: var(--bone);
    font: 400 15px/1.35 var(--ui);
    cursor: pointer;
  }
  .gfx button strong {
    font-size: 20px;
  }
  .gfx button span {
    color: var(--bone-dim);
  }
  .gfx button.on {
    border-color: var(--blood);
    background: rgba(255, 31, 75, 0.12);
  }
  @media (max-width: 700px) {
    .row {
      flex-wrap: wrap;
    }
    .label {
      width: 100%;
    }
    .gfx {
      grid-template-columns: 1fr;
    }
  }
</style>
