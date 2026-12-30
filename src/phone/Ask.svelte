<script lang="ts">
  // One question from the game. Answers sit low, under the thumb. On a laptop: 1-9 pick, Enter or Space is the main button.
  import { untrack } from 'svelte'
  import type { Prompt, View } from '../lib/protocol'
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

  const face = (id: string) => v.players?.find((p) => p.id === id)
  const TINTS = ['--ecto', '--blood', '--candy', '--hex', '--slime']
  // Card colours stay true: a teal "Red" would be a trap.
  const tint = (i: number, icon?: string) => `--c:${icon === '♥' ? '#e5233f' : icon === '♠' ? '#8b90a0' : `var(${TINTS[i % TINTS.length]})`}`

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
  const total = $derived(v.players?.length || 1)
  /** "Lou, Sam +3": who picked it, me first. */
  function names(i: number) {
    const all = voters(i).sort((a, b) => +(b.id === v.me?.id) - +(a.id === v.me?.id)).map((p) => (p.id === v.me?.id ? tx('You', 'Toi') : p.name))
    return all.slice(0, 3).join(', ') + (all.length > 3 ? ` +${all.length - 3}` : '')
  }
  /** One option per player: their characters on a grid. */
  const cast = $derived(q.kind === 'poll' && q.options.every((o) => o.pid))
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
{#snippet body(id: string | undefined, label: string)}
  {@const f = face(id ?? '')}
  {#if f && link.portraits[f.avatar]}<img src={link.portraits[f.avatar]} alt="" />{:else}<i></i>{/if}<b>{f?.name ?? label}</b>
{/snippet}

<div class="sheet" class:urgent={q.kind === 'ok' && q.urgent} bind:this={root}>
  {#if q.kind === 'pad'}
    <Pad {q} id={q.id} />
  {:else}
    {#if q.kind === 'poll'}<div class="bar"><i style="animation-duration:{q.ms}ms"></i></div>{/if}
    <div class="ask">
      {#if q.icon}<div class="aicon">{@html ico(q.icon)}</div>{/if}
      <h1>{@html ico(q.title)}</h1>
      {#if q.body}<p class="body">{@html md(q.body)}</p>
      {:else if q.kind === 'ok'}<p class="body tv"><Tv size={18} /> {tx("It's all on the big screen", "Tout est à l'écran")}</p>{/if}
      {#if out}<p class="spect"><Eye size={16} /> {tx("You're out, enjoy the show", "T'es hors jeu, profite du spectacle")}</p>{/if}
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
              <button class="glass opt" style={tint(i, o.icon)} disabled={o.off} data-opt onclick={() => say(i)}>
                {#if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
                <span class="ol"><b>{@html ico(o.label)}</b>{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}</span>
                {@render hint(i)}
              </button>
            {/each}
          </div>
        </section>
      {/each}
    {:else if q.kind === 'player'}
      <div class="people" class:few={q.ids.length < 5} class:one={q.ids.length === 1}>
        {#each q.ids.filter(face) as id, i}
          <button class="person" style="--c:{face(id)?.color}" data-opt onclick={() => say(id)}>{@render body(id, '')}{@render hint(i)}</button>
        {/each}
      </div>
    {:else if q.kind === 'poll' && cast}
      <div class="people poll" class:few={q.options.length < 5}>
        {#each q.options as o, i}
          {@const n = voters(i).length}
          <button class="person opt-p" class:lit={mine === i} style="--c:{face(o.pid ?? '')?.color ?? 'var(--candy)'}" disabled={o.off || out} data-opt aria-pressed={mine === i} onclick={() => vote(i)}>
            {@render body(o.pid, o.label)}{#if n}<span class="count" aria-label={tx(`${n} votes`, `${n} votes`)}>{n}</span>{/if}
          </button>
        {/each}
      </div>
    {:else if q.kind === 'poll'}
      <div class="options poll" class:grid={q.options.length > 5} class:duo={q.options.length < 3}>
        {#each q.options as o, i}
          {@const n = voters(i).length}
          <button class="glass opt" class:lit={mine === i} style={tint(i, o.icon)} disabled={o.off || out} data-opt aria-pressed={mine === i} onclick={() => vote(i)}>
            <i class="share" style="transform:scaleX({n / total})"></i>
            {#if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
            <span class="ol"><b>{@html ico(o.label)}</b>{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}{#if q.options.length <= 5}<small class="voters">{names(i)}</small>{/if}</span>
            {#if n}<span class="n">{n}</span>{/if}
            {@render hint(i)}
          </button>
        {/each}
      </div>
    {:else if q.kind === 'number'}
      <div class="num" class:empty={!num} aria-live="polite">{num || tx(`From ${q.min} to ${q.max}`, `Entre ${q.min} et ${q.max}`)}</div>
      <div class="keypad" class:few>
        {#each few ? Array.from({ length: q.max - q.min + 1 }, (_, k) => String(q.kind === 'number' ? q.min + k : k)) : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'] as d}
          {#if d === '<'}<button class="glass opt" aria-label={tx('Delete', 'Effacer')} onclick={() => (num = num.slice(0, -1))}><Delete size={24} /></button>
          {:else if d}<button class="glass opt" class:lit={few && num === d} onclick={() => (few ? ((num = d), buzz(6)) : digit(d))}>{d}</button>
          {:else}<span></span>{/if}
        {/each}
      </div>
      <button class="btn main big" data-main disabled={!okNum} onclick={() => okNum && say(Number(num))}><Send size={20} /> <span>{tx('Send', 'Envoyer')}</span> <kbd>{tx('Enter', 'Entrée')}</kbd></button>
    {/if}
  {/if}
</div>

<style>
  .sheet {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
    height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding: 16px calc(16px + env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px));
  }
  .urgent {
    background: var(--blood);
    animation: throb 0.5s ease-in-out infinite alternate;
  }
  @keyframes throb {
    to {
      background: color-mix(in srgb, var(--blood) 45%, transparent);
    }
  }
  .ask {
    margin: auto 0;
    text-align: center;
  }
  .aicon {
    margin-bottom: 10px;
    font-size: 44px;
    line-height: 1;
    color: var(--candy);
  }
  .urgent .aicon {
    color: inherit;
  }
  h1 {
    margin: 0;
    font: 800 25px/1.18 var(--label);
    letter-spacing: -0.02em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  h2 {
    margin: 0 0 6px;
    font: 600 14px var(--ui);
    color: var(--bone-dim);
  }
  .body {
    margin: 10px auto 0;
    max-width: 34ch;
    font-size: 17px;
    line-height: 1.42;
  }
  .tv,
  .spect {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--bone-dim);
  }
  .spect {
    margin: 12px 0 0;
    font: 600 15px var(--ui);
    color: var(--candy);
  }
  .big {
    flex: none;
    min-height: 64px;
    font-size: 20px;
  }
  .urgent .big {
    --c: var(--bone);
    min-height: 34vh;
    border-radius: var(--r-l);
    font: 800 30px var(--label);
  }

  .options {
    display: grid;
    gap: 8px;
  }
  .options.grid {
    grid-template-columns: 1fr 1fr;
  }
  .options.many {
    grid-template-columns: repeat(3, 1fr);
  }
  /* Repeated many times over a blurred backdrop already: no blur of its own, old phones thank us. */
  .opt {
    --dim: 66%;
    --fill: 9%;
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    min-height: 60px;
    padding: 10px 14px;
    overflow: hidden;
    border-color: rgba(255, 255, 255, 0.14);
    border-radius: var(--r-m);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
    text-align: left;
    transition: transform 0.12s var(--out);
  }
  .opt:active:not(:disabled) {
    transform: scale(0.98);
    --fill: 34%;
  }
  .opt:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .opt.lit {
    --fill: 30%;
    border-color: var(--c);
    box-shadow: inset 0 0 0 1px var(--c);
  }
  .oi {
    position: relative;
    flex: none;
    font-size: 26px;
    line-height: 1;
    color: var(--c);
  }
  .ol {
    position: relative;
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .ol b {
    font: 600 17px/1.25 var(--ui);
    overflow-wrap: anywhere;
  }
  .ol small {
    font-size: 14px;
    line-height: 1.35;
    color: var(--bone-dim);
  }
  .grid .opt {
    flex-direction: column;
    justify-content: center;
    gap: 7px;
    text-align: center;
  }
  .many .opt {
    min-height: 56px;
    padding: 8px 6px;
  }
  .cards .opt {
    min-height: 150px;
    padding: 14px 10px;
  }
  .cards .oi {
    font-size: 48px;
  }
  .cards .ol b {
    font: 700 18px/1.2 var(--label);
  }

  .people.one {
    grid-template-columns: minmax(0, 180px);
    justify-content: center;
  }

  /* How many went for it: the row fills up, the names are underneath. */
  .share {
    position: absolute;
    inset: 0;
    background: var(--c);
    opacity: 0.22;
    transform-origin: left;
    transition: transform 0.3s var(--out);
  }
  .poll .opt {
    min-height: 74px;
  }
  /* Out of the game, still watching the votes. */
  .poll .opt:disabled {
    opacity: 0.8;
  }
  .duo .opt {
    min-height: 104px;
  }
  .grid.poll .opt {
    min-height: 68px;
  }
  .voters {
    min-height: 1.35em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .n {
    position: relative;
    margin-left: auto;
    font: 700 22px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .grid .n {
    position: absolute;
    top: 6px;
    right: 10px;
    font-size: 16px;
  }
  .count {
    position: absolute;
    z-index: 2;
    top: 0;
    right: 2px;
    min-width: 24px;
    padding: 0 6px;
    border-radius: 6px;
    background: var(--bone);
    color: var(--ink);
    font: 700 14px/24px var(--ui);
    font-variant-numeric: tabular-nums;
  }

  .num {
    margin: 0 auto;
    text-align: center;
    font: 800 60px/1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .num.empty {
    font: 600 20px/60px var(--ui);
    color: var(--bone-dim);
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
    min-height: 56px;
    padding: 0;
    font: 600 24px var(--ui);
    font-variant-numeric: tabular-nums;
  }
  .opt kbd {
    position: relative;
    order: -1;
  }
  .grid .opt kbd,
  .person kbd {
    position: absolute;
    z-index: 2;
    top: 8px;
    left: 8px;
  }

  @media (max-height: 700px) {
    .sheet {
      gap: 10px;
      padding-top: 12px;
    }
    .aicon {
      margin-bottom: 6px;
      font-size: 34px;
    }
    h1 {
      font-size: 21px;
    }
    .body {
      margin-top: 6px;
      font-size: 16px;
    }
    .cards .opt {
      min-height: 124px;
    }
    .num:not(.empty) {
      font-size: 48px;
    }
    .keypad .opt {
      min-height: 50px;
    }
  }
  /* On its side: the big icon makes way. */
  @media (max-height: 480px) {
    .aicon {
      display: none;
    }
    .cards .opt {
      min-height: 90px;
    }
  }
  @media (min-width: 820px) and (min-height: 500px) {
    .sheet {
      padding: 28px;
    }
    .sheet > :global(*) {
      width: 100%;
      max-width: 620px;
      margin-left: auto;
      margin-right: auto;
    }
    h1 {
      font-size: 30px;
    }
  }
</style>
