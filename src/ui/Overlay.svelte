<script lang="ts">
  import { ico } from '../lib/icons'
  import { I, DISCO } from '../lib/theme'
  import { untrack } from 'svelte'
  import { scale, fade } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import { ui, scene, byId, game, crews as hasCrews } from '../lib/state.svelte'
  import { md, splitCard } from './md'
  import { tx, tr } from '../lib/settings.svelte'
  import { BOARD, QUEST_AT, TILE_INFO, questTiles, teamRanking, teamScore, crew, type TileKind } from '../lib/rules'
  import { tiles } from '../lib/layout'
  import { ITEMS } from '../lib/content'
  import Games from './Games.svelte'
  import Poll from './Poll.svelte'
  import Compass from './Compass.svelte'
  import Tug from './Tug.svelte'
  import Guide from './Guide.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { phones, waitingOn } from '../lib/phones.svelte'

  const TONE = { good: '#ffb000', bad: '#ff1f4b', scary: '#a35cff', party: '#3dff8a', neutral: '#00e5ff' }

  let now = $state(performance.now())
  $effect(() => {
    let raf = 0
    const loop = () => ((now = performance.now()), (raf = requestAnimationFrame(loop)))
    loop()
    return () => cancelAnimationFrame(raf)
  })

  let flash = $state(false)
  let lastScare = scene.scare
  $effect(() => {
    if (scene.scare !== lastScare) {
      lastScare = scene.scare
      flash = true
      setTimeout(() => (flash = false), 450)
    }
  })

  const p = $derived(ui.panel)
  const crews = $derived(game.started && hasCrews())
  const lost = $derived(Object.keys(waitingOn).filter((id) => !phones.online[id] && game.players.some((q) => q.id === id)))

  // The two roads of a fork, left and right as the arrows sit on screen, with what waits on each.
  const GOOD: TileKind[] = ['gift', 'jackpot', 'game', 'shop']
  const BAD: TileKind[] = ['trap', 'naughty', 'punch', 'krampus', 'duel', 'chimney']
  function roads() {
    const [main, side] = scene.fork ?? []
    const q = QUEST_AT[side]
    if (!q) return [{ o: 0, n: 0, good: [], bad: [] }, { o: 1, n: 0, good: [], bad: [] }]
    const info = (o: number, tile: number, kinds: TileKind[]) => {
      const count = (l: TileKind[]) => l.map((k) => ({ ...TILE_INFO[k], n: kinds.filter((x) => x === k).length })).filter((k) => k.n)
      return { o, x: tiles[tile].x, n: kinds.length, good: count(GOOD), bad: count(BAD) }
    }
    return [info(0, main, BOARD.slice(q.from + 1, q.to)), info(1, side, questTiles(q).map((t) => BOARD[t]))].sort((a, b) => a.x - b.x)
  }
</script>

{#snippet face(q: { avatar: string; color: string })}
  <span class="face" style="--c:{q.color}">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>
{/snippet}

{#if flash}<div class="flash" out:fade={{ duration: 400 }}></div>{/if}

{#if lost.length}
  <div class="lost pill lit" transition:fade={{ duration: 200 }}>
    {@html ico('📵')} {lost.map((id) => byId(id).name).join(', ')} · {tx('phone disconnected. Press Space to answer for them.', 'téléphone déconnecté. Espace pour répondre à sa place.')}
  </div>
{/if}

{#if p?.kind === 'guide'}
  <Guide panel={p} />
{:else if p}
  {#key p}
    {#if p.kind === 'card'}
      {@const text = splitCard(p.body, !!p.a)}
      <div class="scrim" style="--t:{TONE[p.tone]}" transition:fade={{ duration: 150 }}></div>
      <div class="middle">
        <article class="card glass" style="--c:{TONE[p.tone]}" in:scale={{ start: 0.92, duration: 280, easing: cubicOut }} out:scale={{ start: 0.96, duration: 140 }}>
          {#if p.sub}<p class="sub">{@html ico(p.sub)}</p>{/if}
          <div class="icon" class:star={p.icon === '🌟' || p.icon === '🔥'}>{@html ico(p.icon)}</div>
          <h1>{@html ico(p.title)}</h1>
          {#if text.flavor && text.flavor.replace('.', '').toLowerCase() !== p.title.toLowerCase()}<p class="flavor">{@html md(text.flavor)}</p>{/if}
          <p class="body">{@html md(text.action)}</p>
          {#if p.a}
            <div class="chips">
              <span class="pill choice lit">{@html md(p.a!)}</span>
              <span class="pill choice">{@html md(p.b!)}</span>
            </div>
          {/if}
          {#if p.who}
            <!-- Who has answered on their phone; then, when it's not secret, what they answered. -->
            <ul class="chips who">
              {#each p.who as w (w.pid)}
                <li class:on={w.mark !== ''}>
                  {@render face(byId(w.pid))}
                  {#key w.mark}<b in:scale={{ start: 1.4, duration: 220 }}>{@html ico(w.mark || '…')}</b>{/key}
                </li>
              {/each}
            </ul>
          {/if}
          {#if p.hint}<p class="hint">{@html ico(p.hint)}</p>{/if}
        </article>
      </div>
    {:else if p.kind === 'banner'}
      <div class="low">
        <div class="banner glass" style="--c:{p.player.color}" in:scale={{ start: 0.94, duration: 260 }} out:fade={{ duration: 150 }}>
          {@render face(p.player)}
          <div>
            <p class="your">{hasCrews() ? tx('At the reins', 'Au volant') : tx('Your turn', 'À toi de jouer')}</p>
            <h1>{p.player.name}</h1>
            <p class="hint">{@html ico('📱')} {tx('chooses on their phone', 'choisit sur son téléphone')}</p>
          </div>
          <p class="purse">
            <span>{@html ico(I.star)} {p.player.stars}</span><span>{@html ico(I.gift)} {p.player.gifts}</span>
            {#if p.player.items.length}<span>{@html ico(p.player.items.map((k) => ITEMS[k].icon).join(' '))}</span>{/if}
          </p>
        </div>
      </div>
    {:else if p.kind === 'fork'}
      {@const who = byId(p.who)}
      {#each untrack(roads) as r, side}
        {@const o = p.options[r.o]}
        <section class="road glass" class:right={side === 1} class:lit={p.index === r.o} class:off={p.index >= 0 && p.index !== r.o} style="--c:{r.o ? '#ff6ec4' : '#8fd8ff'}" in:scale={{ start: 0.94, duration: 260 }} out:fade={{ duration: 150 }}>
          <div class="icon">{@html ico(o.icon)}</div>
          <h2>{@html ico(o.label)}</h2>
          {#if r.n}<p class="len">{r.n} {tx('tiles', 'cases')}</p>{/if}
          <p class="promise">{@html ico(o.sub ?? '')}</p>
          {#each [[tx('To win', 'À gagner'), r.good], [tx('To fear', 'À craindre'), r.bad]] as [label, kinds]}
            {#if kinds.length}
              <p class="len">{label}</p>
              <div class="chips">
                {#each kinds as k}<span class="kind" style="--k:{(k as typeof r.good[0]).color}" title={tr((k as typeof r.good[0]).name)}>{@html ico((k as typeof r.good[0]).icon)} {(k as typeof r.good[0]).n}</span>{/each}
              </div>
            {/if}
          {/each}
        </section>
      {/each}
      <div class="low">
        <div class="ask pill" style="--c:{who.color}" in:scale={{ start: 0.94, duration: 260 }} out:fade={{ duration: 150 }}>
          {@render face(who)}<b>{@html ico(p.title)}</b><span>{who.name} {tx('chooses on their phone', 'choisit sur son téléphone')}</span>
        </div>
      </div>
    {:else if p.kind === 'pick'}
      <div class="low">
        <div class="pick glass" in:scale={{ start: 0.94, duration: 260 }} out:fade={{ duration: 120 }}>
          <div class="icon sm">{@html ico(p.icon)}</div>
          <h1>{@html ico(p.title)}</h1>
          <p class="body">{@html md(p.body)}</p>
          <div class="chips">
            {#each p.ids as id, i}
              {@const q = byId(id)}
              <div class="person pill" class:lit={i === p.index} class:off={p.index >= 0 && i !== p.index} style="--c:{q.color}">{@render face(q)}{q.name}</div>
            {/each}
          </div>
        </div>
      </div>
    {:else if p.kind === 'timer'}
      {@const left = Math.max(0, p.seconds - (now - p.start) / 1000)}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="middle">
        <div class="card glass" style="--c:var(--candy)" in:scale={{ start: 0.94, duration: 260 }} out:fade={{ duration: 150 }}>
          <div class="icon">{@html ico(p.icon)}</div>
          <h1>{@html ico(p.title)}</h1>
          <p class="body">{@html md(p.body)}</p>
          <div class="count" class:hurry={left < 5}>{Math.ceil(left)}</div>
          <div class="fuse"><div style="transform:scaleX({left / p.seconds})"></div></div>
        </div>
      </div>
    {:else if p.kind === 'poll'}
      <Poll panel={p} {now} />
    {:else if p.kind === 'compass'}
      <Compass panel={p} {now} />
    {:else if p.kind === 'tug'}
      <Tug panel={p} {now} />
    {:else if p.kind === 'final'}
      {@const rows = crews
        ? teamRanking(game).map((t) => ({ name: t.name, color: t.color, who: crew(game, t), ...teamScore(game, t) }))
        : p.ranking.map((q) => ({ name: q.name, color: q.color, who: [q], stars: q.stars, gifts: q.gifts }))}
      {#if !DISCO}<div class="scrim" style="--t:var(--candy)" transition:fade={{ duration: 300 }}></div>{/if}
      <div class="middle" class:side={DISCO}>
        <div class="final glass" style="--c:{rows[0].color}" in:scale={{ start: 0.92, duration: 420, easing: cubicOut }}>
          <div class="icon star">{@html ico('👑')}</div>
          <h1>{rows[0].name} {crews ? tx('win the night', 'gagnent la soirée') : tx('wins the night', 'gagne la soirée')}</h1>
          <ol>
            {#each rows as r, i}
              <li class="pill" class:lit={i === 0} style="--c:{r.color}">
                <b class="pos">{i + 1}</b>
                <span class="mates">{#each r.who as q}{@render face(q)}{/each}</span>
                <b class="nm">{r.name}</b>
                <span class="st">{#each [['🍺', 'sips'], ['🥃', 'shots'], ['🍻', 'bottoms']] as const as [icon, k]}<span>{@html ico(icon)} {r.who.reduce((n, q) => n + q[k], 0)}</span>{/each}</span>
                <b class="sl">{@html ico(I.star)} {r.stars}</b>
                <b class="sl">{@html ico(I.gift)} {r.gifts}</b>
              </li>
            {/each}
          </ol>
          <p class="hint">{tx('Press Space twice for a new game', 'Deux fois Espace pour une nouvelle partie')}</p>
        </div>
      </div>
    {:else}
      <Games panel={p} {now} />
    {/if}
  {/key}
{/if}

<style>
  .middle,
  .low {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
  /* The club's end screen leaves the left of the picture to the podium. */
  .side {
    justify-items: end;
    padding-right: calc(var(--u) * 2.5);
  }
  .side .final ol {
    width: calc(var(--u) * 43);
  }
  .low {
    place-items: end center;
    padding-bottom: calc(var(--u) * 2.5);
  }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: radial-gradient(ellipse at center, color-mix(in oklab, var(--t, transparent) 22%, transparent), color-mix(in oklab, var(--ink) 62%, transparent) 75%);
    pointer-events: none;
  }
  .flash {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: radial-gradient(circle, #fff 0%, #ff1f4b 60%, #000 100%);
    mix-blend-mode: screen;
    animation: strobe 0.45s steps(3) forwards;
  }
  @keyframes strobe {
    50% {
      opacity: 0.2;
    }
  }
  .lost {
    --c: var(--blood);
    position: fixed;
    z-index: 60;
    left: 50%;
    bottom: calc(var(--u) * 1.2);
    translate: -50% 0;
    padding: 0.7em 1.4em;
    font: 700 var(--fs-s) var(--label);
  }

  h1 {
    margin: 0;
    font: 400 var(--fs-xl) / 1 var(--display);
    text-wrap: balance;
  }
  p {
    margin: 0;
  }
  .icon {
    font-size: calc(var(--u) * 6);
    line-height: 1;
    color: color-mix(in oklab, var(--c, #fff) 60%, #fff);
  }
  .icon.sm {
    font-size: calc(var(--u) * 3.4);
  }
  /* A star bought, the winner: slow rays behind the icon. */
  .icon.star {
    position: relative;
    color: color-mix(in oklab, #ffe08a 75%, var(--c));
  }
  .icon.star::before {
    content: '';
    position: absolute;
    inset: -70%;
    z-index: -1;
    background: repeating-conic-gradient(rgba(255, 224, 138, 0.42) 0 12deg, transparent 12deg 30deg);
    -webkit-mask: radial-gradient(circle, #000 20%, transparent 70%);
    mask: radial-gradient(circle, #000 20%, transparent 70%);
    animation: spin 16s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
  .body {
    font: 600 calc(var(--u) * 1.75) / 1.32 var(--label);
    text-wrap: balance;
  }
  .body :global(strong) {
    color: color-mix(in oklab, var(--c) 55%, #fff);
  }
  .flavor {
    font: 500 var(--fs-m) / 1.35 var(--ui);
    color: var(--bone-dim);
    text-wrap: balance;
  }
  .sub,
  .your,
  .len {
    font: 700 var(--fs-s) / 1.2 var(--label);
    color: color-mix(in oklab, var(--c) 55%, #fff);
  }
  .hint {
    font: 500 var(--fs-m) / 1.3 var(--ui);
    color: var(--bone-dim);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(var(--u) * 0.7);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .off {
    opacity: 0.6;
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(var(--u) * 1.3);
    width: calc(var(--u) * 40);
    max-height: 94vh;
    padding: calc(var(--u) * 2.4) calc(var(--u) * 3);
    text-align: center;
  }
  .choice {
    padding: 0.65em 1.4em;
    font: 700 calc(var(--u) * 1.6) / 1.1 var(--label);
  }
  .choice.lit {
    --c: var(--candy);
  }
  .who li {
    display: grid;
    justify-items: center;
    gap: 0.3em;
    opacity: 0.45;
    transition: opacity 0.2s;
  }
  .who li.on {
    opacity: 1;
  }
  .who .face {
    width: calc(var(--u) * 3);
  }
  .who b {
    font: 800 var(--fs-m) / 1 var(--label);
  }

  .banner {
    display: flex;
    align-items: center;
    gap: calc(var(--u) * 1.6);
    padding: calc(var(--u) * 1) calc(var(--u) * 3) calc(var(--u) * 1) calc(var(--u) * 1.2);
    border-radius: calc(var(--u) * 6);
  }
  .banner .face {
    width: calc(var(--u) * 8.5);
  }
  .banner h1 {
    margin: 0.05em 0 0.12em;
    font-size: calc(var(--u) * 4.6);
  }
  .purse {
    display: grid;
    gap: 0.35em;
    margin-left: calc(var(--u) * 1.4);
    font: 800 var(--fs-l) / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }

  /* Both roads at the sides: the arrows on the board stay in view between them. */
  .road {
    position: fixed;
    z-index: 20;
    top: 50%;
    right: calc(50% + var(--u) * 11);
    translate: 0 -50%;
    width: calc(var(--u) * 16);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(var(--u) * 0.8);
    padding: calc(var(--u) * 1.6) calc(var(--u) * 1.2);
    text-align: center;
    pointer-events: none;
    transition: opacity 0.2s, transform 0.2s var(--out);
  }
  .road.right {
    right: auto;
    left: calc(50% + var(--u) * 11);
  }
  .road.lit {
    --fill: 45%;
    transform: scale(1.04);
  }
  .road .icon {
    font-size: calc(var(--u) * 4);
  }
  .road h2 {
    margin: 0;
    font: 400 calc(var(--u) * 2.2) / 1.1 var(--display);
    text-wrap: balance;
  }
  .promise {
    font: 600 var(--fs-m) / 1.3 var(--ui);
    text-wrap: balance;
  }
  .kind {
    padding: 0.4em 0.7em;
    border-radius: 999px;
    background: color-mix(in oklab, var(--k) 38%, transparent);
    font: 800 var(--fs-m) / 1 var(--label);
  }
  .ask {
    display: flex;
    align-items: center;
    gap: 0.8em;
    padding: 0.4em 1.6em 0.4em 0.4em;
    font: 600 var(--fs-m) var(--ui);
  }
  .ask .face {
    width: calc(var(--u) * 3.4);
  }
  .ask b {
    font: 400 calc(var(--u) * 2.2) / 1.1 var(--display);
  }

  .pick {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(var(--u) * 0.8);
    max-width: calc(var(--u) * 56);
    padding: calc(var(--u) * 1.6) calc(var(--u) * 2.4);
    text-align: center;
  }
  .pick .body {
    font-size: var(--fs-m);
  }
  .person {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.35em 1.2em 0.35em 0.35em;
    font: 700 var(--fs-m) var(--label);
    transition: transform 0.2s var(--out), opacity 0.2s;
  }
  .person .face {
    width: calc(var(--u) * 2.8);
  }
  .person.lit {
    transform: scale(1.12);
  }

  .count {
    font: 800 calc(var(--u) * 11) / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .count.hurry {
    color: var(--candy);
  }
  .fuse {
    align-self: stretch;
    height: 12px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }
  .fuse div {
    height: 100%;
    background: var(--candy);
    transform-origin: left;
  }

  .final {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(var(--u) * 1.1);
    padding: calc(var(--u) * 1.8) calc(var(--u) * 2.6);
    text-align: center;
  }
  .final .icon {
    font-size: calc(var(--u) * 3.6);
  }
  .final ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: calc(var(--u) * 0.45);
    width: calc(var(--u) * 56);
  }
  .final li {
    display: grid;
    grid-template-columns: calc(var(--u) * 2.4) auto 1fr auto calc(var(--u) * 5) calc(var(--u) * 5.4);
    align-items: center;
    gap: calc(var(--u) * 0.9);
    padding: calc(var(--u) * 0.25) calc(var(--u) * 1.2) calc(var(--u) * 0.25) calc(var(--u) * 0.6);
    font: 700 var(--fs-m) / 1 var(--label);
    text-align: left;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .final li .face {
    width: calc(var(--u) * 2.7);
  }
  .mates {
    display: flex;
    gap: 4px;
  }
  .pos {
    text-align: center;
  }
  .st {
    display: grid;
    grid-template-columns: repeat(3, calc(var(--u) * 3.4));
    font: 600 var(--fs-s) var(--ui);
    color: var(--bone-dim);
  }
  .sl {
    font-size: calc(var(--u) * 1.7);
    font-variant-numeric: tabular-nums;
  }
</style>
