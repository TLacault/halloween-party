<script lang="ts">
  import { ico } from '../lib/icons'
  // Deliberately dull and unreadable from the couch: colour dots and monsters, no names, a fake technical title.
  // Click two dots to link or unlink them. Ctrl+Shift+Y or Esc closes.
  import { secret, togglePair, isPair, norm } from '../lib/secret.svelte'
  import { game, lobby } from '../lib/state.svelte'

  const ICON: Record<string, string> = {
    'character-vampire': '🧛', 'character-skeleton': '💀', 'character-zombie': '🧟', 'character-ghost': '👻', 'character-keeper': '🪦',
  }
  const people = $derived(
    (game.started ? game.players : lobby.players).filter((p) => p.name.trim()).map((p) => ({ name: p.name, color: p.color, icon: ICON[p.avatar] ?? '•' })),
  )
  let first = $state<string | null>(null)

  function tap(name: string) {
    if (!first) return void (first = name)
    if (first !== name) togglePair(first, name)
    first = null
  }
  const byName = (n: string) => people.find((p) => norm(p.name) === n)
</script>

{#if secret.open}
  <div class="sync" data-ui>
    <p class="t">sync · spectre v0.3</p>
    <div class="dots">
      {#each people as p}
        <button class="dot" class:sel={first === p.name} style="--c:{p.color}" title={p.name} onclick={() => tap(p.name)}>{@html ico(p.icon)}</button>
      {/each}
    </div>
    <div class="links">
      {#each secret.pairs as [a, b]}
        {@const pa = byName(a)}
        {@const pb = byName(b)}
        {#if pa && pb}
          <button class="link" onclick={() => togglePair(a, b)} title="x">
            <span style="--c:{pa.color}"></span>–<span style="--c:{pb.color}"></span>
          </button>
        {/if}
      {/each}
    </div>
    <p class="t">{first ? '…' : `${secret.pairs.filter(([a, b]) => byName(a) && byName(b)).length} lk`}</p>
  </div>
{/if}

<style>
  .sync {
    position: fixed;
    left: 12px;
    bottom: 12px;
    z-index: 300;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(8, 5, 14, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.06);
    font: 500 10px ui-monospace, monospace;
    color: rgba(255, 255, 255, 0.25);
    max-width: 240px;
  }
  .t {
    margin: 0;
    letter-spacing: 0.1em;
  }
  .dots,
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin: 6px 0;
  }
  .dot {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 50%;
    border: 2px solid var(--c);
    background: rgba(255, 255, 255, 0.03);
    font-size: 13px;
    cursor: pointer;
    opacity: 0.7;
  }
  .dot.sel {
    opacity: 1;
    box-shadow: 0 0 0 2px #fff;
  }
  .link {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 3px 5px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: none;
    color: rgba(255, 255, 255, 0.3);
    cursor: pointer;
    font: inherit;
  }
  .link span {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--c);
  }
</style>
