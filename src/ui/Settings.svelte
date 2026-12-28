<script lang="ts">
  import { ico } from '../lib/icons'
  import { fade, scale } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import { settings, menu, persist, tx, type Gfx } from '../lib/settings.svelte'
  import { applyVolumes, startAudio } from '../lib/audio'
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
  <div class="panel glass" role="dialog" aria-label="Settings" data-ui in:scale={{ start: 0.94, duration: 260, easing: backOut }} out:fade={{ duration: 120 }}>
    <header>
      <h1>{tx('Settings', 'Réglages')}</h1>
      <button class="btn main" onclick={() => (menu.open = false)}>{tx('Resume', 'Reprendre')} <kbd>Esc</kbd></button>
    </header>

    <nav>
      {#each TABS as [id, label]}
        <button class="btn" class:lit={tab === id} onclick={() => (tab = id)}>{@html ico(label)}</button>
      {/each}
    </nav>

    <section>
      {#if tab === 'general'}
        <div class="row">
          <span class="label">{tx('Language', 'Langue')}</span>
          <div class="seg">
            <button class="btn" class:lit={settings.lang === 'fr'} onclick={() => (settings.lang = 'fr')}>Français</button>
            <button class="btn" class:lit={settings.lang === 'en'} onclick={() => (settings.lang = 'en')}>English</button>
          </div>
        </div>
        <label class="row">
          <span class="label">{tx('Tutorial before a game', 'Tutoriel avant la partie')}</span>
          <input type="checkbox" bind:checked={settings.tutorial} />
        </label>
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
                <button class="btn main" onclick={quit}>{tx('Yes, end it', 'Oui, terminer')}</button>
                <button class="btn" onclick={() => (quitting = false)}>{tx('Cancel', 'Annuler')}</button>
              </div>
            {:else}
              <button class="btn" onclick={() => (quitting = true)}>{tx('End game and go back to setup', 'Terminer la partie et revenir au menu')}</button>
            {/if}
          </div>
        {/if}
      {:else if tab === 'audio'}
        {#each [['master', tx('Master', 'Général')], ['sfx', tx('Sound effects', 'Effets sonores')], ['ambient', tx('Ambience', 'Ambiance')]] as [k, label]}
          <label class="row">
            <span class="label">{@html ico(label)}</span>
            <input type="range" min="0" max="1" step="0.05" bind:value={settings[k as 'master']} />
            <span class="val">{Math.round(settings[k as 'master'] * 100)}</span>
          </label>
        {/each}
      {:else if tab === 'cards'}
        <Catalog />
      {:else if tab === 'music'}
        <div class="music">
          {#if spotify.art}<img src={spotify.art} alt="" />{:else}<div class="noart">{@html ico('♪')}</div>{/if}
          <div class="col">
            <strong>{spotify.track || tx('Nothing playing', 'Rien en lecture')}</strong>
            <span class="note" title={spotify.error}>{spotify.artist || tx('Open Spotify on this computer', 'Ouvre Spotify sur cet ordinateur')}</span>
            <div class="seg">
              <button class="btn" onclick={previous} aria-label="Previous">{@html ico('⏮')}</button>
              <button class="btn" onclick={toggle} aria-label="Play/pause">{@html ico(spotify.playing ? '⏸' : '▶')}</button>
              <button class="btn" onclick={skip} aria-label="Next">{@html ico('⏭')}</button>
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
          <button class="btn" onclick={ensureMusic}>{tx('Play a party playlist', 'Lancer une playlist de fête')}</button>
        </div>
        <label class="row">
          <span class="label">{tx('Events change the music', 'Les événements changent la musique')}</span>
          <input type="checkbox" bind:checked={settings.moods} />
        </label>
      {:else}
        <div class="gfx">
          {#each GFX as g}
            <button class="btn" class:lit={settings.gfx === g.id} onclick={() => (settings.gfx = g.id)}>
              <strong>{tx(g.en, g.fr)}</strong>
              <span>{tx(g.den, g.dfr)}</span>
            </button>
          {/each}
        </div>
        <div class="row">
          <span class="label">{tx('Frame rate cap', 'Limite d\'images/s')}</span>
          <div class="seg">
            {#each [[30, '30'], [60, '60'], [0, tx('Unlimited', 'Illimité')]] as [v, l]}
              <button class="btn" class:lit={settings.fps === v} onclick={() => (settings.fps = v as number)}>{l}</button>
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
    background: color-mix(in oklab, var(--ink) 50%, transparent);
  }
  .panel {
    --dim: 72%;
    position: fixed;
    z-index: 201;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    display: flex;
    flex-direction: column;
    width: min(calc(var(--u) * 64), 94vw);
    height: calc(var(--u) * 48);
    max-height: 92vh;
    padding: calc(var(--u) * 2.2) calc(var(--u) * 2.4);
    font-size: max(16px, var(--fs-m));
  }
  /* The panel already blurs what is behind it. */
  .panel :global(:is(.btn, .pill)) {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    box-shadow: none;
  }
  .btn {
    font-size: max(14px, calc(var(--u) * 1.15));
    padding: 0.65em 1.2em;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  h1 {
    margin: 0;
    font: 400 var(--fs-xl) / 1.1 var(--display);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: calc(var(--u) * 0.6);
    margin: calc(var(--u) * 1.4) 0;
  }
  section {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .row {
    display: flex;
    align-items: center;
    gap: calc(var(--u) * 1.2);
    padding: calc(var(--u) * 0.9) 0;
  }
  .label {
    width: calc(var(--u) * 19);
    flex-shrink: 0;
    font-weight: 700;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: calc(var(--u) * 0.6);
    align-items: flex-start;
    min-width: 0;
  }
  .note {
    margin: 0;
    color: var(--bone-dim);
    font-size: max(14px, calc(var(--u) * 1.15));
    line-height: 1.4;
  }
  .val {
    width: 3ch;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  input {
    accent-color: var(--candy);
  }
  input[type='range'] {
    flex: 1;
  }
  input[type='checkbox'] {
    width: 1.5em;
    height: 1.5em;
  }
  code {
    color: var(--candy);
  }
  .seg {
    display: flex;
    gap: calc(var(--u) * 0.5);
    flex-wrap: wrap;
  }
  .music {
    display: flex;
    gap: calc(var(--u) * 1.4);
    align-items: center;
    padding-bottom: calc(var(--u) * 0.9);
  }
  .music img,
  .noart {
    width: calc(var(--u) * 9);
    aspect-ratio: 1;
    border-radius: 18px;
    flex-shrink: 0;
  }
  .noart {
    display: grid;
    place-items: center;
    font-size: var(--fs-xl);
    background: color-mix(in srgb, currentColor 8%, transparent);
  }
  .gfx {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: calc(var(--u) * 0.8);
    margin-bottom: calc(var(--u) * 0.8);
  }
  .gfx .btn {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    text-align: left;
    padding: 1.1em 1.2em;
    border-radius: 18px;
    font: 400 max(14px, calc(var(--u) * 1.15)) / 1.4 var(--ui);
  }
  .gfx strong {
    font: 700 1.2em var(--label);
  }
</style>
