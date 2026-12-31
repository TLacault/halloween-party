<script lang="ts">
  // The TV shows how to hold the phone, this one checks. It may well be face down: it buzzes for everything.
  import { onMount } from 'svelte'
  import Heart from '@lucide/svelte/icons/heart'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import type { GameProps } from './board'
  import { POSE_NAMES as NAMES, cues, type Pose } from './logic'
  import { holding, sensed } from './sensors'

  let { q, start, progress, finish }: GameProps = $props()
  const list = cues(q.seed)
  let real = $state(sensed())
  let as = $state<Pose>('up')
  let lives = $state(3)
  let good = $state(0)
  let seen = -1, judged = -1
  onMount(() => {
    progress(3)
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const t = performance.now() - start
      real = sensed()
      if (real) as = holding() ?? as
      const k = list.filter((c) => t >= c.at).length - 1
      if (k > seen) (seen = k), buzz(25)
      if (k > judged && t >= list[k].at + list[k].ms) {
        judged = k
        if (as === list[k].want) good++
        else lives--, buzz([250, 80, 250])
        progress(good * 10 + lives)
      }
      if (!lives || t >= q.duration) cancelAnimationFrame(raf), finish(good * 10 + lives, `${good} / ${list.length}`)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  })
</script>

<p class="lives" aria-label={String(lives)}>{#each { length: 3 } as _, i}<Heart size={44} fill={i < lives ? 'currentColor' : 'none'} opacity={i < lives ? 1 : 0.35} />{/each}</p>
{#if real}
  <div class="as"><span>{tx('Watch the TV', 'Regarde la télé')}</span><strong>{tx(...NAMES[as])}</strong></div>
{:else}
  <div class="ways">
    {#each Object.entries(NAMES) as [k, n]}<button class="btn" class:main={as === k} onpointerdown={() => (as = k as Pose)}>{tx(...n)}</button>{/each}
  </div>
{/if}

<style>
  .lives {
    margin: 0;
    display: flex;
    gap: 8px;
    color: var(--blood);
  }
  .as {
    margin: auto 0;
    display: grid;
    gap: 8px;
    color: var(--bone-dim);
    font-size: 20px;
  }
  strong {
    font: 800 38px / 1.15 var(--ui);
    color: var(--bone);
  }
  .ways {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .btn {
    font-size: 19px;
  }
</style>
