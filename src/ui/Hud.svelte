<script lang="ts">
  import { ico } from '../lib/icons'
  import { flip } from 'svelte/animate'
  import { fly, scale } from 'svelte/transition'
  import { game, ui, scene, current, vehicle, crews as hasCrews } from '../lib/state.svelte'
  import { ranking, teamRanking, teamScore, crew, distances, nextStar, ZONES, ZONE_INFO } from '../lib/rules'
  import { I, DISCO } from '../lib/theme'
  import Tomb from './Tomb.svelte'
  import { tx, tr } from '../lib/settings.svelte'

  const MOOD = $derived({
    night: { label: DISCO ? tx('Dancefloor open', 'Piste ouverte') : tx('Silent Night', 'Douce nuit'), icon: '🌙' },
    mulled: { label: DISCO ? tx('Open bar · sips x2', 'Open bar · gorgées x2') : tx('Mulled Wine Fever · sips x2', 'Fièvre du vin chaud · gorgées x2'), icon: '🍷' },
    blizzard: { label: DISCO ? tx('Smoke machine', 'Machine à fumée') : tx('Blizzard', 'Blizzard'), icon: '🌨️' },
    aurora: { label: DISCO ? tx('Laser show', 'Show laser') : tx('Northern Lights', 'Aurore boréale'), icon: '🌌' },
    fever: { label: tx('Last round · gifts x2', 'Dernier tour · cadeaux x2'), icon: '🔥' },
    evil: { label: tx('Cursed gifts and stars', 'Cadeaux et étoiles maudits'), icon: '😈' },
    blackout: { label: tx('Blackout', 'Panne de courant'), icon: '🔦' },
    rush: { label: tx('Rush hour · +3 tiles', 'Heure de pointe · +3 cases'), icon: '⚡' },
  })
  const COLOR = { night: '#d9ccff', mulled: '#ff5a7a', blizzard: '#a9d8ff', aurora: '#5cf0d0', fever: '#ff8a3d', evil: '#b07bff', blackout: '#8f9bb8', rush: '#ffd23f' }
  const turnId = $derived(current()?.id)
  const crews = $derived(hasCrews())
  const rows = $derived(
    crews
      ? teamRanking(game).map((t) => ({ id: t.id, ps: crew(game, t), color: t.color, ...teamScore(game, t) }))
      : ranking(game.players).map((p) => ({ id: p.id, ps: [p], color: p.color, stars: p.stars, gifts: p.gifts })),
  )
  const pos = $derived(current() ? vehicle(current()).pos : 0)
  // These panels need the whole screen.
  const busy = $derived(['poll', 'live', 'guide', 'compass', 'tug', 'crowd'].includes(ui.panel?.kind ?? ''))
  // Cards and lists may be as tall as the screen: the round makes way.
  const tall = $derived(busy || ['card', 'timer', 'menu', 'hits', 'hotskull', 'final'].includes(ui.panel?.kind ?? ''))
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
    if (left > 0) show({ icon: '🔔', title: `${tx('Round', 'Tour')} ${round}`, text: left === 1 ? tx('One left after this one', 'Plus qu\'un après celui-là') : tx(`${left} left after this one`, `Encore ${left} après celui-là`), color: 'var(--candy)' })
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

<!-- Votes and phone games need the whole screen: the scoreboard steps aside. -->
<aside class="rail left" class:away={busy}>
  <div class="board glass" class:few={rows.length < 9}>
    <header>
      <span>{crews ? tx('Crews', 'Équipes') : tx('Players', 'Joueurs')}</span>
      <span class="star">{@html ico(I.star)}</span><span>{@html ico(I.gift)}</span>
    </header>
    {#each rows as r (r.id)}
      <div class="slot" animate:flip={{ duration: 500 }}><Tomb {...r} turn={turnId} /></div>
    {/each}
  </div>
</aside>

<aside class="rail right" class:away={tall}>
  <div class="status glass">
    <b>{tx('Round', 'Tour')} {Math.min(game.round, game.rounds)}<small>/{game.rounds}</small></b>
    <span style="--c:{COLOR[game.mood]}">{@html ico(MOOD[game.mood].icon)}{@html ico(MOOD[game.mood].label)}</span>
    {#if away}
      <span style="--c:var(--candy)">{@html ico(I.star)}{away === 1 ? tx('1 tile away', 'à 1 case') : tx(`${away} tiles away`, `à ${away} cases`)}</span>
    {/if}
  </div>
</aside>

{#if moment && !busy && !scene.wide}
  {#key moment}
    <div class="moment glass" style="--c:{moment.color}" in:scale={{ start: 0.94, duration: 280 }} out:fly={{ y: -24, duration: 200 }}>
      <span class="micon">{@html ico(moment.icon)}</span>
      <div><h2>{@html ico(moment.title)}</h2><p>{@html ico(moment.text)}</p></div>
    </div>
  {/key}
{/if}

<div class="toasts">
  {#each toasts as t (t.id)}
    <div class="toast glass" style="--c:{t.color}" in:fly={{ x: 60, duration: 300 }} out:fly={{ y: -20, duration: 200 }} animate:flip={{ duration: 300 }}><i class="bar"></i><span>{@html ico(t.text)}</span></div>
  {/each}
</div>

<style>
  .rail {
    position: fixed;
    top: 0;
    bottom: 0;
    padding: var(--s4);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    pointer-events: none;
    z-index: 5;
    transition: opacity 0.2s, transform 0.3s var(--out);
  }
  .left {
    left: 0;
  }
  .right {
    right: 0;
    align-items: flex-end;
  }
  .rail.away {
    opacity: 0;
    transform: translateY(calc(var(--u) * -1));
  }

  .board {
    --row: calc(var(--u) * 2.9);
    display: grid;
    grid-template-columns: auto auto minmax(calc(var(--u) * 9.6), 1fr) minmax(calc(var(--u) * 2), auto) minmax(calc(var(--u) * 2.6), auto);
    column-gap: var(--s2);
    padding: var(--s1);
  }
  .board.few {
    --row: calc(var(--u) * 3.4);
  }
  header,
  .slot {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
  }
  header {
    align-items: center;
    padding: var(--s1) var(--s2);
    font: 600 var(--fs-s) / 1.4 var(--ui);
    color: var(--bone-dim);
  }
  header span {
    text-align: right;
  }
  header span:first-child {
    grid-column: 1 / 4;
    text-align: left;
  }
  .star {
    color: var(--candy);
  }

  .status {
    display: flex;
    align-items: center;
    font: 600 var(--fs-m) / 1.2 var(--ui);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .status > * {
    display: flex;
    align-items: center;
    gap: 0.45em;
    padding: var(--s2) var(--s3);
  }
  .status > * + * {
    border-left: 1px solid rgba(255, 255, 255, 0.12);
  }
  .status b {
    gap: 0;
    font-weight: 700;
  }
  small {
    font-size: 1em;
    color: var(--bone-dim);
  }
  .status :global(svg) {
    color: var(--c);
  }

  .moment {
    position: fixed;
    top: var(--s4);
    left: 50%;
    translate: -50% 0;
    z-index: 18;
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s3) var(--s5) var(--s3) var(--s4);
    pointer-events: none;
    white-space: nowrap;
  }
  .micon {
    font-size: calc(var(--u) * 3.4);
    line-height: 1;
    color: color-mix(in oklab, var(--c) 80%, #fff);
  }
  .moment h2 {
    margin: 0;
    font: 400 calc(var(--u) * 2.4) / 1.1 var(--display);
  }
  .moment p {
    margin: 0.2em 0 0;
    font: 500 var(--fs-m) / 1.25 var(--ui);
    color: var(--bone-dim);
  }

  .toasts {
    position: fixed;
    right: var(--s4);
    top: calc(var(--u) * 8);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--s1);
    z-index: 30;
    pointer-events: none;
  }
  .toast {
    display: flex;
    align-items: center;
    gap: var(--s2);
    max-width: calc(var(--u) * 24.5);
    padding: var(--s2) var(--s3);
    font: 600 var(--fs-m) / 1.25 var(--ui);
  }
</style>
