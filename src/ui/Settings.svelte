<script lang="ts">
  import { ico } from '../lib/icons'
  import { fade, scale } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import { settings, menu, persist, tx, type Gfx } from '../lib/settings.svelte'
  import { applyVolumes, startAudio } from '../lib/audio'
  import { learnKey, learnedKeys } from '../lib/input'
  import { game, clearSave } from '../lib/state.svelte'
  import Catalog from './Catalog.svelte'

  let tab = $state<'general' | 'audio' | 'gfx' | 'cards'>('general')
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
    { id: 'low', en: 'Low', fr: 'Bas', den: 'No effects, no shadows, less scenery. For a laptop that struggles.', dfr: 'Sans effets ni ombres, décor allégé. Pour un PC portable qui rame.' },
    { id: 'medium', en: 'Medium', fr: 'Moyen', den: 'Full scenery, simple lights and shadows.', dfr: 'Tout le décor, lumières et ombres simples.' },
    { id: 'high', en: 'High', fr: 'Haut', den: 'All the effects and soft shadows. For a good graphics card.', dfr: 'Tous les effets, ombres douces. Pour une bonne carte graphique.' },
  ]

  const TABS = $derived([
    ['general', tx('General', 'Général')],
    ['audio', tx('Sound', 'Son')],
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
  <div class="panel glass" role="dialog" aria-label="Settings" data-ui in:scale={{ start: 0.96, duration: 200, easing: cubicOut }} out:fade={{ duration: 120 }}>
    <header>
      <h1>{tx('Settings', 'Réglages')}</h1>
      <button class="btn main" onclick={() => (menu.open = false)}>{tx('Resume', 'Reprendre')} <kbd>Esc</kbd></button>
    </header>

    <nav>
      {#each TABS as [id, label]}
        <button class="btn" class:inv={tab === id} onclick={() => (tab = id)}>{@html ico(label)}</button>
      {/each}
    </nav>

    <section>
      {#if tab === 'general'}
        <div class="row">
          <span class="label">{tx('Language', 'Langue')}</span>
          <div class="seg">
            <button class="btn" class:inv={settings.lang === 'fr'} onclick={() => (settings.lang = 'fr')}>Français</button>
            <button class="btn" class:inv={settings.lang === 'en'} onclick={() => (settings.lang = 'en')}>English</button>
          </div>
        </div>
        <label class="row">
          <span class="label">{tx('Rules before the game', 'Règles avant la partie')}</span>
          <input type="checkbox" bind:checked={settings.tutorial} />
        </label>
        <div class="row">
          <span class="label">{tx('Remote', 'Télécommande')}</span>
          <div class="col">
            <button class="btn" onclick={teach} disabled={!!learning}>
              {learning ? tx(`Press the ${learning === 'A' ? 'OK' : 'Back'} button…`, `Appuie sur le bouton ${learning === 'A' ? 'Valider' : 'Retour'}…`) : tx('Set up my remote', 'Configurer ma télécommande')}
            </button>
            <p class="note">
              {tx('The keyboard and mouse always work too.', 'Le clavier et la souris marchent aussi.')}
              {#if keys.A}{tx('OK', 'Valider')} : <code>{keys.A}</code> · {tx('Back', 'Retour')} : <code>{keys.B ?? '…'}</code>{/if}
            </p>
          </div>
        </div>
        <div class="row">
          <span class="label">{tx('Screen', 'Écran')}</span>
          <button class="btn" onclick={fullscreen}>{tx('Full screen', 'Plein écran')}</button>
        </div>
        {#if game.started}
          <div class="row">
            <span class="label">{tx('Game', 'Partie')}</span>
            {#if quitting}
              <div class="seg">
                <button class="btn main" onclick={quit}>{tx('Yes, end it', 'Oui, on arrête')}</button>
                <button class="btn" onclick={() => (quitting = false)}>{tx('Cancel', 'Annuler')}</button>
              </div>
            {:else}
              <button class="btn" onclick={() => (quitting = true)}>{tx('End the game', 'Arrêter la partie')}</button>
            {/if}
          </div>
        {/if}
      {:else if tab === 'audio'}
        {#each [['master', tx('Overall', 'Volume général')], ['sfx', tx('Sound effects', 'Bruitages')]] as [k, label]}
          <label class="row">
            <span class="label">{@html ico(label)}</span>
            <input type="range" min="0" max="1" step="0.05" bind:value={settings[k as 'master']} />
            <span class="val">{Math.round(settings[k as 'master'] * 100)}</span>
          </label>
        {/each}
      {:else if tab === 'cards'}
        <Catalog />
      {:else}
        <div class="gfx">
          {#each GFX as g}
            <button class="btn" class:inv={settings.gfx === g.id} onclick={() => (settings.gfx = g.id)}>
              <strong>{tx(g.en, g.fr)}</strong>
              <span>{tx(g.den, g.dfr)}</span>
            </button>
          {/each}
        </div>
        <div class="row">
          <span class="label">{tx('Frames per second', 'Images par seconde')}</span>
          <div class="seg">
            {#each [[30, '30'], [60, '60'], [0, tx('Unlimited', 'Sans limite')]] as [v, l]}
              <button class="btn" class:inv={settings.fps === v} onclick={() => (settings.fps = v as number)}>{l}</button>
            {/each}
          </div>
        </div>
        <p class="note">{tx('Laptop heating up or stuttering? Pick Low and 30.', 'Ça chauffe ou ça rame ? Mets Bas et 30 images.')}</p>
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
    --dim: 88%;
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
    font: 400 max(14px, calc(var(--u) * 1.15)) / 1.4 var(--ui);
  }
  .gfx strong {
    font: 700 1.2em var(--ui);
    color: inherit;
  }
</style>
