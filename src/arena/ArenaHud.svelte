<script lang="ts">
  // On top of a 3D game: what to do, who is still in, how long is left.
  import { fade, fly } from 'svelte/transition'
  import { ico } from '../lib/icons'
  import { tx } from '../lib/settings.svelte'
  import { game, type Panel } from '../lib/state.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { hud } from './hud.svelte'
  import { COLORS } from './sim'

  let { panel }: { panel: Extract<Panel, { kind: 'arena' }> } = $props()
  const NAMES: [string, string][] = [['Pink', 'Rose'], ['Blue', 'Bleu'], ['Gold', 'Or'], ['Green', 'Vert'], ['Orange', 'Orange']]
  const players = $derived(game.players.filter((p) => panel.game && p))
  const winner = $derived(panel.phase === 'done' ? game.players.find((p) => !panel.out.includes(p.id)) : null)
  const count = $derived(Math.ceil(-hud.t))
</script>

<div class="arena" data-ui>
  <header class="glass" in:fly={{ y: -30, duration: 300 }}>
    <span class="ic">{@html ico(panel.icon)}</span>
    <h2>{panel.title}</h2>
    {#if panel.phase === 'play'}<b class="left" class:hurry={hud.left < 10}>{Math.ceil(hud.left)}</b>{/if}
  </header>

  {#if panel.phase === 'intro'}
    <div class="how glass" out:fade={{ duration: 200 }}>
      <p>{panel.text}</p>
      <small>{tx('Try your phone out now', 'Essaie ton téléphone maintenant')}</small>
      <i style="--p:{Math.max(0, Math.min(1, -hud.t / 7))}"></i>
    </div>
    {#if count <= 3 && count > 0}{#key count}<strong class="count" in:fade={{ duration: 120 }}>{count}</strong>{/key}{/if}
  {/if}
  {#if panel.game === 'color' && hud.call >= 0 && panel.phase === 'play'}
    <div class="call glass lit" style="--c:{COLORS[hud.call]}">
      {tx(...NAMES[hud.call])}
      <i style="--p:{Math.max(0, hud.clock / hud.clockMax)}"></i>
    </div>
  {/if}
  {#if winner}
    <div class="win glass lit" style="--c:{winner.color}" in:fly={{ y: 40, duration: 350 }}>{tx(`${winner.name} wins!`, `${winner.name} gagne !`)}</div>
  {/if}

  <ul>
    {#each players as p (p.id)}
      {#if panel.phase !== 'done'}
        <li class="pill" class:out={panel.out.includes(p.id)} class:lit={hud.holder === p.id} style="--c:{p.color}">
          {#if portraits[p.avatar]}<img src={portraits[p.avatar]} alt="" />{/if}{p.name}
          {#if panel.scores[p.id] !== undefined}<b>{panel.scores[p.id]}</b>{/if}
        </li>
      {/if}
    {/each}
  </ul>
</div>

<style>
  .arena { position: fixed; inset: 0; pointer-events: none; z-index: 30; }
  header { position: absolute; top: 2.4vh; left: 50%; translate: -50%; display: flex; align-items: center; gap: 0.6em; padding: 0.45em 1.2em; font-size: clamp(20px, 1.7vw, 36px); }
  h2 { margin: 0; font: 400 1.15em var(--display); }
  .ic { display: grid; color: var(--candy); }
  .left { font: 800 1em var(--label); font-variant-numeric: tabular-nums; min-width: 2ch; text-align: right; }
  .hurry { color: var(--blood); }
  .how { position: absolute; bottom: 13vh; left: 50%; translate: -50%; padding: 1em 1.6em; text-align: center; max-width: min(46em, 80vw); overflow: hidden; }
  .how p { margin: 0 0 0.3em; font: 700 clamp(20px, 1.6vw, 34px) / 1.25 var(--ui); text-wrap: balance; }
  .how small { font: 500 clamp(14px, 0.95vw, 20px) var(--ui); color: var(--bone-dim); }
  i { position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background: var(--candy); transform-origin: left; transform: scaleX(var(--p)); transition: transform 0.12s linear; }
  .count { position: absolute; inset: 0; display: grid; place-items: center; font: 400 26vh var(--display); color: var(--candy); text-shadow: 0 8px 40px rgba(0, 0, 0, 0.6); }
  .call { position: absolute; top: 13vh; left: 50%; translate: -50%; padding: 0.25em 1em 0.35em; font: 400 clamp(44px, 5vw, 104px) var(--display); color: #fff; text-shadow: 0 3px 12px rgba(0, 0, 0, 0.5); overflow: hidden; }
  .call i { background: #fff; }
  .win { position: absolute; bottom: 12vh; left: 50%; translate: -50%; padding: 0.3em 1em 0.4em; font: 400 clamp(36px, 4vw, 84px) var(--display); }
  ul { position: absolute; bottom: 2.4vh; left: 0; right: 0; margin: 0; padding: 0 2vw; list-style: none; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6em; }
  li { display: flex; align-items: center; gap: 0.5em; padding: 0.3em 1em 0.3em 0.4em; font: 700 clamp(14px, 0.95vw, 20px) var(--label); transition: opacity 0.3s, filter 0.3s; }
  li img { width: 1.9em; height: 1.9em; border-radius: 50%; object-fit: cover; }
  li b { color: var(--candy); font-variant-numeric: tabular-nums; }
  .out { opacity: 0.4; filter: grayscale(1); text-decoration: line-through; }
</style>
