<script lang="ts">
  // What a vehicle picks up or loses on the road, the moment it happens. The game doesn't stop for these.
  // A panel opening right after sends them to the right edge, out of its way.
  import { flip } from 'svelte/animate'
  import { fade, fly } from 'svelte/transition'
  import { ico } from '../lib/icons'
  import { byId, ui, type Hit } from '../lib/state.svelte'
  import { portraits } from '../scene/portraits.svelte'

  const people = (items: Hit[]) => [...new Set(items.map((h) => h.pid))].map((id) => ({ q: byId(id), hits: items.filter((h) => h.pid === id) }))
</script>

<div class="pops" class:aside={!!ui.panel} role="status">
  {#each ui.pops as p (p.id)}
    <div class="pop glass" class:many={people(p.items).length > 1} in:fly={{ y: 24, duration: 180 }} out:fade={{ duration: 160 }} animate:flip={{ duration: 200 }}>
      {#if p.title}<strong><span>{#if p.icon}{@html ico(p.icon)} {/if}{@html ico(p.title)}</span></strong>{/if}
      {#each people(p.items) as { q, hits } (q.id)}
        <div class="one">
          <span class="face">{#if portraits[q.avatar]}<img src={portraits[q.avatar]} alt="" />{/if}</span>
          <span class="who" style="--c:{q.color}">{q.name}</span>
          {#each hits as h}<b class={h.tone}>{@html ico(h.icon)} <span>{@html ico(h.text)}</span></b>{/each}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .pops {
    position: fixed;
    z-index: 30;
    left: 0;
    right: 0;
    bottom: calc(var(--u) * 12);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s2);
    pointer-events: none;
  }
  .aside {
    left: auto;
    right: var(--s4);
    align-items: flex-end;
  }
  .aside .pop {
    max-width: calc(var(--u) * 25);
    justify-content: start;
    gap: var(--s1);
    padding: var(--s1) var(--s3) var(--s1) var(--s2);
    font-size: var(--fs-m);
  }
  .aside .face {
    width: calc(var(--u) * 2.6);
  }
  .pop {
    --dim: 86%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--s1) var(--s5);
    max-width: calc(var(--u) * 48);
    padding: var(--s1) var(--s5) var(--s1) var(--s3);
    font: 700 calc(var(--u) * 2) / 1.2 var(--ui);
  }
  strong {
    padding-left: var(--s2);
  }
  strong :global(svg) {
    margin-right: 0.2em;
  }
  .many strong {
    flex-basis: 100%;
    text-align: center;
  }
  .aside strong {
    text-align: left;
  }
  .aside .one {
    gap: var(--s1);
  }
  .one {
    display: flex;
    align-items: center;
    gap: var(--s3);
  }
  .face {
    width: calc(var(--u) * 5);
  }
  b {
    display: flex;
    align-items: center;
    gap: 0.35em;
    font-variant-numeric: tabular-nums;
    color: var(--candy);
  }
  b span {
    color: var(--bone);
  }
  .loss {
    color: var(--blood);
  }
  .gain {
    color: var(--slime);
  }
  .block {
    color: var(--ecto);
  }
</style>
