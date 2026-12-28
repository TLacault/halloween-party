<script lang="ts">
  import { ico } from '../lib/icons'
  // The phone: join the game, then a quiet pocket view of your stats. It only asks for attention
  // (vibrates, takes the full screen) when the game needs your answer.
  import { onMount } from 'svelte'
  import { fly, fade, scale } from 'svelte/transition'
  import { backOut } from 'svelte/easing'
  import { link, send, startLink, profile, saveProfile, buzz } from './link.svelte'
  import { tx } from '../lib/settings.svelte'
  import { md } from '../ui/md'
  import MiniGame from './MiniGame.svelte'
  import type { Prompt } from '../lib/protocol'
  import { HW } from '../lib/theme'
  import Star from '@lucide/svelte/icons/star'
  import Gift from '@lucide/svelte/icons/gift'
  import Candy from '@lucide/svelte/icons/candy'
  import Trophy from '@lucide/svelte/icons/trophy'
  import Hourglass from '@lucide/svelte/icons/hourglass'
  import Users from '@lucide/svelte/icons/users'
  import Backpack from '@lucide/svelte/icons/backpack'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Beer from '@lucide/svelte/icons/beer'
  import Martini from '@lucide/svelte/icons/martini'
  import Tv from '@lucide/svelte/icons/tv'
  import Dices from '@lucide/svelte/icons/dices'
  import Check from '@lucide/svelte/icons/check'
  import WifiOff from '@lucide/svelte/icons/wifi-off'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Send from '@lucide/svelte/icons/send'
  import Hand from '@lucide/svelte/icons/hand'

  onMount(startLink)

  const v = $derived(link.view)
  const me = $derived(v?.lobby?.me)
  const pic = (avatar: string) => link.portraits[avatar]

  // ─── Joining ───
  let name = $state(profile()?.name ?? '')
  let wantReady = false
  /**
   * In the lobby but unknown to the game (first visit, or the game's tab was reloaded): join at once,
   * with last time's profile, so the screen shows you arriving. Ready stays ready.
   */
  $effect(() => {
    if (v?.phase !== 'lobby' || me) return
    const p = profile()
    const free = v.lobby!.colors.filter((c) => !v.lobby!.taken.includes(c))
    const avatar = (p && v.lobby!.avatars.includes(p.avatar) ? p.avatar : v.lobby!.avatars[Math.floor(Math.random() * v.lobby!.avatars.length)])
    const color = (p && free.includes(p.color) ? p.color : free[0])
    join({ avatar, color })
    if (wantReady && name.trim()) send({ t: 'ready', on: true })
  })

  let nameTimer = 0
  function join(change: Partial<{ avatar: string; color: string }> = {}) {
    const p = { name: name.trim(), avatar: change.avatar ?? me?.avatar ?? '', color: change.color ?? me?.color ?? '' }
    send({ t: 'join', ...p })
    saveProfile(p)
  }
  function typed() {
    clearTimeout(nameTimer)
    nameTimer = setTimeout(() => join(), 250) as unknown as number
  }
  function ready(on: boolean) {
    wantReady = on
    join()
    send({ t: 'ready', on })
    buzz(on ? [20, 40, 20] : 10)
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  // ─── Answering ───
  let answered = $state(0)
  let lastPrompt = 0
  // A finished minigame stays up (score, "watch the screen") until the game moves on.
  const prompt = $derived(v?.prompt && (v.prompt.id !== answered || v.prompt.kind === 'game') ? v.prompt : null)
  $effect(() => {
    if (prompt && prompt.id !== lastPrompt) {
      lastPrompt = prompt.id
      buzz(prompt.kind === 'game' ? [80, 60, 80] : [60, 40, 60])
      if (prompt.kind === 'number') num = ''
    }
  })
  function answer(p: Prompt, value: number | string) {
    send({ t: 'answer', q: p.id, v: value })
    answered = p.id
    buzz(12)
  }
  let num = $state('')

  const groups = (opts: { group?: string }[]) => opts.map((o, i) => (i === 0 || o.group !== opts[i - 1].group ? o.group : undefined))
  const face = (id: string) => v?.players?.find((p) => p.id === id)
  const nth = (n: number) => tx(`${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`, `${n}${n === 1 ? 'er' : 'e'}`)
</script>

<!-- The game's own world behind every screen, dimmed so text always wins. -->
<div class="scene" style="background-image:url(/phone/bg-{HW ? 'halloween' : 'xmas'}.webp)" aria-hidden="true"></div>

{#snippet starIcon(size: number)}
  {#if HW}
    <!-- A pumpkin, drawn in Lucide's stroke so it sits with the rest. -->
    <svg class="lucide" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 7c-1.6-1.3-5.6-1.4-7.5 1.2-2 2.8-1.4 8.7 1.8 10.9 1.7 1.2 3.9.9 5.7-.2 1.8 1.1 4 1.4 5.7.2 3.2-2.2 3.8-8.1 1.8-10.9C17.6 5.6 13.6 5.7 12 7Z" />
      <path d="M12 7c-.8 3.5-.8 8 0 11.8" /><path d="M12 7c.2-1.6 1-2.8 2.4-3.6" />
    </svg>
  {:else}
    <Star {size} fill="currentColor" fill-opacity="0.25" />
  {/if}
{/snippet}
{#snippet giftIcon(size: number)}
  {#if HW}<Candy {size} />{:else}<Gift {size} />{/if}
{/snippet}

{#if !link.connected}
  <div class="offline" role="status" transition:fly={{ y: -30, duration: 200 }}><WifiOff size={16} /> {tx('Reconnecting…', 'Reconnexion…')}</div>
{/if}

{#if !v}
  <main class="center"><div class="spinner"></div><p class="dim">{tx('Finding the game…', 'On cherche la partie…')}</p></main>
{:else if v.phase === 'full'}
  <main class="center">
    <span class="bigicon"><Tv size={56} strokeWidth={1.5} /></span>
    <h1>{tx('A game is under way', 'Une partie est en cours')}</h1>
    <p class="dim">{tx('Watch the big screen, you can join the next one.', 'Regarde le grand écran, tu pourras rejoindre la prochaine.')}</p>
  </main>
{:else if v.phase === 'lobby'}
  {@const l = v.lobby!}
  {#if me?.ready}
    <main class="center ready" style="--c:{me.color}" in:scale={{ start: 0.92, duration: 320, easing: backOut }}>
      <div class="hero">{#if pic(me.avatar)}<img src={pic(me.avatar)} alt="" />{/if}</div>
      <h1 class="display">{me.name}</h1>
      <p class="ok"><Check size={18} strokeWidth={3} /> {tx("You're in", 'Tu es dans la partie')}</p>
      <p class="dim">{tx(`${l.count} ready. Watch the big screen, the game starts soon.`, `${l.count} prêt${l.count > 1 ? 's' : ''}. Regarde le grand écran, ça va commencer.`)}</p>
      <button class="ghost" onclick={() => ready(false)}><Pencil size={16} /> {tx('Change', 'Modifier')}</button>
    </main>
  {:else}
    <main class="join" style="--c:{me?.color ?? 'var(--candy)'}">
      <h1 class="display title">{tx('Join the game', 'Rejoins la partie')}</h1>
      <label class="field">
        <span>{tx('Your name', 'Ton prénom')}</span>
        <input
          bind:value={name}
          oninput={typed}
          maxlength="14"
          autocomplete="nickname"
          autocapitalize="words"
          enterkeyhint="done"
          placeholder={tx('Name…', 'Prénom…')}
        />
      </label>
      <section>
        <h2>{tx('Character', 'Personnage')}</h2>
        <div class="avatars">
          {#each l.avatars as a}
            <button class="avatar" class:on={me?.avatar === a} onclick={() => (join({ avatar: a }), buzz(8))} aria-pressed={me?.avatar === a}>
              {#if pic(a)}<img src={pic(a)} alt="" />{:else}<span class="dim">…</span>{/if}
            </button>
          {/each}
        </div>
      </section>
      <section>
        <h2>{tx('Colour', 'Couleur')}</h2>
        <div class="colors">
          {#each l.colors as c}
            <button class="color" class:on={me?.color === c} disabled={l.taken.includes(c)} style="--sw:{c}" onclick={() => (join({ color: c }), buzz(8))} aria-label={c} aria-pressed={me?.color === c}>
              {#if me?.color === c}<Check size={18} strokeWidth={3} />{/if}
            </button>
          {/each}
        </div>
      </section>
      <button class="cta" disabled={!name.trim() || !me} onclick={() => ready(true)}><Check size={22} strokeWidth={3} /> {tx("I'm ready", 'Je suis prêt')}</button>
    </main>
  {/if}
{:else if v.me}
  {@const m = v.me}
  {@const mine = v.driver?.id === m.id}
  <!-- The pocket view: who you are, what you have. Calm on purpose. -->
  <main class="pocket" style="--c:{m.color}">
    <div class="top">
      <span class="chip"><Hourglass size={15} /> {tx('Round', 'Tour')} {v.round}/{v.rounds}</span>
      <span class="chip"><Trophy size={15} /> {nth(m.rank)} {tx('of', 'sur')} {v.players?.length}</span>
    </div>
    <header class="me">
      <div class="hero">{#if pic(m.avatar)}<img src={pic(m.avatar)} alt="" />{/if}</div>
      <h1 class="display">{m.name}</h1>
    </header>
    <div class="stats">
      <div class="stat star">
        {@render starIcon(30)}
        <b>{m.stars}</b>
        <span>{tx('stars', 'étoiles')}</span>
      </div>
      <div class="stat gift">
        {@render giftIcon(30)}
        <b>{m.gifts}</b>
        <span>{tx('gifts', 'cadeaux')}</span>
      </div>
    </div>

    {#if v.crew}
      <section class="panel">
        <h2><Users size={15} /> {tx('Your crew', 'Ton équipage')} <em>{nth(v.crew.rank)} / {v.crew.teams}</em></h2>
        <div class="mates">
          {#each v.crew.members as f}
            <span class="mate" style="--mc:{f.color}">{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{/if}{f.name}</span>
          {/each}
        </div>
        <p class="crewscore"><span class="star">{@render starIcon(16)}</span> {v.crew.stars} <span class="gift">{@render giftIcon(16)}</span> {v.crew.gifts}</p>
      </section>
    {/if}

    {#if m.items.length}
      <section class="panel">
        <h2><Backpack size={15} /> {tx('Your bag', 'Ton sac')} <em>{m.items.length}/3</em></h2>
        {#each m.items as it}
          <div class="item"><span class="itile">{@html ico(it.icon)}</span><div><b>{it.name}</b><small>{@html ico(it.text)}</small></div></div>
        {/each}
        <p class="note">{tx('Use them at the start of your turn.', 'À utiliser au début de ton tour.')}</p>
      </section>
    {/if}

    {#if m.effects.length}
      <div class="fx">{#each m.effects as e}<span><Sparkles size={14} /> {e}</span>{/each}</div>
    {/if}

    <div class="drinks">
      <span><Beer size={18} /> <b>{m.sips}</b> {tx('sips', m.sips > 1 ? 'gorgées' : 'gorgée')}</span>
      <span><Martini size={18} /> <b>{m.shots}</b> {tx('shots', m.shots > 1 ? 'shots' : 'shot')}</span>
      {#if m.bottoms}<span><Beer size={18} /> <b>{m.bottoms}</b> {tx('bottoms up', 'cul sec')}</span>{/if}
    </div>

    <footer class="status" class:mine>
      {#if mine}
        <Dices size={22} /> <strong>{tx("It's your turn!", "C'est ton tour !")}</strong>
      {:else if v.driver}
        <span class="pp sm" style="--mc:{v.driver.color}">{#if pic(v.driver.avatar)}<img src={pic(v.driver.avatar)} alt="" />{/if}</span>
        <span><b style="color:{v.driver.color}">{v.driver.name}</b> {tx('is playing', 'joue')}</span>
        <span class="watch"><Tv size={16} /> {tx('Watch the screen', "Regarde l'écran")}</span>
      {/if}
    </footer>
  </main>

  {#if prompt}
    {#key prompt.id}
      {#if prompt.kind === 'game'}
        <MiniGame q={prompt} done={(val) => answer(prompt, val)} live={(val, label) => send({ t: 'live', q: prompt.id, v: val, label })} />
      {:else}
        <div class="sheet" class:urgent={prompt.kind === 'ok' && prompt.urgent} style="--c:{m.color}; --bg:url(/phone/bg-{HW ? 'halloween' : 'xmas'}.webp)" transition:fly={{ y: 80, duration: 260 }}>
          <div class="ask">
            {#if prompt.icon}<div class="aicon">{@html ico(prompt.icon)}</div>{/if}
            <h1>{@html ico(prompt.title)}</h1>
            {#if 'body' in prompt && prompt.body}<p class="body">{@html md(prompt.body)}</p>
            {:else if prompt.kind === 'ok'}<p class="body onscreen"><Tv size={18} /> {tx("It's on the big screen", 'Tout est sur le grand écran')}</p>{/if}
          </div>
          <div class="answers">
            {#if prompt.kind === 'ok'}
              <button class="cta" onclick={() => answer(prompt, 1)}>{#if prompt.urgent}<Hand size={22} />{/if} {@html ico(prompt.label)}</button>
            {:else if prompt.kind === 'choice'}
              {@const heads = groups(prompt.options)}
              <div class="options" class:grid={prompt.grid}>
                {#each prompt.options as o, i}
                  {#if heads[i]}<h2 class="group">{heads[i]}</h2>{/if}
                  <button class="option" disabled={o.off} onclick={() => answer(prompt, i)}>
                    {#if o.icon}<span class="oi">{@html ico(o.icon)}</span>{/if}
                    <span class="ol"><b>{@html ico(o.label)}</b>{#if o.sub}<small>{@html ico(o.sub)}</small>{/if}</span>
                  </button>
                {/each}
              </div>
            {:else if prompt.kind === 'player'}
              <div class="options grid">
                {#each prompt.ids as id}
                  {@const f = face(id)}
                  {#if f}
                    <button class="option person" style="--mc:{f.color}" onclick={() => answer(prompt, id)}>
                      <span class="pp">{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{/if}</span>
                      <b>{f.name}</b>
                    </button>
                  {/if}
                {/each}
              </div>
            {:else if prompt.kind === 'number'}
              <form class="number" onsubmit={(e) => (e.preventDefault(), num !== '' && answer(prompt, Number(num)))}>
                <!-- svelte-ignore a11y_autofocus -->
                <input bind:value={num} type="number" inputmode="numeric" min={prompt.min} max={prompt.max} enterkeyhint="send" autofocus placeholder="?" aria-label={prompt.title} />
                <button class="cta" disabled={num === ''}><Send size={20} /> {tx('Send', 'Envoyer')}</button>
              </form>
            {/if}
          </div>
        </div>
      {/if}
    {/key}
  {:else if v.prompt && v.prompt.id === answered}
    <div class="sent" role="status" transition:fade={{ duration: 150 }}><Check size={16} strokeWidth={3} /> {tx('Sent', 'Envoyé')}</div>
  {/if}
{/if}

<style>
  /* ── The world behind ── */
  .scene {
    position: fixed;
    inset: 0;
    z-index: 0;
    background-size: cover;
    background-position: center top;
    filter: blur(2px) saturate(1.15);
    transform: scale(1.04); /* hides the blur's soft edge */
  }
  .scene::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, color-mix(in oklab, var(--ink) 55%, transparent) 0%, color-mix(in oklab, var(--ink) 82%, transparent) 34%, var(--ink) 58%);
  }

  main {
    position: relative;
    z-index: 1;
    height: 100dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding: calc(16px + env(safe-area-inset-top, 0px)) 18px calc(18px + env(safe-area-inset-bottom, 0px));
  }
  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    text-align: center;
  }
  h1 {
    margin: 0;
    font: 800 23px / 1.15 var(--label);
    text-wrap: balance;
  }
  .display {
    font: 400 clamp(40px, 12vw, 54px) / 0.95 var(--display);
    color: var(--c);
    text-shadow: 0 3px 0 rgba(0, 0, 0, 0.35), 0 10px 30px rgba(0, 0, 0, 0.5);
    overflow-wrap: anywhere;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 0 0 12px;
    font: 700 12px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--bone-dim);
  }
  h2 em {
    margin-left: auto;
    font-style: normal;
    text-transform: none;
    letter-spacing: 0.04em;
    color: var(--bone);
  }
  .dim {
    color: var(--bone-dim);
    margin: 0;
    line-height: 1.4;
  }
  .bigicon {
    color: var(--candy);
  }
  .spinner {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 3px solid rgba(242, 234, 214, 0.15);
    border-top-color: var(--candy);
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      rotate: 1turn;
    }
  }
  .offline {
    position: fixed;
    z-index: 50;
    top: calc(10px + env(safe-area-inset-top, 0px));
    left: 50%;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 999px;
    background: var(--blood);
    color: #fff;
    font: 700 13px var(--label);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  }

  /* The character, cut out, standing on a pool of its colour. */
  .hero {
    position: relative;
    width: 150px;
    aspect-ratio: 1;
    flex: none;
  }
  .hero::before {
    content: '';
    position: absolute;
    left: 14%;
    right: 14%;
    bottom: 4%;
    height: 22%;
    border-radius: 50%;
    background: radial-gradient(closest-side, color-mix(in oklab, var(--c) 70%, transparent), transparent);
    filter: blur(6px);
  }
  .hero img {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
  }

  /* ── Joining ── */
  .join {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .title {
    margin-top: 8px;
    color: var(--candy);
  }
  .field {
    display: grid;
    gap: 8px;
  }
  .field span {
    font: 700 12px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--bone-dim);
  }
  .field input {
    width: 100%;
    padding: 15px 16px;
    border-radius: 16px;
    border: 2px solid color-mix(in oklab, var(--c) 55%, transparent);
    background: color-mix(in oklab, var(--ink-2) 85%, transparent);
    color: var(--bone);
    caret-color: var(--c);
    font: 700 22px var(--label);
    outline: none;
    transition: border-color 0.15s;
  }
  .field input::placeholder {
    color: color-mix(in oklab, var(--bone-dim) 70%, transparent);
  }
  .field input:focus {
    border-color: var(--c);
  }
  .avatars {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
  }
  .avatar {
    aspect-ratio: 3 / 4;
    padding: 0;
    border-radius: 16px;
    border: 2px solid rgba(242, 234, 214, 0.08);
    background: color-mix(in oklab, var(--ink-2) 85%, transparent);
    overflow: hidden;
    transition: transform 0.14s cubic-bezier(0.2, 0, 0, 1), border-color 0.14s, background 0.14s;
  }
  .avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .avatar.on {
    border-color: var(--c);
    background: color-mix(in oklab, var(--c) 28%, var(--ink-2));
    transform: translateY(-3px);
  }
  .avatar:active {
    transform: scale(0.94);
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 12px;
  }
  .color {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 50%;
    border: 3px solid transparent;
    background: var(--sw);
    color: var(--ink);
    transition: transform 0.14s cubic-bezier(0.2, 0, 0, 1);
  }
  .color.on {
    border-color: var(--bone);
    transform: scale(1.1);
  }
  .color:active {
    transform: scale(0.92);
  }
  .color:disabled {
    /* taken: struck through, still recognisable */
    background: linear-gradient(135deg, transparent 45%, var(--ink) 45% 55%, transparent 55%), var(--sw);
    opacity: 0.3;
    cursor: default;
  }
  .cta {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    width: 100%;
    padding: 20px;
    border: 0;
    border-radius: 20px;
    background: var(--blood);
    color: #fff;
    font: 800 19px var(--label);
    box-shadow: 0 12px 32px -8px color-mix(in oklab, var(--blood) 70%, transparent);
    transition: transform 0.12s cubic-bezier(0.2, 0, 0, 1), opacity 0.2s;
  }
  .cta:active {
    transform: scale(0.97);
  }
  .cta:disabled {
    opacity: 0.35;
    box-shadow: none;
  }
  .join .cta {
    margin-top: auto;
  }
  .ready .hero {
    width: 210px;
  }
  .ghost {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 14px;
    padding: 12px 22px;
    border-radius: 14px;
    border: 1px solid rgba(242, 234, 214, 0.25);
    background: color-mix(in oklab, var(--ink) 60%, transparent);
    font: 600 15px var(--ui);
  }
  .ok {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    color: var(--slime);
    font: 700 16px var(--label);
  }

  /* ── Pocket view ── */
  .pocket {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .top {
    display: flex;
    justify-content: space-between;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 999px;
    background: color-mix(in oklab, var(--ink) 70%, transparent);
    border: 1px solid rgba(242, 234, 214, 0.12);
    font: 700 13px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .me {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-top: -6px;
    text-align: center;
  }
  .me .display {
    margin-top: -14px;
  }
  .stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .stat {
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: 16px 10px 14px;
    border-radius: 22px;
    background: color-mix(in oklab, var(--ink-2) 88%, transparent);
    border: 1px solid rgba(242, 234, 214, 0.1);
  }
  .stat b {
    margin-top: 4px;
    font: 800 42px / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .stat span {
    font: 600 12px var(--label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--bone-dim);
  }
  .star {
    color: var(--candy);
  }
  .stat.star b {
    color: var(--candy);
  }
  .gift {
    color: var(--blood);
  }
  .stat.gift b {
    color: var(--bone);
  }
  :global([data-theme='halloween']) .gift {
    color: var(--hex);
  }
  .panel {
    padding: 14px 16px;
    border-radius: 20px;
    background: color-mix(in oklab, var(--ink-2) 80%, transparent);
    border: 1px solid rgba(242, 234, 214, 0.08);
  }
  .mates {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .mate {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px 4px 4px;
    border-radius: 999px;
    background: color-mix(in oklab, var(--mc) 24%, transparent);
    font: 700 14px var(--label);
  }
  .mate img {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    object-fit: cover;
    background: color-mix(in oklab, var(--mc) 40%, var(--ink));
  }
  .crewscore {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 12px 0 0;
    font: 700 16px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .crewscore .gift {
    margin-left: 10px;
  }
  .crewscore span {
    display: inline-flex;
  }
  .item {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 10px 0;
  }
  .item + .item {
    border-top: 1px solid rgba(242, 234, 214, 0.08);
  }
  .itile {
    display: grid;
    place-items: center;
    flex: none;
    width: 46px;
    height: 46px;
    border-radius: 14px;
    background: rgba(242, 234, 214, 0.06);
    font-size: 26px;
  }
  .item b {
    display: block;
    font: 700 15px var(--label);
  }
  .item small {
    color: var(--bone-dim);
    font-size: 14px;
    line-height: 1.35;
  }
  .note {
    margin: 6px 0 0;
    color: var(--bone-dim);
    font-size: 13px;
  }
  .fx {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .fx span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    background: color-mix(in oklab, var(--hex) 24%, var(--ink));
    font-size: 14px;
  }
  .drinks {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px 18px;
    color: var(--bone-dim);
    font: 600 14px var(--ui);
  }
  .drinks span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .drinks b {
    color: var(--bone);
    font: 800 16px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .status {
    position: sticky;
    bottom: 0;
    margin-top: auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px 10px;
    padding: 14px 16px;
    border-radius: 20px;
    background: var(--ink-2);
    border: 1px solid rgba(242, 234, 214, 0.1);
    box-shadow: 0 -12px 28px 4px var(--ink);
    font: 600 15px var(--ui);
  }
  .status b {
    font-family: var(--label);
  }
  .status .watch {
    flex-basis: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--bone-dim);
    font-size: 14px;
  }
  .status.mine {
    background: var(--candy);
    border-color: transparent;
    color: var(--ink);
    animation: nudge 1.6s cubic-bezier(0.2, 0, 0, 1) infinite;
  }
  .status.mine strong {
    font: 800 19px var(--label);
  }
  @keyframes nudge {
    0%,
    70%,
    100% {
      transform: none;
    }
    80% {
      transform: translateY(-3px);
    }
  }
  .pp {
    width: 64px;
    height: 64px;
    flex: none;
    border-radius: 18px;
    overflow: hidden;
    background: color-mix(in oklab, var(--mc) 32%, var(--ink-2));
  }
  .pp.sm {
    width: 32px;
    height: 32px;
    border-radius: 10px;
  }
  .pp img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* ── A question: the whole screen, big targets ── */
  .sheet {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: calc(28px + env(safe-area-inset-top, 0px)) 18px calc(18px + env(safe-area-inset-bottom, 0px));
    background:
      linear-gradient(180deg, color-mix(in oklab, var(--ink) 72%, transparent), color-mix(in oklab, var(--ink) 90%, transparent) 30%, var(--ink) 55%),
      var(--bg) center top / cover;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .sheet.urgent {
    background: radial-gradient(circle at 50% 30%, #7a0f22, var(--ink));
    animation: throb 0.6s ease-in-out infinite alternate;
  }
  @keyframes throb {
    to {
      box-shadow: inset 0 0 80px rgba(255, 31, 75, 0.5);
    }
  }
  .ask {
    text-align: center;
  }
  .aicon {
    font-size: 52px;
    line-height: 1.1;
    margin-bottom: 6px;
  }
  .body {
    margin: 10px auto 0;
    max-width: 32ch;
    color: var(--bone-dim);
    font-size: 16px;
    line-height: 1.45;
  }
  .onscreen {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .answers {
    margin-top: auto;
  }
  .options {
    display: grid;
    gap: 10px;
  }
  .options.grid {
    grid-template-columns: 1fr 1fr;
  }
  .group {
    grid-column: 1 / -1;
    margin: 8px 0 0;
  }
  .option {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px;
    min-height: 64px;
    border-radius: 18px;
    border: 1px solid rgba(242, 234, 214, 0.14);
    background: color-mix(in oklab, var(--ink-2) 90%, var(--bone) 4%);
    text-align: left;
    transition: transform 0.12s cubic-bezier(0.2, 0, 0, 1), background 0.12s, border-color 0.12s;
  }
  .option:active {
    transform: scale(0.97);
    border-color: var(--c);
    background: color-mix(in oklab, var(--c) 18%, var(--ink-2));
  }
  .option:disabled {
    opacity: 0.3;
  }
  .options.grid .option {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .oi {
    font-size: 30px;
    line-height: 1;
  }
  .ol {
    display: grid;
    gap: 3px;
  }
  .ol b {
    font: 700 16px var(--label);
  }
  .ol small {
    color: var(--bone-dim);
    font-size: 13px;
    line-height: 1.3;
  }
  .person {
    align-items: center !important;
    border-color: color-mix(in oklab, var(--mc) 50%, transparent);
    background: color-mix(in oklab, var(--mc) 14%, var(--ink-2));
  }
  .person b {
    font: 700 16px var(--label);
  }
  .number {
    display: grid;
    gap: 14px;
  }
  .number input {
    width: 100%;
    padding: 18px;
    border-radius: 20px;
    border: 2px solid rgba(242, 234, 214, 0.2);
    background: color-mix(in oklab, var(--ink-2) 90%, transparent);
    color: var(--bone);
    caret-color: var(--c);
    font: 800 56px var(--label);
    text-align: center;
    outline: none;
  }
  .number input:focus {
    border-color: var(--c);
  }
  .sent {
    position: fixed;
    z-index: 10;
    left: 50%;
    bottom: calc(96px + env(safe-area-inset-bottom, 0px));
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 20px;
    border-radius: 999px;
    background: var(--slime);
    color: var(--ink);
    font: 700 15px var(--label);
    box-shadow: 0 10px 24px -6px rgba(0, 0, 0, 0.5);
  }
  :global(.lucide) {
    flex: none;
  }
</style>
