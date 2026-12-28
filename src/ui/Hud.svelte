<script lang="ts">
  import { ico } from '../lib/icons'
  import { flip } from 'svelte/animate'
  import { fly, scale } from 'svelte/transition'
  import { game, ui, current, vehicle, crews as hasCrews } from '../lib/state.svelte'
  import { ranking, teamRanking, teamScore, crew, distances, nextStar, ZONES, ZONE_INFO } from '../lib/rules'
  import { I, DISCO } from '../lib/theme'
  import Tomb from './Tomb.svelte'
  import { spotify } from '../lib/spotify.svelte'
  import { tx, tr } from '../lib/settings.svelte'

  const ranked = $derived(ranking(game.players))
  const MOOD = $derived({
    night: { label: DISCO ? tx('Dancefloor open', 'Piste ouverte') : tx('Silent Night', 'Douce nuit'), icon: '🌙' },
    mulled: { label: DISCO ? tx('Open bar · sips x2', 'Open bar · gorgées x2') : tx('Mulled Wine Fever · sips x2', 'Fièvre du vin chaud · gorgées x2'), icon: '🍷' },
    blizzard: { label: DISCO ? tx('Smoke machine', 'Machine à fumée') : tx('Blizzard', 'Blizzard'), icon: '🌨️' },
    aurora: { label: DISCO ? tx('Laser show', 'Show laser') : tx('Northern Lights', 'Aurore boréale'), icon: '🌌' },
    fever: { label: tx('Last round · gifts x2', 'Dernier tour · cadeaux x2'), icon: '🔥' },
    evil: { label: tx('Cursed presents', 'Cadeaux maudits'), icon: '😈' },
    blackout: { label: tx('Blackout', 'Panne de courant'), icon: '🔦' },
    rush: { label: tx('Rush hour · +3 tiles', 'Heure de pointe · +3 cases'), icon: '⚡' },
  })
  const COLOR = { night: '#d9ccff', mulled: '#ff5a7a', blizzard: '#a9d8ff', aurora: '#5cf0d0', fever: '#ff8a3d', evil: '#b07bff', blackout: '#8f9bb8', rush: '#ffd23f' }
  const turnId = $derived(current()?.id)
  const crews = $derived(hasCrews())
  const teams = $derived(crews ? teamRanking(game) : [])
  const pos = $derived(current() ? vehicle(current()).pos : 0)
  const away = $derived(game.stars.length ? distances(pos)[nextStar(game, pos)] : 0)

  // A short announcement at the top that never stops the game: a new round, a new district.
  type Moment = { icon: string; title: string; text: string; color: string }
  let moment = $state<Moment | null>(null)
  let hide = 0
  function show(m: Moment) {
    moment = m
    clearTimeout(hide)
    hide = setTimeout(() => (moment = null), 3400)
  }
  let round = game.round
  $effect(() => {
    if (game.round === round) return
    round = game.round
    const left = game.rounds - round
    // The last round has its own card.
    if (left > 0) show({ icon: '🔔', title: `${tx('Round', 'Tour')} ${round}`, text: left === 1 ? tx('one more after this one', 'encore un après celui-ci') : tx(`${left} more after this one`, `encore ${left} après celui-ci`), color: 'var(--candy)' })
  })
  let seen = { id: current()?.id, zone: ZONES[pos] }
  $effect(() => {
    const now = { id: turnId, zone: ZONES[pos] }
    const entered = now.id === seen.id && now.zone !== seen.zone && now.zone
    seen = now
    if (!entered) return
    const z = ZONE_INFO[entered]
    show({ icon: z.icon, title: tr(z.name), text: tr(z.text), color: z.color })
  })
  // The round has its moment above: no toast on top of it.
  const toasts = $derived(ui.toasts.filter((t) => !t.pid && !/^(Tour|Round) \d/.test(t.text)))
</script>

<aside class="rail left" style="--row:{game.players.length > 7 || crews ? 2 : 2.6}">
  {#if crews}
    <ol>
      {#each teams as t (t.id)}
        {@const sc = teamScore(game, t)}
        <li class="crew glass" style="--c:{t.color}" animate:flip={{ duration: 500 }}>
          <div class="crewhead"><span>{t.name}</span><b>{sc.stars} {@html ico(I.star)} {sc.gifts} {@html ico(I.gift)}</b></div>
          {#each crew(game, t) as p (p.id)}<Tomb {p} turn={p.id === turnId} />{/each}
        </li>
      {/each}
    </ol>
  {:else}
    <ol>
      {#each ranked as p (p.id)}
        <li animate:flip={{ duration: 500 }}><Tomb {p} turn={p.id === turnId} /></li>
      {/each}
    </ol>
  {/if}
</aside>

<aside class="rail right">
  <div class="chip pill round">{tx('Round', 'Tour')} {Math.min(game.round, game.rounds)}/{game.rounds}</div>
  <div class="chip pill" class:lit={game.mood !== 'night'} style="--c:{COLOR[game.mood]}">{@html ico(MOOD[game.mood].icon)} {@html ico(MOOD[game.mood].label)}</div>
  {#if away}
    <div class="chip pill" style="--c:#ffd23f">{@html ico(I.star)} {away === 1 ? tx('one tile ahead', 'à une case') : tx(`${away} tiles ahead`, `à ${away} cases`)}</div>
  {/if}

  {#if spotify.track}
    <div class="music pill">
      {#if spotify.art}<img src={spotify.art} alt="" />{/if}
      <div>
        <span class="track">{spotify.track}</span>
        <span class="artist">{spotify.artist}</span>
      </div>
    </div>
  {/if}
</aside>

{#if moment}
  {#key moment}
    <div class="moment glass" style="--c:{moment.color}" in:scale={{ start: 0.94, duration: 280 }} out:fly={{ y: -24, duration: 200 }}>
      <span class="micon">{@html ico(moment.icon)}</span>
      <div><h2>{@html ico(moment.title)}</h2><p>{@html ico(moment.text)}</p></div>
    </div>
  {/key}
{/if}

<div class="toasts">
  {#each toasts as t (t.id)}
    <div class="chip pill" style="--c:{t.color}" in:fly={{ x: 60, duration: 300 }} out:fly={{ y: -20, duration: 200 }} animate:flip={{ duration: 300 }}>{@html ico(t.text)}</div>
  {/each}
</div>

<style>
  .rail {
    position: fixed;
    top: 0;
    bottom: 0;
    padding: calc(var(--u) * 1.5);
    display: flex;
    flex-direction: column;
    gap: calc(var(--u) * 0.6);
    pointer-events: none;
    z-index: 5;
  }
  .left {
    left: 0;
    width: calc(var(--u) * 22);
  }
  .right {
    right: 0;
    align-items: flex-end;
  }
  ol {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: calc(var(--u) * 0.55);
  }
  .crew {
    display: grid;
    gap: calc(var(--u) * 0.3);
    padding: calc(var(--u) * 0.45);
    border-radius: calc(var(--u) * 1.6);
  }
  /* Glass on glass blurs nothing and costs a pass per row. */
  .crew :global(.pill) {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
  }
  .crewhead {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 0 0.6em;
    font: 700 var(--fs-s) / 1.2 var(--label);
  }
  .crewhead span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .crewhead b {
    flex: none;
  }
  .chip {
    padding: 0.55em 1.1em;
    font: 700 var(--fs-s) / 1.2 var(--label);
    white-space: nowrap;
  }
  .round {
    font-size: var(--fs-m);
    font-variant-numeric: tabular-nums;
  }
  .music {
    margin-top: auto;
    display: flex;
    gap: 0.8em;
    align-items: center;
    max-width: calc(var(--u) * 20);
    padding: 0.4em 1.4em 0.4em 0.4em;
    font-size: var(--fs-s);
  }
  .music img {
    width: calc(var(--u) * 3);
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .music div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .track,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .track {
    font-weight: 800;
  }
  .artist {
    color: var(--bone-dim);
  }
  .moment {
    position: fixed;
    top: calc(var(--u) * 1.5);
    left: 50%;
    translate: -50% 0;
    z-index: 18;
    display: flex;
    align-items: center;
    gap: calc(var(--u) * 1.2);
    padding: calc(var(--u) * 0.9) calc(var(--u) * 2.4) calc(var(--u) * 0.9) calc(var(--u) * 1.6);
    pointer-events: none;
    white-space: nowrap;
  }
  .micon {
    font-size: var(--fs-xl);
    line-height: 1;
    color: color-mix(in oklab, var(--c) 65%, #fff);
  }
  .moment h2 {
    margin: 0;
    font: 400 calc(var(--u) * 2.8) / 1.1 var(--display);
  }
  .moment p {
    margin: 0.2em 0 0;
    font: 600 var(--fs-m) / 1.2 var(--ui);
  }
  .toasts {
    position: fixed;
    right: calc(var(--u) * 1.5);
    bottom: calc(var(--u) * 6);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    z-index: 30;
    pointer-events: none;
  }
</style>
