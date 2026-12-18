<script lang="ts">
  import { ico } from '../lib/icons'
  import { flip } from 'svelte/animate'
  import { fly } from 'svelte/transition'
  import { game, ui, current, crews as hasCrews } from '../lib/state.svelte'
  import { ranking, clockTime, teamRanking, teamScore, crew } from '../lib/rules'
  import { I } from '../lib/theme'
  import Tomb from './Tomb.svelte'
  import { spotify } from '../lib/spotify.svelte'
  import { tx } from '../lib/settings.svelte'

  const ranked = $derived(ranking(game.players))
  const time = $derived(clockTime(game.round, game.rounds))
  const MOOD = $derived({
    night: { label: tx('Silent Night', 'Douce nuit'), icon: '🌙' },
    mulled: { label: tx('Mulled Wine Fever · sips x2', 'Fièvre du vin chaud · gorgées x2'), icon: '🍷' },
    blizzard: { label: tx('Blizzard', 'Blizzard'), icon: '🌨️' },
    aurora: { label: tx('Northern Lights', 'Aurore boréale'), icon: '🌌' },
    midnight: { label: tx('Last hour · gifts x2', 'Dernière heure · cadeaux x2'), icon: '🕛' },
  })
  const turnId = $derived(current()?.id)
  const crews = $derived(hasCrews())
  const teams = $derived(crews ? teamRanking(game) : [])
</script>

<aside class="rail left">
  <h2>{tx('Ranking', 'Classement')} <small>{@html ico(I.star)} {tx('then', 'puis')} {@html ico(I.gift)}</small></h2>
  {#if crews}
    <ol>
      {#each teams as t, i (t.id)}
        {@const sc = teamScore(game, t)}
        <li class="crew" style="--c:{t.color}" animate:flip={{ duration: 500 }}>
          <div class="crewhead"><span>{i + 1}. {t.name}</span><b>{sc.stars} {@html ico(I.star)} · {sc.gifts} {@html ico(I.gift)}</b></div>
          {#each crew(game, t) as p (p.id)}<Tomb {p} turn={p.id === turnId} />{/each}
        </li>
      {/each}
    </ol>
  {:else}
    <ol>
      {#each ranked as p, i (p.id)}
        <li animate:flip={{ duration: 500 }}><Tomb {p} turn={p.id === turnId} /></li>
      {/each}
    </ol>
  {/if}
</aside>

<aside class="rail right">
  <div class="clock">
    <span class="time">{String(time.h).padStart(2, '0')}:{String(time.m).padStart(2, '0')}</span>
    <span class="round">{tx('Round', 'Tour')} {Math.min(game.round, game.rounds)} / {game.rounds}</span>
    <div class="bar"><div style="transform:scaleX({time.frac})"></div></div>
  </div>
  <div class="mood mood-{game.mood}">{@html ico(MOOD[game.mood].icon)} {@html ico(MOOD[game.mood].label)}</div>

  {#if spotify.track}
    <div class="music">
      {#if spotify.art}<img src={spotify.art} alt="" />{/if}
      <div>
        <span class="track">{spotify.track}</span>
        <span class="artist">{spotify.artist}</span>
      </div>
    </div>
  {/if}
</aside>

<div class="toasts">
  {#each ui.toasts.filter((t) => !t.pid) as t (t.id)}
    <div class="toast" style="--c:{t.color}" in:fly={{ x: 60, duration: 300 }} out:fly={{ y: -20, duration: 300 }} animate:flip={{ duration: 300 }}>{@html ico(t.text)}</div>
  {/each}
</div>

{#if ui.subtitle}
  <div class="subtitle" transition:fly={{ y: 20, duration: 250 }}>“{ui.subtitle}”</div>
{/if}

<style>
  .rail {
    position: fixed;
    top: 0;
    bottom: 0;
    width: clamp(290px, 19vw, 430px);
    padding: clamp(16px, 1.6vw, 32px);
    display: flex;
    flex-direction: column;
    gap: 14px;
    pointer-events: none;
    z-index: 5;
  }
  .left {
    left: 0;
    background: linear-gradient(90deg, color-mix(in oklab, var(--ink) 85%, transparent), color-mix(in oklab, var(--ink) 0%, transparent));
  }
  .right {
    right: 0;
    align-items: flex-end;
    background: linear-gradient(270deg, color-mix(in oklab, var(--ink) 80%, transparent), color-mix(in oklab, var(--ink) 0%, transparent));
  }
  h2 small {
    font-size: 0.75em;
    letter-spacing: 0.05em;
    color: var(--bone-dim);
    margin-left: 8px;
  }
  h2 {
    font: 700 clamp(14px, 1vw, 20px) / 1 var(--label);
    text-transform: uppercase;
    letter-spacing: 0.25em;
    margin: 0;
    color: var(--candy);
  }
  ol {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 10px;
  }
  li {
    list-style: none;
  }
  .crew {
    display: grid;
    gap: 6px;
    padding: 8px;
    border-radius: 20px;
    border: 2px solid color-mix(in oklab, var(--c) 60%, transparent);
    background: color-mix(in oklab, var(--c) 10%, transparent);
  }
  .crewhead {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 2px 6px;
    font: 700 clamp(12px, 0.8vw, 15px) var(--label);
    color: var(--bone);
  }
  .crewhead span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .crewhead b {
    flex: none;
  }
  .clock {
    text-align: right;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }
  .time {
    font: 800 clamp(44px, 3.8vw, 80px) / 1 var(--label);
    color: var(--bone);
    font-variant-numeric: tabular-nums;
    text-shadow: 0 0 30px rgba(255, 31, 75, 0.5);
  }
  .round {
    font-size: clamp(14px, 1vw, 20px);
    color: var(--bone-dim);
  }
  .bar {
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: rgba(242, 234, 214, 0.12);
    margin-top: 8px;
    overflow: hidden;
  }
  .bar div {
    height: 100%;
    background: linear-gradient(90deg, var(--candy), var(--blood));
    transform-origin: left;
    transition: transform 1.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .mood {
    padding: 8px 14px;
    border-radius: 999px;
    font-weight: 800;
    font-size: clamp(14px, 1vw, 20px);
    background: rgba(242, 234, 214, 0.08);
  }
  .mood-mulled {
    background: var(--blood);
    color: #fff;
  }
  .mood-blizzard {
    background: #000;
    border: 1px solid #333;
  }
  .mood-aurora {
    background: linear-gradient(90deg, #ff3df2, #3dfff2, #ffe53d);
    color: var(--ink);
    animation: hue 2s linear infinite;
  }
  .mood-midnight {
    background: var(--slime);
    color: var(--ink);
  }
  @keyframes hue {
    to {
      filter: hue-rotate(360deg);
    }
  }
  .music {
    margin-top: auto;
    display: flex;
    gap: 12px;
    align-items: center;
    max-width: 100%;
    text-align: right;
    flex-direction: row-reverse;
  }
  .music img {
    width: clamp(56px, 4.5vw, 96px);
    aspect-ratio: 1;
    border-radius: 10px;
    box-shadow: 0 0 30px rgba(163, 92, 255, 0.4);
  }
  .music div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .track {
    font-weight: 800;
    font-size: clamp(15px, 1.05vw, 22px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .artist {
    color: var(--bone-dim);
    font-size: clamp(13px, 0.9vw, 18px);
  }
  .toasts {
    position: fixed;
    right: clamp(280px, 18vw, 420px);
    bottom: 32px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    z-index: 30;
    pointer-events: none;
  }
  .toast {
    padding: 10px 18px;
    border-radius: 12px;
    background: color-mix(in oklab, var(--ink) 92%, transparent);
    border: 2px solid var(--c);
    font: 700 clamp(14px, 1vw, 20px) var(--label);
    box-shadow: 0 6px 30px rgba(0, 0, 0, 0.5);
  }
  .subtitle {
    position: fixed;
    left: 50%;
    bottom: 28px;
    transform: translateX(-50%);
    max-width: 50vw;
    text-align: center;
    font-size: clamp(18px, 1.4vw, 30px);
    font-style: italic;
    color: #e8ddff;
    text-shadow: 0 2px 12px #000, 0 0 30px rgba(163, 92, 255, 0.6);
    z-index: 25;
    pointer-events: none;
  }
</style>
