<script lang="ts">
  import { ico } from '../lib/icons'
  import { I, DISCO } from '../lib/theme'
  import { untrack } from 'svelte'
  import { scale, fade } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import { ui, scene, byId, game, boardFree, crews as hasCrews } from '../lib/state.svelte'
  import { md, splitCard } from './md'
  import { tx, tr } from '../lib/settings.svelte'
  import { BOARD, QUEST_AT, TILE_INFO, questTiles, teamRanking, teamScore, crew, type TileKind } from '../lib/rules'
  import { tiles } from '../lib/layout'
  import { ITEMS } from '../lib/content'
  import Games from './Games.svelte'
  import Poll from './Poll.svelte'
  import Compass from './Compass.svelte'
  import Tug from './Tug.svelte'
  import Crowd from './Crowd.svelte'
  import Guide from './Guide.svelte'
  import Pops from './Pops.svelte'
  import { portraits } from '../scene/portraits.svelte'
  import { phones, waitingOn } from '../lib/phones.svelte'

  const DRINKS = [['🍺', 'sips', ['sips', 'gorgées']], ['🥃', 'shots', ['shots', 'shots']], ['🍻', 'bottoms', ['bottoms up', 'culs secs']]] as const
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
  /** Someone asked for the whole board: what is waiting on a phone makes way. */
  const wide = $derived(boardFree() && scene.wide ? byId(scene.wide) : undefined)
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

{#snippet face(q: { avatar: string })}
  <span class="face">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>
{/snippet}

{#if flash}<div class="flash" out:fade={{ duration: 400 }}></div>{/if}

{#if lost.length}
  <div class="lost pill" transition:fade={{ duration: 200 }}>
    {@html ico('📵')}
    {lost.map((id) => byId(id).name).join(', ')}
    {lost.length > 1 ? tx('dropped off. Space answers for them.', 'n\'ont plus de réseau. Espace pour répondre à leur place.') : tx('dropped off. Space answers for them.', 'n\'a plus de réseau. Espace pour répondre à sa place.')}
  </div>
{/if}

<Pops />
{#if wide}
  <div class="wide glass" transition:fade={{ duration: 200 }}>{@html ico('👁')} <span>{tx('Whole board', 'Tout le plateau')}</span> <span class="who" style="--c:{wide.color}">{wide.name}</span></div>
{/if}

<div class="panels" class:aside={!!wide}>
{#if p?.kind === 'guide'}
  <Guide panel={p} />
{:else if p}
  {#key p}
    {#if p.kind === 'card'}
      {@const text = splitCard(p.body, !!p.a)}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="middle">
        <article class="card glass" style="--c:{TONE[p.tone]}" in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 140 }}>
          <header>
            <div class="icon">{@html ico(p.icon)}</div>
            <div>
              {#if p.sub}<p class="sub">{@html ico(p.sub)}</p>{/if}
              <h1>{@html ico(p.title)}</h1>
            </div>
          </header>
          {#if text.flavor && text.flavor.replace('.', '').toLowerCase() !== p.title.toLowerCase()}<p class="flavor">{@html md(text.flavor)}</p>{/if}
          <p class="body">{@html md(text.action)}</p>
          {#if p.a}
            <div class="choices">{#each [p.a, p.b!] as o}<div><p>{@html md(o)}</p></div>{/each}</div>
          {/if}
          {#if p.who}
            <!-- Who has answered on their phone; then, when it's not secret, what they answered. -->
            <ul class="answers">
              {#each p.who as w (w.pid)}
                {@const q = byId(w.pid)}
                <li class:off={!w.mark}><span class="who" style="--c:{q.color}">{q.name}</span> {#key w.mark}<b in:scale={{ start: 1.25, duration: 200 }}>{@html ico(w.mark || '…')}</b>{/key}</li>
              {/each}
            </ul>
          {/if}
          {#if p.hint}<p class="hint">{@html ico(p.hint)}</p>{/if}
        </article>
      </div>
    {:else if p.kind === 'banner'}
      <div class="low">
        <div class="banner glass" in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 150 }}>
          {@render face(p.player)}
          <div>
            <p class="sub">{hasCrews() ? tx('At the reins', 'Au volant') : tx('Your turn', 'À toi de jouer')}</p>
            <h1 class="who" style="--c:{p.player.color}">{p.player.name}</h1>
            <p class="hint">{@html ico('📱')} {tx('Look at your phone', 'Regarde ton téléphone')}</p>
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
        <section class="road glass" class:right={side === 1} class:inv={p.index === r.o} class:off={p.index >= 0 && p.index !== r.o} in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 150 }}>
          <h2>{@html ico(o.icon)} {@html ico(o.label)}</h2>
          <p class="promise">{@html ico(o.sub ?? '')}</p>
          {#if r.n}
            <dl>
              <dt>{tx('Length', 'Longueur')}</dt><dd>{r.n} {tx('tiles', 'cases')}</dd>
              {#each [[tx('To win', 'À gagner'), r.good], [tx('Watch out', 'Attention à'), r.bad]] as [label, kinds]}
                {#if kinds.length}
                  <dt>{label}</dt>
                  <dd>{#each kinds as k}{@const t = k as typeof r.good[0]}<span title={tr(t.name)}>{@html ico(t.icon)} {t.n}</span>{/each}</dd>
                {/if}
              {/each}
            </dl>
          {/if}
        </section>
      {/each}
      <div class="low">
        <div class="ask glass" in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 150 }}>
          {@render face(who)}
          <div><h2>{@html ico(p.title)}</h2><p class="hint">{@html ico('📱')} {who.name} {tx('is choosing', 'choisit')}</p></div>
        </div>
      </div>
    {:else if p.kind === 'pick'}
      <div class="low" class:beside={p.ids.length > 4 && p.ids.length < 7}>
        <div class="pick glass" class:few={p.ids.length < 7} in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 120 }}>
          <h2>{@html ico(p.icon)} {@html ico(p.title)}</h2>
          <p class="promise">{@html md(p.body)}</p>
          <ul>
            {#each p.ids as id, i}
              {@const q = byId(id)}
              <li class:inv={i === p.index} class:off={p.index >= 0 && i !== p.index} style="--c:{q.color}">{#if p.ids.length < 7}{@render face(q)}{/if}<span class="who" style:font-size="{Math.min(1, 10 / q.name.length)}em">{q.name}</span></li>
            {/each}
          </ul>
        </div>
      </div>
    {:else if p.kind === 'timer'}
      {@const left = Math.max(0, p.seconds - (now - p.start) / 1000)}
      <div class="scrim" transition:fade={{ duration: 150 }}></div>
      <div class="middle">
        <div class="card glass" style="--c:var(--candy)" in:scale={{ start: 0.96, duration: 220, easing: cubicOut }} out:fade={{ duration: 150 }}>
          <header>
            <div class="icon">{@html ico(p.icon)}</div>
            <h1>{@html ico(p.title)}</h1>
            <b class="count" class:hurry={left < 5}>{Math.ceil(left)}</b>
          </header>
          <div class="fuse"><div style="transform:scaleX({left / p.seconds})"></div></div>
          <p class="body">{@html md(p.body)}</p>
        </div>
      </div>
    {:else if p.kind === 'poll'}
      <Poll panel={p} {now} />
    {:else if p.kind === 'compass'}
      <Compass panel={p} {now} />
    {:else if p.kind === 'tug'}
      <Tug panel={p} {now} />
    {:else if p.kind === 'crowd'}
      <Crowd panel={p} {now} />
    {:else if p.kind === 'final'}
      {@const rows = crews
        ? teamRanking(game).map((t) => ({ names: crew(game, t).map((q) => q.name).join(' · '), title: t.name, color: t.color, who: crew(game, t), ...teamScore(game, t) }))
        : p.ranking.map((q) => ({ names: q.name, title: q.name, color: q.color, who: [q], stars: q.stars, gifts: q.gifts }))}
      {#if !DISCO}<div class="scrim" transition:fade={{ duration: 300 }}></div>{/if}
      <div class="middle" class:side={DISCO}>
        <div class="final glass" style="--row:min(calc(var(--u) * 3.4), calc(var(--u) * {36 / rows.length}))" in:scale={{ start: 0.96, duration: 320, easing: cubicOut }}>
          <h1>{rows[0].title} {crews ? tx('win the night', 'gagnent la soirée') : tx('wins the night', 'gagne la soirée')}</h1>
          <table>
            <thead>
              <tr>
                <th></th><th></th>
                <th>{@html ico(I.star)}</th><th>{@html ico(I.gift)}</th>
                {#each DRINKS as [icon, , label]}<th class="st"><span title={tx(label[0], label[1])}>{@html ico(icon)}</span></th>{/each}
              </tr>
            </thead>
            <tbody>
              {#each rows as r, i}
                <tr class:inv={i === 0}>
                  <td>{i + 1}</td>
                  <th><span class="who" style="--c:{r.color}"><span class="nm">{r.names}</span></span></th>
                  <td>{r.stars}</td><td>{r.gifts}</td>
                  {#each DRINKS as [, k]}<td class="st">{r.who.reduce((n, q) => n + q[k], 0)}</td>{/each}
                </tr>
              {/each}
            </tbody>
          </table>
          <p class="hint key">{#each DRINKS as [icon, , label]}<span>{@html ico(icon)} {tx(label[0], label[1])}</span>{/each}<span class="again"><kbd>{tx('Space', 'Espace')}</kbd> {tx('twice to play again', 'deux fois pour rejouer')}</span></p>
        </div>
      </div>
    {:else}
      <Games panel={p} {now} />
    {/if}
  {/key}
{/if}
</div>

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
    padding-right: var(--s5);
  }
  .low {
    place-items: end center;
    padding-bottom: var(--s5);
  }
  .beside {
    left: var(--board);
  }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: color-mix(in oklab, var(--ink) 50%, transparent);
    pointer-events: none;
  }
  .panels {
    transition: opacity 0.25s;
  }
  .aside {
    opacity: 0;
  }
  .wide {
    --dim: 86%;
    position: fixed;
    z-index: 25;
    top: var(--s4);
    left: 50%;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s2) var(--s4);
    font: 600 var(--fs-l) / 1.2 var(--ui);
  }
  .flash {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: var(--blood);
    opacity: 0.7;
    mix-blend-mode: screen;
  }
  .lost {
    --dim: 90%;
    position: fixed;
    z-index: 60;
    left: 50%;
    bottom: var(--s3);
    translate: -50% 0;
    padding: var(--s2) var(--s3);
    font: 600 var(--fs-m) / 1.3 var(--ui);
  }

  h1,
  h2,
  p,
  ul,
  dl,
  dd {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  h1 {
    font: 400 var(--fs-xl) / 1.05 var(--display);
    text-wrap: balance;
  }
  h2 {
    font: 700 var(--fs-l) / 1.2 var(--ui);
    text-wrap: balance;
  }
  .icon {
    display: grid;
    font-size: calc(var(--u) * 5);
    line-height: 1;
    color: color-mix(in oklab, var(--c, #fff) 70%, #fff);
  }
  .body {
    font: 600 calc(var(--u) * 1.9) / 1.35 var(--ui);
    text-wrap: pretty;
  }
  .flavor,
  .promise {
    font: 500 var(--fs-m) / 1.4 var(--ui);
    color: color-mix(in oklab, var(--bone) 50%, var(--bone-dim));
    text-wrap: pretty;
  }
  .sub {
    font: 600 var(--fs-m) / 1.3 var(--ui);
    color: color-mix(in oklab, var(--c, var(--candy)) 60%, #fff);
  }
  .hint {
    font: 500 var(--fs-m) / 1.3 var(--ui);
    color: var(--bone-dim);
  }
  .off {
    opacity: 0.45;
  }

  .card {
    display: grid;
    gap: var(--s4);
    width: calc(var(--u) * 46);
    max-height: 94vh;
    padding: var(--s5) calc(var(--u) * 3);
  }
  .card header {
    display: flex;
    align-items: center;
    gap: var(--s4);
  }
  .card > .hint {
    padding-top: var(--s3);
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }
  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s2);
    font: 600 calc(var(--u) * 1.6) / 1.25 var(--ui);
  }
  /* The text stays one block in the box: icons and bold words flow with it. */
  .choices div {
    display: grid;
    place-items: center;
    padding: var(--s3);
    border-radius: var(--r-m);
    background: rgba(255, 255, 255, 0.1);
    text-align: center;
  }
  .choices p {
    text-wrap: balance;
  }
  .answers {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(var(--u) * 17), 1fr));
    gap: var(--s2) var(--s4);
    font: 600 var(--fs-m) / 1.3 var(--ui);
  }
  .answers li {
    display: flex;
    justify-content: space-between;
    white-space: nowrap;
    transition: opacity 0.2s;
  }

  .banner,
  .ask {
    display: flex;
    align-items: center;
    gap: var(--s4);
    padding: var(--s3) var(--s5) var(--s3) var(--s3);
  }
  /* The character leans out of the panel. */
  .banner .face {
    width: calc(var(--u) * 11);
    margin-top: calc(var(--u) * -4);
  }
  .banner h1 {
    display: flex;
    font: 700 calc(var(--u) * 3.1) / 1.2 var(--ui);
  }
  .purse {
    display: grid;
    gap: var(--s1);
    margin-left: var(--s2);
    padding-left: var(--s4);
    border-left: 1px solid rgba(255, 255, 255, 0.14);
    font: 700 var(--fs-l) / 1.2 var(--ui);
    font-variant-numeric: tabular-nums;
  }
  .ask .face {
    width: calc(var(--u) * 7);
    margin-top: calc(var(--u) * -3);
  }

  /* Both roads at the sides: the arrows on the board stay in view between them. */
  .road {
    position: fixed;
    z-index: 20;
    top: 50%;
    right: calc(50% + var(--u) * 6.5);
    translate: 0 -50%;
    width: calc(var(--u) * 17);
    display: grid;
    gap: var(--s2);
    padding: var(--s4);
    pointer-events: none;
    transition: opacity 0.2s;
  }
  .road.right {
    right: auto;
    left: calc(50% + var(--u) * 6.5);
  }
  .inv :is(.promise, dt) {
    color: inherit;
  }
  dl {
    padding-top: var(--s2);
    border-top: 1px solid color-mix(in oklab, currentColor 14%, transparent);
    font: 600 var(--fs-m) / 1.4 var(--ui);
  }
  dt {
    font-size: var(--fs-s);
    font-weight: 500;
    color: var(--bone-dim);
  }
  dd {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--s2);
    margin-bottom: var(--s1);
    font-variant-numeric: tabular-nums;
  }

  .pick {
    display: grid;
    gap: var(--s1);
    padding: var(--s4) var(--s5);
  }
  .pick ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--s1);
    width: calc(var(--u) * 43);
    margin-top: var(--s2);
    font: 600 calc(var(--u) * 1.6) / 1.3 var(--ui);
  }
  .pick li {
    padding: var(--s2) var(--s3);
    border-radius: var(--r-s);
    transition: opacity 0.2s;
  }
  .pick li:not(.inv) {
    background: rgba(255, 255, 255, 0.07);
  }
  .pick.few ul {
    display: flex;
    width: auto;
    margin-top: calc(var(--u) * 3);
  }
  .pick.few li {
    flex: 1;
    display: grid;
    justify-items: center;
    min-width: calc(var(--u) * 11);
  }
  .pick .face {
    width: calc(var(--u) * 7.5);
    margin-top: calc(var(--u) * -3);
  }

  .count {
    margin-left: auto;
    font: 700 calc(var(--u) * 7) / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .hurry {
    color: var(--blood);
  }
  .fuse {
    height: calc(var(--u) * 0.4);
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }
  .fuse div {
    height: 100%;
    background: var(--candy);
    transform-origin: left;
  }

  .final {
    display: grid;
    gap: var(--s3);
    width: calc(var(--u) * 45);
    padding: var(--s4) var(--s4) var(--s3);
  }
  .final h1 {
    padding: 0 var(--s2);
    font-size: calc(var(--u) * 3.4);
  }
  table {
    border-collapse: collapse;
    font: 600 calc(var(--u) * 1.5) / 1.1 var(--ui);
    font-variant-numeric: tabular-nums;
  }
  tr {
    height: var(--row);
  }
  thead tr {
    height: calc(var(--u) * 2.2);
    color: var(--bone-dim);
  }
  tbody th {
    width: 100%;
    max-width: 0;
    text-align: left;
    font-weight: 600;
  }
  tbody .who {
    max-width: 100%;
  }
  .nm {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  td,
  thead th {
    min-width: calc(var(--u) * 3.2);
    padding: 0 var(--s1);
    text-align: right;
  }
  td:first-child {
    min-width: calc(var(--u) * 2.4);
    padding-right: var(--s3);
  }
  :is(td, th):last-child {
    padding-right: var(--s3);
  }
  .st {
    font-weight: 500;
    opacity: 0.72;
  }
  .st:nth-child(5) {
    padding-left: var(--s4);
  }
  .inv td:first-child {
    border-radius: var(--r-s) 0 0 var(--r-s);
  }
  .inv td:last-child {
    border-radius: 0 var(--r-s) var(--r-s) 0;
  }
  .key {
    display: flex;
    gap: var(--s3);
    padding: var(--s2) var(--s2) 0;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    font-size: var(--fs-s);
  }
  .again {
    margin-left: auto;
  }
</style>
