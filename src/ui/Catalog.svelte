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
    { title: tx('Truths', 'Vérités'), items: lines(C.TRUTHS) },
    { title: tx('Dares', 'Actions'), items: lines(C.DARES) },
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
    margin: 22px 0 10px;
    font: 700 18px var(--label);
  }
  small {
    color: var(--bone-dim);
    font-size: 0.75em;
    margin-left: 6px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 8px;
  }
  article {
    display: flex;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.05);
    font-size: 14px;
  }
  article span {
    font-size: 26px;
  }
  article p {
    margin: 4px 0 0;
    color: var(--bone-dim);
  }
  details {
    margin-top: 10px;
    padding: 10px 14px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.05);
  }
  summary {
    cursor: pointer;
    font: 700 16px var(--label);
  }
  ul {
    margin: 10px 0 0;
    padding-left: 20px;
    font-size: 14px;
    color: var(--bone-dim);
  }
</style>
