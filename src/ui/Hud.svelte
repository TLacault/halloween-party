<script lang="ts">
  import { flip } from 'svelte/animate'
  import { fly } from 'svelte/transition'
  import { game, ui, current } from '../lib/state.svelte'
  import { ranking, clockTime, BOARD, TILE_INFO } from '../lib/rules'
  import { spotify } from '../lib/spotify.svelte'
  import { tx } from '../lib/settings.svelte'

  const ranked = $derived(ranking(game.players))
  const time = $derived(clockTime(game.round, game.rounds))
  const MOOD = $derived({
    night: { label: tx('Night', 'Nuit'), icon: '🌙' },
    blood: { label: tx('Blood Moon · sips x2', 'Lune de Sang · gorgées x2'), icon: '🌕' },
    blackout: { label: tx('Blackout', 'Coupure'), icon: '🔦' },
    rave: { label: tx('Graveyard Rave', 'Rave au cimetière'), icon: '🪩' },
    witching: { label: tx('Witching Hour · souls x2', 'Heure des sorcières · âmes x2'), icon: '🕛' },
  })
  const turnId = $derived(current()?.id)
</script>

<aside class="rail left">
  <h2>{tx('Souls', 'Âmes')}</h2>
  <ol>
    {#each ranked as p, i (p.id)}
      <li animate:flip={{ duration: 500 }} class:turn={p.id === turnId} style="--c:{p.color}">
        <span class="rank">{i + 1}</span>
        <div class="who">
          <span class="name">{p.name}</span>
          <span class="meta">
            🍺 {p.sips}{#if p.shots}&nbsp;· 🥃 {p.shots}{/if}{#if p.bottoms}&nbsp;· 🍻 {p.bottoms}{/if}
            · {TILE_INFO[BOARD[p.pos]].icon}
          </span>
          {#if p.effects.length}
            <span class="fx">{#each p.effects as e}<em>{e.label}</em>{/each}</span>
          {/if}
        </div>
        <span class="souls">{p.souls}</span>
      </li>
    {/each}
  </ol>
</aside>

<aside class="rail right">
  <div class="clock">
    <span class="time">{String(time.h).padStart(2, '0')}:{String(time.m).padStart(2, '0')}</span>
    <span class="round">{tx('Round', 'Tour')} {Math.min(game.round, game.rounds)} / {game.rounds}</span>
    <div class="bar"><div style="transform:scaleX({time.frac})"></div></div>
  </div>
  <div class="mood mood-{game.mood}">{MOOD[game.mood].icon} {MOOD[game.mood].label}</div>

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
  {#each ui.toasts as t (t.id)}
    <div class="toast" style="--c:{t.color}" in:fly={{ x: 60, duration: 300 }} out:fly={{ y: -20, duration: 300 }} animate:flip={{ duration: 300 }}>{t.text}</div>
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
    width: clamp(260px, 17vw, 400px);
    padding: clamp(16px, 1.6vw, 32px);
    display: flex;
    flex-direction: column;
    gap: 14px;
    pointer-events: none;
    z-index: 5;
  }
  .left {
    left: 0;
    background: linear-gradient(90deg, rgba(11, 6, 24, 0.85), rgba(11, 6, 24, 0));
  }
  .right {
    right: 0;
    align-items: flex-end;
    background: linear-gradient(270deg, rgba(11, 6, 24, 0.8), rgba(11, 6, 24, 0));
  }
  h2 {
    font: 400 clamp(28px, 2.2vw, 44px) / 1 var(--display);
    margin: 0;
    color: var(--candy);
  }
  ol {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 8px;
  }
  li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    border-radius: 14px 14px 14px 4px;
    background: rgba(22, 12, 42, 0.75);
    transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), background 0.3s;
  }
  li.turn {
    transform: translateX(10px) scale(1.04);
    background: color-mix(in oklab, var(--c) 28%, rgba(22, 12, 42, 0.9));
    box-shadow: 0 0 30px color-mix(in oklab, var(--c) 40%, transparent);
  }
  /* The player's colour lives on the rank disc, same as the ring under their pawn. */
  .rank {
    display: grid;
    place-items: center;
    width: 1.9em;
    height: 1.9em;
    border-radius: 50%;
    background: var(--c);
    color: var(--ink);
    font: 800 clamp(14px, 1vw, 20px) var(--ui);
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .name {
    font: 800 clamp(18px, 1.35vw, 28px) / 1.1 var(--ui);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    font-size: clamp(13px, 0.85vw, 17px);
    color: var(--bone-dim);
  }
  .fx {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;
  }
  .fx em {
    font-style: normal;
    font-size: clamp(11px, 0.75vw, 14px);
    padding: 1px 6px;
    border-radius: 6px;
    background: rgba(242, 234, 214, 0.1);
  }
  .souls {
    font: 400 clamp(28px, 2.2vw, 46px) / 1 var(--display);
    color: var(--bone);
    font-variant-numeric: tabular-nums;
  }
  .clock {
    text-align: right;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }
  .time {
    font: 400 clamp(56px, 4.6vw, 96px) / 1 var(--display);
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
  .mood-blood {
    background: var(--blood);
    color: #fff;
  }
  .mood-blackout {
    background: #000;
    border: 1px solid #333;
  }
  .mood-rave {
    background: linear-gradient(90deg, #ff3df2, #3dfff2, #ffe53d);
    color: var(--ink);
    animation: hue 2s linear infinite;
  }
  .mood-witching {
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
    background: rgba(11, 6, 24, 0.92);
    border: 2px solid var(--c);
    font-weight: 800;
    font-size: clamp(16px, 1.2vw, 26px);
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
