<script lang="ts">
  // What /admin.html has on top of the player's page: start the evening, unblock it, throw in a minigame or an event.
  // Everything goes out as `{ t: 'admin', do: … }` (protocol.ts), handled in lib/admin.svelte.ts. A new feature = a new <section>.
  import type { AdminDo, Prompt, View } from '../lib/protocol'
  import { tx } from '../lib/settings.svelte'
  import { ico } from '../lib/icons'
  import { buzz, send } from './link.svelte'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import SkipForward from '@lucide/svelte/icons/skip-forward'

  let { a, lobby, prompt = null, answer, close }: { a: NonNullable<View['admin']>; lobby: boolean; prompt?: Prompt | null; answer?: (v: number) => void; close?: () => void } = $props()

  const ask = (m: AdminDo) => (buzz(12), send({ t: 'admin', ...m }))
  const time = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`)

  // ─── lobby ───
  const who = $derived([...(a.who ?? [])].sort((x, y) => +x.ready - +y.ready))
  const ready = $derived(who.filter((p) => p.ready).length)
  const late = $derived(who.filter((p) => !p.ready && p.on).length)

  // ─── in game ───
  let kind = $state<'game' | 'event'>('game')
  let find = $state('')
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const list = $derived((kind === 'game' ? a.games : a.events).filter((l) => plain(l.name).includes(plain(find.trim()))))
  const full = $derived(a.queue.length >= 5) // the game keeps five at most
</script>

<div class="admin">
  {#if close}
    <div class="top"><h2>Admin</h2><button class="x" onclick={close} aria-label={tx('Close', 'Fermer')}><X size={22} /></button></div>
  {/if}

  {#if prompt}
    <!-- The panel hides the question: never let it be forgotten. -->
    <section class="mine">
      <span>{@html ico(prompt.title)}</span>
      {#if prompt.kind === 'ok'}<button class="btn main" onclick={() => answer?.(1)}>{@html ico(prompt.label)}</button>
      {:else}<button class="btn main" onclick={close}>{tx('Answer', 'Répondre')}</button>{/if}
    </section>
  {/if}

  {#if lobby}
    {#if a.saved}
      <section>
        <h3>{tx(`A game stopped at round ${a.saved}`, `Une partie s'est arrêtée au tour ${a.saved}`)}</h3>
        <div class="two">
          <button class="btn main" onclick={() => ask({ do: 'resume' })}>{tx('Carry on', 'Reprendre')}</button>
          <button class="btn" onclick={() => ask({ do: 'fresh' })}>{tx('New game', 'Nouvelle partie')}</button>
        </div>
      </section>
    {:else}
      <section>
        <h3>{tx('Rounds', 'Nombre de tours')} <small>{tx('about', 'environ')} {time(a.minutes)}</small></h3>
        <div class="seg">
          {#each [4, 5, 6, 8, 10, 12] as n}<button class:on={a.rounds === n} aria-pressed={a.rounds === n} onclick={() => ask({ do: 'rounds', v: n })}>{n}</button>{/each}
        </div>
      </section>
      <section>
        <h3>{tx('Players', 'Joueurs')} <small>{tx(`${ready} ready out of ${who.length}`, `${ready} sur ${who.length} ${ready > 1 ? 'sont prêts' : 'est prêt'}`)}</small></h3>
        <ul>
          {#each who as p}
            <li class:wait={!p.ready} class:gone={!p.on} style="--c:{p.color}"><i></i>{p.name || tx('No name yet', 'Sans prénom')}{#if p.ready}<Check size={14} strokeWidth={3} />{/if}</li>
          {/each}
        </ul>
      </section>
      <section>
        <button class="btn main big" disabled={!a.canStart} onclick={() => ask({ do: 'start' })}>{tx('Start the game', 'Lancer la partie')}</button>
        {#if !a.canStart}
          <p>{ready < 2 ? tx('At least 2 players have to be ready.', 'Il faut au moins 2 personnes prêtes.') : tx(`Waiting for ${late} more to be ready.`, late > 1 ? `${late} personnes ne sont pas encore prêtes.` : "Une personne n'est pas encore prête.")}</p>
          {#if ready >= 2 && late}<button class="btn" onclick={() => ask({ do: 'start', force: true })}>{tx('Start without them', late > 1 ? 'Lancer sans elles' : 'Lancer sans elle')}</button>{/if}
        {/if}
      </section>
    {/if}
  {:else}
    <section>
      <button class="btn big" onclick={() => ask({ do: 'next' })}><SkipForward size={20} /> {tx('Skip ahead', 'Passer à la suite')}</button>
      <p>
        {#if a.waiting.length}{tx('Waiting for', 'On attend')} <b>{a.waiting.slice(0, 4).join(', ')}{a.waiting.length > 4 ? ` +${a.waiting.length - 4}` : ''}</b>.
        {:else}{tx('For a card left open on the big screen. Votes and minigames end on their own.', "Si une carte reste bloquée à l'écran. Les votes et les mini-jeux s'arrêtent tout seuls.")}{/if}
      </p>
    </section>
    {#if a.queue.length}
      <section>
        <h3>{tx('Up next', 'À suivre')}</h3>
        {#each a.queue as l, i}
          <div class="row"><span class="ic">{@html ico(l.icon)}</span><b>{l.name}</b><button class="x" onclick={() => ask({ do: 'cancel', i })} aria-label={tx(`Remove ${l.name}`, `Retirer ${l.name}`)}><X size={18} /></button></div>
        {/each}
      </section>
    {/if}
    {#if a.games.length || a.events.length}
      <section>
        <h3>{tx('Launch something', 'Lancer un truc')} <small>{full ? tx('5 waiting already', "Déjà 5 en attente") : tx('plays between two turns', 'entre deux tours de jeu')}</small></h3>
        <div class="seg tabs">
          <button class:on={kind === 'game'} aria-pressed={kind === 'game'} onclick={() => (kind = 'game')}>{tx('Minigames', 'Mini-jeux')}</button>
          <button class:on={kind === 'event'} aria-pressed={kind === 'event'} onclick={() => (kind = 'event')}>{tx('Events', 'Événements')}</button>
        </div>
        <input type="search" bind:value={find} placeholder={tx('Search', 'Rechercher')} aria-label={tx('Search', 'Rechercher')} enterkeyhint="search" autocomplete="off" />
        <div class="list">
          {#each list as l}
            <button class="row" disabled={full} onclick={() => ask({ do: 'launch', kind, id: l.id })}><span class="ic">{@html ico(l.icon)}</span><b>{l.name}</b></button>
          {:else}<p>{tx('Nothing by that name.', 'Rien à ce nom-là.')}</p>{/each}
        </div>
      </section>
    {/if}
  {/if}
</div>

<style>
  .top {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 56px;
    background: #1b1026;
  }
  h2 {
    margin: 0;
    font: 700 18px var(--label);
  }
  h3 {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    margin: 0 0 8px;
    font: 600 16px var(--ui);
  }
  small,
  p {
    font: 500 14px/1.4 var(--ui);
    color: var(--bone-dim);
  }
  p {
    margin: 8px 0 0;
  }
  p b {
    color: var(--bone);
  }
  section {
    padding: 14px 0;
  }
  section + section {
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }
  .top + section {
    padding-top: 4px;
  }
  .btn {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .big,
  p + .btn {
    width: 100%;
  }
  .big {
    min-height: 54px;
    font-size: 17px;
  }
  p + .btn {
    margin-top: 10px;
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .mine {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font: 600 16px/1.3 var(--ui);
  }
  .mine .btn {
    flex: none;
    max-width: 55%;
  }
  .x {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    margin-right: -10px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--bone-dim);
  }
  .seg {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    padding: 3px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: var(--r-m);
    background: rgba(0, 0, 0, 0.25);
  }
  .seg button {
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--r-s);
    background: none;
    font: 600 16px var(--ui);
    font-variant-numeric: tabular-nums;
    color: var(--bone-dim);
  }
  .seg .on {
    background: var(--bone);
    color: var(--ink);
  }
  .tabs {
    grid-template-columns: 1fr 1fr;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 9px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 6px;
    font: 600 14px var(--ui);
  }
  li i {
    width: 9px;
    height: 9px;
    border-radius: 3px;
    background: var(--c);
  }
  li :global(svg) {
    color: var(--slime);
  }
  .wait {
    border-style: dashed;
    color: var(--bone-dim);
  }
  .gone {
    opacity: 0.5;
  }
  input {
    width: 100%;
    height: 44px;
    margin-top: 8px;
    padding: 0 12px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: var(--r-m);
    background: rgba(0, 0, 0, 0.25);
    color: var(--bone);
    font: 500 16px var(--ui);
    -webkit-appearance: none;
    appearance: none;
  }
  input::placeholder {
    color: var(--bone-dim);
  }
  .list {
    margin-top: 6px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 48px;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
  }
  .row + .row {
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }
  button.row:active:not(:disabled) {
    background: rgba(255, 255, 255, 0.1);
  }
  button.row:disabled {
    opacity: 0.45;
  }
  .row b {
    flex: 1;
    min-width: 0;
    font: 600 16px/1.3 var(--ui);
  }
  .row .ic {
    flex: none;
    width: 24px;
    font-size: 20px;
    text-align: center;
    color: var(--candy);
  }
</style>
