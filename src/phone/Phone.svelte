<script lang="ts">
  // The phone: join the game, then a quiet pocket view of your stats. It only asks for attention
  // (vibrates, takes the full screen) when the game needs your answer. On a laptop the same page opens out:
  // your things on the left, the question in the middle, everyone on the right.
  import { fly, fade } from 'svelte/transition'
  import { MediaQuery } from 'svelte/reactivity'
  import { ico } from '../lib/icons'
  import { link, send, profile, saveProfile, buzz, become, takeBack } from './link.svelte'
  import { tx } from '../lib/settings.svelte'
  import { DISCO, HW } from '../lib/theme'
  import type { Face, Prompt } from '../lib/protocol'
  import Ask from './Ask.svelte'
  import Disco from './Disco.svelte'
  import MiniGame from './MiniGame.svelte'
  import Trophy from '@lucide/svelte/icons/trophy'
  import Hourglass from '@lucide/svelte/icons/hourglass'
  import Users from '@lucide/svelte/icons/users'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Beer from '@lucide/svelte/icons/beer'
  import Martini from '@lucide/svelte/icons/martini'
  import Tv from '@lucide/svelte/icons/tv'
  import Dices from '@lucide/svelte/icons/dices'
  import Check from '@lucide/svelte/icons/check'
  import WifiOff from '@lucide/svelte/icons/wifi-off'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Smartphone from '@lucide/svelte/icons/smartphone'

  const wide = new MediaQuery('(min-width: 820px) and (min-height: 500px)')
  const v = $derived(link.view!) // mounted once the first view is in
  const me = $derived(v.lobby?.me)
  const m = $derived(v.me)
  const mine = $derived(!!m && v.driver?.id === m.id)
  const pic = (avatar: string) => link.portraits[avatar]

  // ─── Joining ───
  let name = $state(profile()?.name ?? '')
  let wantReady = false
  /**
   * In the lobby but unknown to the game (first visit, or the game's tab was reloaded): join at once,
   * with last time's profile, so the screen shows you arriving. Ready stays ready.
   */
  $effect(() => {
    if (v.phase !== 'lobby' || me) return
    const p = profile()
    const free = v.lobby!.colors.filter((c) => !v.lobby!.taken.some((t) => t.color === c))
    const avatar = (p && v.lobby!.avatars.includes(p.avatar) ? p.avatar : v.lobby!.avatars[Math.floor(Math.random() * v.lobby!.avatars.length)])
    const color = (p && free.includes(p.color) ? p.color : free[0])
    join({ avatar, color })
    if (wantReady && name.trim()) send({ t: 'ready', on: true })
  })

  let nameTimer = 0
  function join(change: Partial<{ avatar: string; color: string }> = {}) {
    clearTimeout(nameTimer)
    const p = { name: name.trim(), avatar: change.avatar ?? me?.avatar ?? '', color: change.color ?? me?.color ?? '' }
    send({ t: 'join', ...p })
    saveProfile(p)
  }
  function typed() {
    clearTimeout(nameTimer)
    nameTimer = setTimeout(() => join(), 250) as unknown as number
  }
  function ready(on: boolean) {
    if (on && (!name.trim() || !me)) return
    wantReady = on
    join()
    send({ t: 'ready', on })
    buzz(on ? [20, 40, 20] : 10)
    ;(document.activeElement as HTMLElement | null)?.blur()
    if (on) awake()
  }
  // Keeps the screen on where the browser allows it (https only, so only through PHONE_URL).
  const awake = () => void navigator.wakeLock?.request('screen').catch(() => {})

  // ─── Answering ───
  let answered = $state(0)
  let lastPrompt = 0
  // A finished minigame stays up (score, "watch the screen") until the game moves on.
  const prompt = $derived(v.prompt && (v.prompt.id !== answered || v.prompt.kind === 'game') ? v.prompt : null)
  $effect(() => {
    if (prompt && prompt.id !== lastPrompt) {
      lastPrompt = prompt.id
      open = -1
      buzz(prompt.kind === 'game' || prompt.kind === 'pad' ? [80, 60, 80] : [60, 40, 60])
    }
  })
  function answer(p: Prompt, value: number | string) {
    send({ t: 'answer', q: p.id, v: value })
    answered = p.id
    buzz(12)
  }

  /** Keyboard for the minigames, whatever they draw: a key presses one of the buttons on screen.
   *  1-9 = that button · left/up = the first · right/down = the last · space/enter = the main one.
   *  A game with other ideas marks its buttons with data-key="left | right | up | down | main". */
  const KEYS: Record<string, string> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'main', Enter: 'main' }
  let desk = $state<HTMLElement>()
  const down = new Map<string, HTMLButtonElement>()
  function gameKey(e: KeyboardEvent, on: boolean) {
    if (prompt?.kind !== 'game' || !desk || e.ctrlKey || e.metaKey || e.altKey) return
    const n = /^(Digit|Numpad)[1-9]$/.test(e.code) ? +e.code.slice(-1) : 0
    const k = KEYS[e.code]
    if (!n && !k) return
    e.preventDefault()
    if (e.repeat) return
    const all = [...desk.querySelectorAll<HTMLButtonElement>('button')]
    const b = on ? (n ? all[n - 1] : (desk.querySelector<HTMLButtonElement>(`[data-key=${k}]`) ?? (k === 'right' || k === 'down' ? all[all.length - 1] : all[0]))) : down.get(e.code)
    if (!b || (on && b.disabled)) return
    const r = b.getBoundingClientRect()
    b.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }))
    on ? down.set(e.code, b) : down.delete(e.code)
  }

  let open = $state(-1) // the bag item being read
  const nth = (n: number) => tx(`${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`, `${n}${n === 1 ? 'er' : 'e'}`)
</script>

<svelte:window onkeydown={(e) => gameKey(e, true)} onkeyup={(e) => gameKey(e, false)} />

{#if DISCO}
  <Disco live={v.phase === 'lobby' || mine || !!prompt} />
{:else}
  <!-- The game's own world behind every screen, dimmed so text always wins. -->
  <div class="scene" style="background-image:url(/phone/bg-{HW ? 'halloween' : 'xmas'}.webp)" aria-hidden="true"></div>
{/if}

{#snippet portrait(f: Face, cls = '')}
  <span class="pp {cls}" style="--c:{f.color}">{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{:else}{f.name[0] ?? ''}{/if}</span>
{/snippet}

{#if link.elsewhere}
  <main class="center">
    <Smartphone size={52} strokeWidth={1.5} />
    <h1>{tx('You are playing on another page', 'Tu joues sur une autre page')}</h1>
    <button class="btn main" onclick={takeBack}>{tx('Play here', 'Jouer ici')}</button>
  </main>
{:else}
  {#if !link.connected}
    <div class="offline pill lit" role="status" transition:fly={{ y: -30, duration: 200 }}><WifiOff size={16} /> {tx('Reconnecting…', 'Reconnexion…')}</div>
  {/if}

  {#if v.phase === 'full'}
    <main class="center">
      <Tv size={52} strokeWidth={1.5} />
      <h1>{tx('A game is under way', 'Une partie est en cours')}</h1>
      {#if v.players?.length}
        <p class="dim">{tx('Were you playing? Pick yourself to carry on.', 'Tu jouais déjà ? Choisis ton personnage pour continuer.')}</p>
        <div class="back">
          {#each v.players as f (f.id)}<button class="pill who" style="--c:{f.color}" onclick={() => become(f.id)}>{@render portrait(f)} {f.name}</button>{/each}
        </div>
      {:else}
        <p class="dim">{tx('Watch the big screen, you can join the next one.', 'Regarde le grand écran, tu pourras rejoindre la prochaine.')}</p>
      {/if}
    </main>
  {:else if v.phase === 'lobby'}
    {@const l = v.lobby!}
    {#if me?.ready}
      <main class="center" style="--mine:{me.color}" in:fade={{ duration: 180 }}>
        <div class="hero">{#if pic(me.avatar)}<img src={pic(me.avatar)} alt="" />{/if}</div>
        <h1 class="display">{me.name}</h1>
        <p class="pill in"><Check size={18} strokeWidth={3} /> {tx("You're in", 'Tu es dans la partie')}</p>
        <p class="dim">{tx(`${l.count} in so far. Watch the big screen, the game starts soon.`, `Déjà ${l.count} dans la partie. Regarde le grand écran, ça va commencer.`)}</p>
        <button class="btn" onclick={() => ready(false)}><Pencil size={16} /> {tx('Change', 'Modifier')}</button>
      </main>
    {:else}
      <main class="join" style="--mine:{me?.color ?? 'var(--candy)'}">
        <form onsubmit={(e) => (e.preventDefault(), wide.current ? ready(true) : (document.activeElement as HTMLElement | null)?.blur())}>
          <h1 class="display">{tx('Join the game', 'Rejoins la partie')}</h1>
          <label>
            <span class="lab">{tx('Your name', 'Ton prénom')}</span>
            <input class="glass" bind:value={name} oninput={typed} maxlength="14" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" placeholder={tx('Name…', 'Prénom…')} />
          </label>
          <div>
            <span class="lab">{tx('Character', 'Personnage')}</span>
            <div class="avatars">
              {#each l.avatars as a}
                <button type="button" class="glass avatar" class:lit={me?.avatar === a} style="--c:var(--mine)" onclick={() => (join({ avatar: a }), buzz(8))} aria-pressed={me?.avatar === a} aria-label={a.replace('character-', '')}>
                  {#if pic(a)}<img src={pic(a)} alt="" />{/if}
                </button>
              {/each}
            </div>
          </div>
          <div>
            <span class="lab">{tx('Colour', 'Couleur')}</span>
            <div class="colors">
              {#each l.colors as c}
                <button type="button" class="color" class:on={me?.color === c} disabled={l.taken.some((t) => t.color === c)} style="--sw:{c}" onclick={() => (join({ color: c }), buzz(8))} aria-label={c} aria-pressed={me?.color === c}>
                  {#if me?.color === c}<Check size={20} strokeWidth={3.5} />{/if}
                </button>
              {/each}
            </div>
          </div>
          <button type="button" class="btn main go" disabled={!name.trim() || !me} onclick={() => ready(true)}><Check size={22} strokeWidth={3} /> {tx("I'm ready", "C'est bon pour moi")}</button>
        </form>
      </main>
    {/if}
  {:else if m}
    <div class="shell" style="--mine:{m.color}">
      {#if wide.current || !prompt}
        <!-- The pocket view: who you are, what you have. Calm on purpose. -->
        <main class="pocket">
          <div class="top">
            <span class="pill chip" aria-label={tx('Round', 'Tour') + ` ${v.round}/${v.rounds}`}><Hourglass size={15} /> {#if wide.current}{tx('Round', 'Tour')}{/if} {v.round}/{v.rounds}</span>
            <span class="pill chip"><Trophy size={15} /> {nth(m.rank)}/{v.players?.length}</span>
          </div>
          <section class="glass me" style="--c:{m.color}">
            <div class="hero">{#if pic(m.avatar)}<img src={pic(m.avatar)} alt="" />{/if}</div>
            <h1 class="display">{m.name}</h1>
            <div class="stats">
              <span class="stat" style="color:var(--candy)">{@html ico(v.icons.star)} <b>{m.stars}</b> <small>{tx(m.stars > 1 ? 'stars' : 'star', m.stars > 1 ? 'étoiles' : 'étoile')}</small></span>
              <span class="stat" style="color:var(--ecto)">{@html ico(v.icons.gift)} <b>{m.gifts}</b> <small>{tx(m.gifts > 1 ? 'gifts' : 'gift', m.gifts > 1 ? 'cadeaux' : 'cadeau')}</small></span>
            </div>
          </section>

          <section class="bag" aria-label={tx('Your bag', 'Ton sac')}>
            {#each m.items as it, i}
              <button class="glass slot" class:lit={open === i} style="--c:var(--hex)" onclick={() => (open = open === i ? -1 : i)} aria-expanded={open === i}>
                <span class="si">{@html ico(it.icon)}</span> <b>{it.name}</b> <small class="wideonly">{@html ico(it.text)}</small>
              </button>
            {/each}
            {#each { length: Math.max(0, 3 - m.items.length) } as _}<span class="slot none"></span>{/each}
          </section>
          {#if m.items[open] && !wide.current}
            <p class="glass read" in:fade={{ duration: 120 }}>{@html ico(m.items[open].text)} <small>{tx('Use it at the start of your turn.', 'À utiliser au début de ton tour.')}</small></p>
          {/if}

          {#if v.crew}
            <section class="glass crew">
              <Users size={18} />
              <span class="mates">{#each v.crew.members as f (f.id)}{@render portrait(f, 'sm')}{/each}</span>
              <span class="cs">{@html ico(v.icons.star)} {v.crew.stars}</span><span class="cs">{@html ico(v.icons.gift)} {v.crew.gifts}</span>
              <span class="cs rk">{nth(v.crew.rank)}/{v.crew.teams}</span>
            </section>
          {/if}
          {#if m.effects.length}
            <div class="fx">{#each m.effects as e}<span class="pill" style="--c:var(--hex)"><Sparkles size={14} /> {@html ico(e)}</span>{/each}</div>
          {/if}

          <div class="drinks">
            <span><Beer size={18} /> <b>{m.sips}</b> {tx(m.sips > 1 ? 'sips' : 'sip', m.sips > 1 ? 'gorgées' : 'gorgée')}</span>
            <span><Martini size={18} /> <b>{m.shots}</b> {tx(m.shots > 1 ? 'shots' : 'shot', m.shots > 1 ? 'shots' : 'shot')}</span>
            {#if m.bottoms}<span><Beer size={18} /> <b>{m.bottoms}</b> {tx('bottoms up', 'cul sec')}</span>{/if}
          </div>

          {#if !wide.current && v.driver}
            <footer class="pill status" class:lit={mine} style="--c:{v.driver.color}">
              {#if mine}<Dices size={24} /> <strong>{tx("It's your turn!", "C'est ton tour !")}</strong>
              {:else}{@render portrait(v.driver, 'sm')} <span><b>{v.driver.name}</b> {tx('is playing', 'joue')}</span> <Tv size={18} />{/if}
            </footer>
          {/if}
        </main>
      {/if}

      {#if wide.current || prompt}
        <section class="desk" class:glass={wide.current} bind:this={desk}>
          {#if prompt}
            {#key prompt.id}
              <div class="turn" in:fly={{ y: wide.current ? 0 : 40, duration: 200 }}>
                {#if prompt.kind === 'game'}
                  <MiniGame q={prompt} done={(val) => answer(prompt, val)} live={(val, label) => send({ t: 'live', q: prompt.id, v: val, label })} />
                {:else}
                  <Ask q={prompt} {v} answer={(val) => answer(prompt, val)} />
                {/if}
              </div>
            {/key}
          {:else if v.driver}
            <div class="idle" in:fade={{ duration: 200 }}>
              {@render portrait(v.driver, 'xl')}
              <h1>{mine ? tx("It's your turn!", "C'est ton tour !") : tx(`${v.driver.name} is playing`, `${v.driver.name} joue`)}</h1>
              <p class="dim"><Tv size={18} /> {tx('Watch the big screen, questions show up here.', "Regarde le grand écran, les questions s'affichent ici.")}</p>
            </div>
          {/if}
        </section>
      {/if}

      {#if wide.current}
        <aside class="others">
          <h2>{tx('Players', 'La bande')}</h2>
          {#each v.players ?? [] as f (f.id)}
            <div class="pill row" class:lit={v.driver?.id === f.id} style="--c:{f.color}">{@render portrait(f)} <b>{f.name}</b> {#if v.driver?.id === f.id}<Dices size={20} />{/if}</div>
          {/each}
        </aside>
      {/if}
    </div>
    {#if !prompt && v.prompt && v.prompt.id === answered}
      <div class="pill sent" style="--c:var(--slime)" role="status" transition:fade={{ duration: 150 }}><Check size={16} strokeWidth={3} /> {tx('Sent', 'Envoyé')}</div>
    {/if}
  {/if}
{/if}

<style>
  .scene {
    position: fixed;
    inset: 0;
    z-index: 0;
    background-size: cover;
    background-position: center top;
    filter: blur(3px);
    transform: scale(1.04); /* hides the blur's soft edge */
  }
  .scene::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, color-mix(in oklab, var(--ink) 48%, transparent), color-mix(in oklab, var(--ink) 80%, transparent) 60%);
  }

  main,
  .shell {
    position: relative;
    z-index: 1;
    height: 100vh;
    height: 100dvh;
  }
  main {
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding: calc(84px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px));
  }
  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    text-align: center;
  }
  .btn,
  .pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
  }
  h1 {
    margin: 0;
    font: 800 24px/1.15 var(--label);
    text-wrap: balance;
  }
  .display {
    font: 400 clamp(32px, 10vw, 46px)/1 var(--display);
    overflow-wrap: anywhere;
  }
  .dim {
    margin: 0;
    max-width: 34ch;
    line-height: 1.45;
    color: var(--bone-dim);
  }
  .offline {
    --c: var(--blood);
    position: fixed;
    z-index: 50;
    top: calc(10px + env(safe-area-inset-top, 0px));
    left: 50%;
    width: 200px;
    margin-left: -100px;
    padding: 9px 0;
    font: 700 13px var(--label);
  }
  .in {
    --c: var(--slime);
    margin: 0;
    padding: 10px 18px;
    font: 700 15px var(--label);
  }

  .hero {
    flex: none;
    width: clamp(110px, 25vh, 210px);
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    background: radial-gradient(circle at 50% 40%, color-mix(in oklab, var(--mine) 75%, #fff), color-mix(in oklab, var(--mine) 60%, var(--ink)) 70%);
    border: 3px solid var(--mine);
  }
  .hero img,
  .avatar img,
  .pp img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .pp {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 45%, var(--ink));
    border: 2px solid var(--c);
    font: 800 15px var(--label);
  }
  .pp.sm {
    width: 34px;
    height: 34px;
  }
  .pp.xl {
    width: 190px;
    height: 190px;
    border-width: 4px;
  }
  .back {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .who {
    padding: 6px 18px 6px 6px;
    font: 700 16px var(--label);
  }

  /* ── Join ── */
  form {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-height: 100%;
  }
  .join h1 {
    text-align: center;
  }
  .lab {
    display: block;
    margin: 0 4px 7px;
    font: 600 14px var(--label);
    color: var(--bone-dim);
  }
  input {
    width: 100%;
    height: 58px;
    padding: 0 20px;
    border-radius: 999px;
    font: 700 20px var(--label);
    outline: none;
  }
  input:focus {
    --c: var(--mine);
    --fill: 34%;
    border-color: var(--mine);
  }
  input::placeholder {
    color: var(--bone-dim);
  }
  .avatars,
  .colors {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
  }
  .avatar {
    aspect-ratio: 1;
    padding: 0;
    border-radius: 20px;
    overflow: hidden;
  }
  .color {
    display: grid;
    place-items: center;
    height: 46px;
    padding: 0;
    border: 3px solid transparent;
    border-radius: 999px;
    background: var(--sw);
    background-clip: padding-box;
    color: #14081f;
  }
  .color.on {
    border-color: var(--bone);
  }
  .color:disabled {
    opacity: 0.16;
  }
  .go {
    position: sticky;
    bottom: 0;
    flex: none;
    min-height: 66px;
    margin-top: auto;
    font-size: 19px;
  }
  .go:disabled {
    opacity: 1;
    background: color-mix(in oklab, var(--ink) 70%, var(--bone-dim));
    box-shadow: none;
    color: var(--bone-dim);
  }

  /* ── Pocket ── */
  .pocket {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    position: absolute;
    top: calc(14px + env(safe-area-inset-top, 0px));
    left: 14px;
    right: 14px;
    display: flex;
    justify-content: space-between;
  }
  .chip {
    padding: 8px 12px;
    font: 700 13px var(--label);
    font-variant-numeric: tabular-nums;
  }
  .me {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex: 1 0 auto;
    padding: 16px;
    text-align: center;
    --fill: 34%;
  }
  .stats {
    display: flex;
    justify-content: center;
    gap: 26px;
  }
  .stat {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 26px;
  }
  .stat b {
    font: 800 32px/1 var(--label);
    font-variant-numeric: tabular-nums;
    color: var(--bone);
  }
  .stat small {
    font-size: 15px;
    color: var(--bone);
  }
  .bag {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .slot {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    min-height: 80px;
    padding: 8px 6px;
    border-radius: 20px;
  }
  .slot.none {
    border: 2px dashed rgba(255, 255, 255, 0.16);
  }
  .slot b {
    font: 600 12.5px/1.15 var(--label);
    overflow-wrap: anywhere;
  }
  .si {
    font-size: 28px;
    line-height: 1;
  }
  .wideonly {
    display: none;
  }
  .read {
    margin: 0;
    padding: 12px 16px;
    border-radius: 20px;
    line-height: 1.4;
  }
  .read small {
    display: block;
    margin-top: 4px;
    color: var(--bone-dim);
  }
  .crew {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 16px;
    border-radius: 999px;
    font: 700 15px var(--label);
  }
  .mates {
    display: flex;
    margin-right: auto;
  }
  .mates .pp + .pp {
    margin-left: -8px;
  }
  .cs {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .rk {
    color: var(--bone-dim);
  }
  .fx {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .fx .pill {
    padding: 6px 12px;
    font-size: 14px;
  }
  .drinks {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px 20px;
    font-size: 15px;
    color: var(--bone-dim);
  }
  .drinks span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .drinks b {
    color: var(--bone);
  }
  .status {
    flex: none;
    min-height: 60px;
    padding: 8px 20px;
    font-size: 17px;
  }
  .status strong {
    font: 800 19px var(--label);
  }
  .sent {
    position: fixed;
    z-index: 40;
    top: calc(56px + env(safe-area-inset-top, 0px));
    left: 50%;
    width: 130px;
    margin-left: -65px;
    padding: 9px 0;
    font: 700 14px var(--label);
  }

  .desk {
    position: absolute;
    inset: 0;
  }
  .turn {
    height: 100%;
  }

  @media (max-height: 700px) {
    .hero {
      width: 104px;
    }
    form {
      gap: 12px;
    }
  }
  /* A phone lying on its side: no room under the ball. */
  @media (max-height: 480px) {
    main {
      padding-top: calc(56px + env(safe-area-inset-top, 0px));
    }
  }

  /* ── Laptop ── */
  @media (min-width: 820px) and (min-height: 500px) {
    .join form {
      width: 520px;
      min-height: 0;
      margin: 70px auto 0;
      gap: 22px;
    }
    .center {
      padding-top: 150px;
    }
    .shell {
      display: grid;
      grid-template-columns: minmax(250px, 320px) minmax(0, 1fr) minmax(200px, 270px);
      gap: 22px;
      padding: 22px;
    }
    .pocket {
      height: auto;
      min-height: 0;
      padding: 0;
    }
    .top {
      position: static;
    }
    .me {
      flex: 0 0 auto;
    }
    .display {
      font-size: 38px;
    }
    .bag {
      grid-template-columns: 1fr;
    }
    .slot {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 3px 12px;
      min-height: 0;
      padding: 12px 16px;
      text-align: left;
      cursor: default;
    }
    .slot.none {
      min-height: 52px;
    }
    .slot b {
      font-size: 15px;
    }
    .si {
      grid-row: 1 / 3;
      align-self: center;
    }
    .slot small {
      grid-column: 2;
      font-size: 14px;
      line-height: 1.35;
      color: var(--bone-dim);
    }
    .wideonly {
      display: block;
    }
    .drinks {
      margin-top: auto;
    }
    /* Holds the minigames too: they fill the nearest containing block, and this is one. */
    .desk {
      position: relative;
      inset: auto;
      contain: layout;
      overflow: hidden;
      min-height: 0;
      margin-top: 128px;
    }
    .idle {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      height: 100%;
    }
    .idle h1 {
      font-size: 32px;
    }
    .idle p {
      display: flex;
      align-items: center;
      gap: 8px;
      max-width: none;
    }
    .others {
      display: flex;
      flex-direction: column;
      gap: 9px;
      min-height: 0;
      overflow-y: auto;
      scrollbar-width: none;
    }
    h2 {
      margin: 6px 0 4px 6px;
      font: 700 18px var(--label);
    }
    .row {
      justify-content: flex-start;
      flex: none;
      padding: 7px 18px 7px 7px;
      font: 700 16px var(--label);
    }
    .row b {
      margin-right: auto;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
</style>
