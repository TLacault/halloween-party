<script lang="ts">
  // One question from the game. Answers sit low, under the thumb. On a laptop: 1-9 pick, Enter or Space is the main button.
  import { untrack } from 'svelte'
  import type { Face, Prompt, View } from '../lib/protocol'
  import { tx } from '../lib/settings.svelte'
  import { ico } from '../lib/icons'
  import { md } from '../ui/md'
  import { send, buzz, link } from './link.svelte'
  import Pad from './Pad.svelte'
  import Tv from '@lucide/svelte/icons/tv'
  import Send from '@lucide/svelte/icons/send'
  import Hand from '@lucide/svelte/icons/hand'
  import Delete from '@lucide/svelte/icons/delete'
  import Eye from '@lucide/svelte/icons/eye'

  let { q, v, answer }: { q: Exclude<Prompt, { kind: 'game' }>; v: View; answer: (value: number | string) => void } = $props()

  const pic = (f?: Face) => f && link.portraits[f.avatar]
  const face = (id: string) => v.players?.find((p) => p.id === id)
  const TINTS = ['--ecto', '--blood', '--candy', '--hex', '--slime']
  const tint = (i: number) => `--c:var(${TINTS[i % TINTS.length]})`

  // A finger still mashing from the last game must not answer the next question.
  const born = performance.now()
  const early = () => performance.now() - born < 350
  const say = (value: number | string) => !early() && answer(value)

  // ─── choice ───
  /** Options in runs of the same group. Two in a grid (the dice of a turn) are shown as two big cards. */
  const groups = $derived.by(() => {
    if (q.kind !== 'choice') return []
    const out: { head?: string; items: { o: (typeof q.options)[number]; i: number }[] }[] = []
    q.options.forEach((o, i) => (i && o.group === q.options[i - 1].group ? out[out.length - 1].items.push({ o, i }) : out.push({ head: o.group, items: [{ o, i }] })))
    return out
  })

  // ─── poll ───
  const out = $derived(!!v.poll?.out.includes(v.me?.id ?? ''))
  let picked = $state(-1)
  // What the game says wins, but a tap lights up at once.
  const mine = $derived(out ? -1 : picked >= 0 ? picked : (v.poll?.picks[v.me?.id ?? ''] ?? -1))
  const voters = (i: number) => (v.players ?? []).filter((p) => (p.id === v.me?.id ? mine === i : v.poll?.picks[p.id] === i))
  function vote(i: number) {
    if (early() || out || mine === i) return
    picked = i
    buzz(12)
    send({ t: 'live', q: q.id, v: i })
  }
  // The line came back while the poll is open: say it again.
  $effect(() => {
    if (link.connected) untrack(() => picked >= 0 && send({ t: 'live', q: q.id, v: picked }))
  })

  // ─── number ───
  let num = $state('')
  const few = $derived(q.kind === 'number' && q.max - q.min < 10)
  function digit(d: string) {
    if (q.kind !== 'number') return
    buzz(6)
    const n = few ? Number(d) : Number(num + d)
    num = String(n > q.max ? Number(d) : n)
  }
  const okNum = $derived(q.kind === 'number' && num !== '' && Number(num) >= q.min && Number(num) <= q.max)

  // ─── keyboard ───
  let root = $state<HTMLElement>()
  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || q.kind === 'pad' || !root) return
    const n = /^(Digit|Numpad)\d$/.test(e.code) ? e.code.slice(-1) : ''
    const focused = document.activeElement instanceof HTMLButtonElement && root.contains(document.activeElement)
    if (q.kind === 'number' && (n || e.code === 'Backspace')) return e.preventDefault(), n ? digit(n) : void (num = num.slice(0, -1))
    if (e.code === 'Enter' || e.code === 'Space') {
      if (focused && q.kind !== 'number') return // the browser presses it
      e.preventDefault()
      return root.querySelector<HTMLButtonElement>('[data-main]')?.click()
    }
    const opts = [...root.querySelectorAll<HTMLButtonElement>('[data-opt]')]
    if (n) return (opts[n === '0' ? 9 : +n - 1])?.click()
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]
    if (!step) return
    const free = opts.filter((o) => !o.disabled)
    const at = free.indexOf(document.activeElement as HTMLButtonElement)
    e.preventDefault()
    free[at < 0 ? 0 : (at + step + free.length) % free.length]?.focus()
  }
</script>

<svelte:window onkeydown={key} />

{#snippet hint(i: number)}{#if i < 10}<kbd>{(i + 1) % 10}</kbd>{/if}{/snippet}

<div class="sheet" class:urgent={q.kind === 'ok' && q.urgent} class:out bind:this={root}>
  {#if q.kind === 'pad'}
    <Pad {q} id={q.id} />
  {:else}
    <div class="ask">
      {#if q.icon}<div class="aicon">{@html ico(q.icon)}</div>{/if}
      <h1>{@html ico(q.title)}</h1>
      {#if q.body}<p class="body">{@html md(q.body)}</p>
      {:else if q.kind === 'ok'}<p class="body tv"><Tv size={18} /> {tx("It's on the big screen", 'Tout est sur le grand écran')}</p>{/if}
      {#if out}<p class="pill spect"><Eye size={16} /> {tx("You're out, enjoy the show", 'Hors jeu, profite du spectacle')}</p>{/if}
    </div>

    {#if q.kind === 'ok'}
      <button class="btn main big" data-main onclick={() => say(1)}>{#if q.urgent}<Hand size={26} />{/if} <span>{@html ico(q.label)}</span> <kbd>{tx('Enter', 'Entrée')}</kbd></button>
    {:else if q.kind === 'choice'}
      {#each groups as g}
        {@const cards = !!q.grid && g.items.length === 2}
        <section>
          {#if g.head}<h2>{g.head}</h2>{/if}
          <div class="options" class:grid={q.grid && (cards || !g.items.some((x) => x.o.sub))} class:cards class:many={q.grid && g.items.length > 6}>
            {#each g.items as { o, i }}
              <button class="glass opt" style={tint(i)} disabled={o.off} data-opt onclick={() => say(i)}>
                {#if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
                <span class="ol"><b>{@html ico(o.label)}</b>{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}</span>
                {@render hint(i)}
              </button>
            {/each}
          </div>
        </section>
      {/each}
    {:else if q.kind === 'player'}
      <div class="options people" class:many={q.ids.length === 3 || q.ids.length > 4}>
        {#each q.ids as id, i}
          {@const f = face(id)}
          {#if f}
            <button class="glass opt person" style="--c:{f.color}" data-opt onclick={() => say(id)}>
              <span class="pp">{#if pic(f)}<img src={pic(f)} alt="" />{/if}</span>
              <b>{f.name}</b>
              {@render hint(i)}
            </button>
          {/if}
        {/each}
      </div>
    {:else if q.kind === 'poll'}
      <div class="bar"><i style="animation-duration:{q.ms}ms"></i></div>
      <div class="options poll" class:grid={q.grid || q.options.length > 5}>
        {#each q.options as o, i}
          <button class="glass opt" class:lit={mine === i} style={tint(i)} disabled={o.off || out} data-opt aria-pressed={mine === i} onclick={() => vote(i)}>
            {#if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
            <span class="ol"><b>{@html ico(o.label)}</b>{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}</span>
            <span class="voters">
              {#each voters(i) as f (f.id)}<span class="pp sm" style="--c:{f.color}" title={f.name}>{#if pic(f)}<img src={pic(f)} alt={f.name} />{:else}{f.name[0]}{/if}</span>{/each}
            </span>
            {@render hint(i)}
          </button>
        {/each}
      </div>
    {:else if q.kind === 'number'}
      <div class="num" class:empty={!num}>{num || '?'}</div>
      <div class="keypad" class:few>
        {#each few ? Array.from({ length: q.max - q.min + 1 }, (_, k) => String(q.kind === 'number' ? q.min + k : k)) : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'] as d}
          {#if d === '<'}<button class="glass opt" aria-label={tx('Delete', 'Effacer')} onclick={() => (num = num.slice(0, -1))}><Delete size={24} /></button>
          {:else if d}<button class="glass opt" class:lit={few && num === d} onclick={() => (few ? ((num = d), buzz(6)) : digit(d))}>{d}</button>
          {:else}<span></span>{/if}
        {/each}
      </div>
      <button class="btn main big" data-main disabled={!okNum} onclick={() => okNum && say(Number(num))}><Send size={22} /> <span>{tx('Send', 'Envoyer')}</span> <kbd>{tx('Enter', 'Entrée')}</kbd></button>
    {/if}
  {/if}
</div>

<style>
  .sheet {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 14px;
    height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding: calc(84px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px));
  }
  .urgent {
    animation: throb 0.5s ease-in-out infinite alternate;
    background: radial-gradient(circle at 50% 35%, transparent, color-mix(in oklab, var(--blood) 70%, transparent));
  }
  @keyframes throb {
    from {
      opacity: 0.86;
    }
  }
  .ask {
    margin: auto 0;
    text-align: center;
  }
  .aicon {
    margin-bottom: 8px;
    font-size: 58px;
    line-height: 1;
    color: var(--candy);
    filter: drop-shadow(0 0 18px color-mix(in oklab, var(--candy) 55%, transparent));
  }
  h1 {
    margin: 0;
    font: 800 25px/1.15 var(--label);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  h2 {
    margin: 0 4px 8px;
    font: 700 15px var(--label);
    color: var(--bone);
  }
  .body {
    margin: 10px auto 0;
    max-width: 34ch;
    font-size: 17px;
    line-height: 1.42;
  }
  .tv {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--bone-dim);
  }
  .spect {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin: 12px 0 0;
    padding: 9px 16px;
    font: 600 14px var(--label);
  }
  .big {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    flex: none;
    min-height: 76px;
    font-size: 21px;
  }
  .urgent .big {
    --c: var(--blood);
    min-height: 130px;
    font-size: 26px;
  }

  .options {
    display: grid;
    gap: 10px;
  }
  .options.grid {
    grid-template-columns: 1fr 1fr;
  }
  .options.many {
    grid-template-columns: repeat(3, 1fr);
  }
  .opt {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    min-height: 66px;
    padding: 12px 16px;
    border-radius: 22px;
    --fill: 26%;
    text-align: left;
    transition: transform 0.12s cubic-bezier(0.23, 1, 0.32, 1), filter 0.12s;
  }
  .opt:active:not(:disabled) {
    transform: scale(0.97);
    filter: brightness(1.35);
  }
  .opt:disabled {
    opacity: 0.38;
    filter: saturate(0.3);
    cursor: default;
  }
  .opt.lit {
    --fill: 72%;
  }
  .oi {
    flex: none;
    font-size: 30px;
    line-height: 1;
    color: color-mix(in oklab, var(--c) 55%, #fff);
  }
  .ol {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .ol b,
  .person b {
    font: 700 17px/1.2 var(--label);
    overflow-wrap: anywhere;
  }
  .ol small {
    font-size: 14px;
    line-height: 1.3;
    color: color-mix(in oklab, var(--bone) 82%, transparent);
  }
  .grid .opt {
    flex-direction: column;
    justify-content: center;
    gap: 7px;
    text-align: center;
  }
  .many .opt {
    min-height: 58px;
    padding: 8px 6px;
  }
  .cards .opt {
    min-height: 186px;
    padding: 16px 10px;
    --fill: 40%;
  }
  .cards .oi {
    font-size: 62px;
    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.35));
  }

  .people {
    grid-template-columns: 1fr 1fr;
  }
  .person {
    flex-direction: column;
    justify-content: center;
    gap: 6px;
    padding: 10px 6px 12px;
    --fill: 40%;
  }
  .person b {
    font-size: 15px;
    text-align: center;
  }
  .many.people b {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    font: 700 16px/1.2 var(--ui);
  }
  .pp {
    display: grid;
    place-items: center;
    flex: none;
    width: 84px;
    height: 84px;
    border-radius: 50%;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 45%, var(--ink));
  }
  .many .pp {
    width: 64px;
    height: 64px;
  }
  .pp img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .poll {
    flex: 0 1 auto;
  }
  .poll .opt {
    min-height: 78px;
  }
  .voters {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    margin-left: auto;
    padding-left: 9px;
    max-width: 45%;
  }
  .grid .voters {
    justify-content: center;
    max-width: none;
    margin: 0;
    min-height: 34px;
  }
  .pp.sm {
    width: 34px;
    height: 34px;
    margin-left: -9px;
    border: 2px solid var(--c);
    font: 800 14px var(--label);
    animation: pop 0.22s cubic-bezier(0.23, 1, 0.32, 1);
  }
  @keyframes pop {
    from {
      transform: scale(0.6);
      opacity: 0;
    }
  }

  .num {
    margin: 0 auto;
    text-align: center;
    font: 800 72px/1 var(--label);
    font-variant-numeric: tabular-nums;
    color: var(--candy);
  }
  .num.empty {
    opacity: 0.35;
  }
  .keypad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .keypad.few {
    grid-template-columns: repeat(auto-fit, minmax(27%, 1fr));
  }
  .keypad .opt {
    justify-content: center;
    min-height: 54px;
    padding: 0;
    font: 800 24px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .opt kbd {
    position: absolute;
    top: 10px;
    right: 10px;
  }
  .opt:not(.person, .cards *, .grid *) kbd {
    position: static;
    order: -1;
  }

  @media (max-height: 700px) {
    .sheet {
      gap: 10px;
    }
    .aicon {
      font-size: 42px;
    }
    h1 {
      font-size: 22px;
    }
    .cards .opt {
      min-height: 150px;
    }
    .num {
      font-size: 54px;
    }
    .keypad .opt {
      min-height: 48px;
    }
  }
  /* On its side: the ball and the big icon make way. */
  @media (max-height: 480px) {
    .sheet {
      padding-top: calc(16px + env(safe-area-inset-top, 0px));
    }
    .aicon {
      display: none;
    }
    .options.cards {
      grid-template-columns: repeat(2, 1fr);
    }
    .cards .opt {
      min-height: 96px;
    }
    .cards .oi {
      font-size: 34px;
    }
  }
  @media (min-width: 820px) and (min-height: 500px) {
    .sheet {
      padding: 32px;
    }
    .sheet > :global(*) {
      width: 100%;
      max-width: 640px;
      margin-left: auto;
      margin-right: auto;
    }
    .options.people {
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    }
    h1 {
      font-size: 32px;
    }
  }
</style>
