<script lang="ts">
  // Six pictures here, six on the TV, one in common. The rounds follow the clock, like on the TV.
  import { onMount } from 'svelte'
  import { ico } from '../../lib/icons'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import type { GameProps } from './board'
  import { MATCH, THINGS } from './logic'

  let { q, start, progress, finish }: GameProps = $props()
  const ROUND = MATCH.open + MATCH.show, LOCK = 1200
  let now = $state(performance.now())
  let found = $state<number[]>([])
  let wrong = $state({ at: -1e4, k: -1 })
  const t = $derived(Math.max(0, now - start))
  const round = $derived(Math.min(MATCH.rounds - 1, Math.floor(t / ROUND)))
  const card = $derived(q.data!.slice(round * 7, round * 7 + 6))
  const twin = $derived(q.data![round * 7 + 6])
  const shut = $derived(t - round * ROUND > MATCH.open)
  const won = $derived(found.includes(round))
  const stuck = $derived(now - wrong.at < LOCK)
  function tap(k: number) {
    if (shut || won || stuck) return
    if (k !== twin) return (wrong = { at: performance.now(), k }), buzz(150)
    found.push(round)
    buzz([20, 30, 20])
    progress(round + 1)
  }
  onMount(() => {
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      now = performance.now()
      if (now - start >= q.duration) cancelAnimationFrame(raf), finish(0, `${found.length} / ${MATCH.rounds}`)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  })
</script>

<p class="note">{won ? tx('Found it!', 'Trouvé !') : shut ? tx('Too late!', 'Trop tard !') : stuck ? tx('No!', 'Raté !') : tx('Which one is on the TV too?', 'Laquelle est aussi sur la télé ?')}</p>
{#key round}
  <div class="card" class:stuck>
    {#each card as k, i (k)}
      <button class="glass" class:right={k === twin && (won || shut)} class:wrong={stuck && wrong.k === k} aria-label={THINGS[k]} style="--turn:{(((k * 47 + round * 31 + i * 17) % 60) - 30)}deg; --big:{0.78 + ((k * 13 + round * 7) % 5) * 0.07}" onpointerdown={() => tap(k)}><span>{@html ico(THINGS[k])}</span></button>
    {/each}
  </div>
{/key}

<style>
  .card {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: 12px;
    transition: opacity 0.1s;
  }
  .stuck {
    opacity: 0.55;
  }
  button {
    display: grid;
    place-items: center;
    min-height: 0;
    font-size: min(25vw, 13vh);
    color: var(--bone);
  }
  span {
    display: grid;
    rotate: var(--turn);
    scale: var(--big);
  }
  .right {
    --c: var(--slime);
    --fill: 70%;
  }
  .wrong {
    --c: var(--blood);
    --fill: 70%;
  }
</style>
