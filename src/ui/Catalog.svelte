<script lang="ts">
  import { ico } from '../lib/icons'
  // Every card and challenge in the game, for the current theme and language (Esc → Cards).
  import * as C from '../lib/content'
  import { tr, tx } from '../lib/settings.svelte'
  import { TILE_INFO } from '../lib/rules'
  import { md } from './md'

  const cards = (deck: C.Card[]) => deck.map((c) => ({ icon: tr(c.icon), title: tr(c.title), text: tr(c.text).replace('{rule}', '…') }))
  const lines = (l: [string, string][]) => l.map((x) => tr(x))
  const SECTIONS = $derived([
    { title: tr(TILE_INFO.punch.name), icon: tr(TILE_INFO.punch.icon), cards: cards(C.PUNCH) },
    { title: tr(TILE_INFO.krampus.name), icon: tr(TILE_INFO.krampus.icon), cards: cards(C.KRAMPUS) },
    { title: tx('Items', 'Objets'), icon: '🛍️', cards: Object.values(C.ITEMS).map((i) => ({ icon: i.icon, title: `${tr(i.name)} · ${i.price} ${tr('🎁')}`, text: tr(i.text) })) },
    { title: tx('Round minigames', 'Mini-jeux de fin de tour'), icon: '🎮', cards: Object.values(C.MINIGAMES).map((m) => ({ icon: tr(m.icon), title: tr(m.title), text: tr(m.text) })) },
    { title: tx('Duels', 'Duels'), icon: tr(TILE_INFO.duel.icon), cards: C.PHYSICAL_DUELS.map((d) => ({ icon: d.icon, title: tr(d.title), text: tr(d.text) })) },
    { title: tx('Pair moments', 'Moments à deux'), icon: '💞', cards: C.PAIR_CHALLENGES.map((d) => ({ icon: d.icon, title: tr(d.title), text: tr(d.text).replaceAll('{a}', 'A').replaceAll('{b}', 'B') })) },
  ])
  const LISTS = $derived([
    { title: tx('Never have I ever', 'Je n\'ai jamais'), items: lines(C.NEVER) },
    { title: tx('Categories', 'Catégories'), items: lines(C.CATEGORIES) },
    { title: tx('Votes', 'Votes'), items: lines(C.VOTES) },
    { title: tx('Events', 'Événements'), items: Object.values(C.EVENT_INTRO).map((x) => tr(x)) },
  ])
</script>

{#each SECTIONS as s}
  <h3>{@html ico(s.icon)} {@html ico(s.title)} <small>{s.cards.length}</small></h3>
  <div class="grid">
    {#each s.cards as c}
      <article><span>{@html ico(c.icon)}</span><div><b>{@html ico(c.title)}</b><p>{@html md(c.text)}</p></div></article>
    {/each}
  </div>
{/each}
{#each LISTS as l}
  <details>
    <summary>{@html ico(l.title)} <small>{l.items.length}</small></summary>
    <ul>{#each l.items as it}<li>{@html md(it)}</li>{/each}</ul>
  </details>
{/each}

<style>
  h3 {
    margin: 1.4em 0 0.6em;
    font: 700 1.1em var(--label);
  }
  h3:first-child {
    margin-top: 0;
  }
  small {
    color: var(--bone-dim);
    font-size: 0.75em;
    margin-left: 0.3em;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(var(--u) * 18), 1fr));
    gap: calc(var(--u) * 1) calc(var(--u) * 1.6);
  }
  article {
    display: flex;
    gap: 0.7em;
    font-size: max(14px, calc(var(--u) * 1.1));
    line-height: 1.4;
  }
  article > span {
    font-size: 1.7em;
    line-height: 1;
    color: var(--candy);
  }
  article p {
    margin: 0.2em 0 0;
    color: var(--bone-dim);
  }
  details {
    margin-top: 1em;
  }
  summary {
    cursor: pointer;
    font: 700 1em var(--label);
  }
  ul {
    margin: 0.6em 0 0;
    padding-left: 1.3em;
    font-size: max(14px, calc(var(--u) * 1.1));
    line-height: 1.5;
    color: var(--bone-dim);
  }
</style>
