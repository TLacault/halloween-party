<script lang="ts">
  // The phone: join the game, then a quiet pocket view of your stats. It only asks for attention
  // (vibrates, takes the full screen) when the game needs your answer. On a laptop the same page opens out:
  // your things on the left, the question in the middle, everyone on the right. /admin.html adds the Admin button.
  import { untrack } from 'svelte'
  import { fly, fade } from 'svelte/transition'
  import { MediaQuery } from 'svelte/reactivity'
  import { ico } from '../lib/icons'
  import { ADMIN, link, send, profile, saveProfile, buzz, become, takeBack } from './link.svelte'
  import { tx } from '../lib/settings.svelte'
  import { DISCO, HW } from '../lib/theme'
  import { MAX_PLAYERS, sameName, tooClose, type Prompt } from '../lib/protocol'
  import Ask from './Ask.svelte'
  import Admin from './Admin.svelte'
  import MiniGame from './MiniGame.svelte'
  import Beer from '@lucide/svelte/icons/beer'
  import Martini from '@lucide/svelte/icons/martini'
  import GlassWater from '@lucide/svelte/icons/glass-water'
  import Tv from '@lucide/svelte/icons/tv'
  import Dices from '@lucide/svelte/icons/dices'
  import Check from '@lucide/svelte/icons/check'
  import WifiOff from '@lucide/svelte/icons/wifi-off'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Pipette from '@lucide/svelte/icons/pipette'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import Scan from '@lucide/svelte/icons/maximize'
  import Sliders from '@lucide/svelte/icons/sliders-horizontal'

  const wide = new MediaQuery('(min-width: 820px) and (min-height: 500px)')
  const v = $derived(link.view!) // mounted once the first view is in
  const me = $derived(v.lobby?.me)
  const m = $derived(v.me)
  const mine = $derived(!!m && v.driver?.id === m.id)
  const pic = (avatar: string) => link.portraits[avatar]

  // ─── Joining ───
  let name = $state(profile()?.name ?? '')
  // What the form shows. The game may refuse it (taken in between), so `me` alone isn't enough.
  let avatar = $state('')
  let wish = $state('')
  let warn = $state('') // why a colour was refused
  let wantReady = false
  const owner = (c: string) => v.lobby?.taken.find((t) => tooClose(t.color, c))
  const color = $derived(wish && !owner(wish) ? wish : (me?.color ?? ''))
  /** Whoever has this character under the name typed here: one of the two has to change. */
  const twin = (a: string) => (name.trim() ? v.lobby?.taken.find((t) => !t.off && t.avatar === a && sameName(t.name, name)) : undefined)
  const clash = $derived(twin(avatar))
  /**
   * In the lobby but unknown to the game (first visit, or the game's tab was reloaded): join at once,
   * with last time's profile, so the screen shows you arriving. Ready stays ready.
   */
  $effect(() => {
    if (v.phase !== 'lobby' || me || v.lobby!.full) return
    untrack(() => {
      const l = v.lobby!
      const p = profile()
      avatar = p && l.avatars.includes(p.avatar) ? p.avatar : l.avatars[Math.floor(Math.random() * l.avatars.length)]
      wish = p?.color && !owner(p.color) ? p.color : (l.colors.find((c) => !owner(c)) ?? '')
      join()
      if (wantReady && name.trim()) send({ t: 'ready', on: true })
    })
  })
  $effect(() => {
    if (me) untrack(() => (avatar ||= me.avatar))
  })

  let nameTimer = 0
  function join() {
    clearTimeout(nameTimer)
    if (clash) return
    const p = { name: name.trim(), avatar, color: color || wish }
    send({ t: 'join', ...p })
    saveProfile(p)
  }
  const soon = () => (clearTimeout(nameTimer), (nameTimer = setTimeout(join, 250) as unknown as number))
  function paint(c: string) {
    const o = owner(c)
    const bright = Math.max(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
    const taken = v.lobby!.colors.includes(c)
    warn = o ? tx(taken ? `${o.name || 'Someone'} already has this colour` : `Too close to ${o.name || 'someone'}'s colour, change it a bit more`, taken ? `${o.name || "Quelqu'un"} a déjà cette couleur` : `Trop proche de la couleur de ${o.name || "quelqu'un d'autre"}, change un peu plus`)
      : bright < 110 ? tx("Too dark, we won't see you on the screen", "Trop sombre, on te verra pas à l'écran") : ''
    if (warn) return buzz(30)
    wish = c
    buzz(8)
    soon()
  }
  function ready(on: boolean) {
    if (on && (!name.trim() || !me || clash)) return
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
      // The clock is running: the admin panel makes way.
      if ('ms' in prompt || prompt.kind === 'game' || (prompt.kind === 'ok' && prompt.urgent)) panel = false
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

  const zoom = () => (send({ t: 'wide' }), buzz(8))
  let panel = $state(false) // the admin panel
  const nth = (n: number) => tx(`${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`, `${n}${n === 1 ? 'er' : 'e'}`)
</script>

<svelte:window onkeydown={(e) => (panel && e.key === 'Escape' ? (panel = false) : gameKey(e, true))} onkeyup={(e) => gameKey(e, false)} />

<!-- The game's own world behind every screen, dimmed so text always wins. -->
<div class="scene" class:calm={v.phase === 'game'} style="background-image:url(/phone/bg-{DISCO ? 'disco' : HW ? 'halloween' : 'xmas'}.webp)" aria-hidden="true"></div>

{#snippet hero(a: string)}<div class="hero">{#if pic(a)}<img src={pic(a)} alt="" />{/if}</div>{/snippet}

{#if link.elsewhere}
  <main class="center">
    <Smartphone size={44} strokeWidth={1.5} />
    <h1>{tx('You are playing in another tab', 'Tu joues déjà dans un autre onglet')}</h1>
    <button class="btn main" onclick={takeBack}>{tx('Play here', 'Jouer ici')}</button>
  </main>
{:else}
  {#if !link.connected}
    <div class="toast glass" role="status" transition:fly={{ y: -20, duration: 200 }}><WifiOff size={16} /> {tx('Connection lost, retrying…', 'Connexion perdue, on réessaie…')}</div>
  {/if}

  {#if v.phase === 'full'}
    <main class="center">
      <h1>{tx('The game has already started', 'La partie a déjà commencé')}</h1>
      {#if v.players?.length}
        <p class="dim">{tx('Were you in it? Tap your character.', "T'étais dedans ? Touche ton perso.")}</p>
        <div class="people back" class:few={v.players.length < 5}>
          {#each v.players as f (f.id)}
            <button class="person who" style="--c:{f.color}" onclick={() => become(f.id)}>{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{/if}<b>{f.name}</b></button>
          {/each}
        </div>
      {:else}
        <p class="dim">{tx("Watch the big screen, you'll play the next one.", "Regarde l'écran, tu joueras la prochaine.")}</p>
      {/if}
    </main>
  {:else if v.phase === 'lobby'}
    {@const l = v.lobby!}
    {#if l.full && !me}
      <main class="center">
        <h1>{tx("It's full", "C'est complet")}</h1>
        <p class="dim">{tx(`${MAX_PLAYERS} players is the limit. If someone drops out, you'll get in automatically.`, `On est déjà ${MAX_PLAYERS}. Si quelqu'un s'en va, tu prends sa place automatiquement.`)}</p>
      </main>
    {:else if me?.ready}
      <main class="center in" class:tools={ADMIN} style="--mine:{me.color}" in:fade={{ duration: 180 }}>
        {@render hero(me.avatar)}
        <h1>{me.name}</h1>
        <p class="ok"><Check size={18} strokeWidth={3} /> {tx("You're in", "T'es dans la partie")}</p>
        {#if !ADMIN}<p class="dim">{l.count > 1 ? tx(`${l.count} of you so far. It starts soon, on the big screen.`, `Vous êtes ${l.count} pour l'instant. Ça commence bientôt sur l'écran.`) : tx('First one here. It starts soon, on the big screen.', "Premier sur la piste. Ça commence bientôt sur l'écran.")}</p>{/if}
        <button class="btn" onclick={() => ready(false)}><Pencil size={16} /> {tx('Change my character', 'Changer de perso')}</button>
        {#if v.admin}<section class="glass board"><Admin a={v.admin} lobby /></section>{/if}
      </main>
    {:else}
      <main class="join" class:tools={ADMIN} style="--mine:{color || 'var(--candy)'}">
        <form onsubmit={(e) => (e.preventDefault(), wide.current ? ready(true) : (document.activeElement as HTMLElement | null)?.blur())}>
          <h1>{tx('Who are you?', "T'es qui ce soir ?")}</h1>
          <label>
            <span class="lab">{tx('Your name', 'Ton prénom')}</span>
            <input class="name" bind:value={name} oninput={soon} maxlength="14" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" aria-invalid={!!clash} />
          </label>
          <div>
            <span class="lab">{tx('Your character', 'Ton perso')}</span>
            <div class="avatars">
              {#each l.avatars as a}
                <button type="button" class="avatar" class:on={avatar === a} class:dup={!!twin(a)} onclick={() => ((avatar = a), join(), buzz(8))} aria-pressed={avatar === a} aria-label={a.replace(/^\w+-/, '')}>
                  {#if pic(a)}<img src={pic(a)} alt="" />{/if}
                  {#if twin(a)}<small>{tx('Taken', 'Déjà pris')}</small>{/if}
                </button>
              {/each}
            </div>
            {#if clash}<p class="warn" role="status">{tx(`There's already a ${clash.name} with this character. Change one or the other.`, `${clash.name} a déjà ce perso. Change de prénom ou de perso.`)}</p>{/if}
          </div>
          <div>
            <span class="lab">{tx('Your colour', 'Ta couleur')}</span>
            <div class="colors">
              {#each l.colors as c}
                {@const o = owner(c)}
                <button type="button" class="color" class:on={color === c} class:taken={!!o} aria-disabled={!!o} style="--sw:{c}" onclick={() => paint(c)} aria-label={o ? tx(`${c}, taken by ${o.name}`, `${c}, prise par ${o.name}`) : c} aria-pressed={color === c}>
                  {#if o}<small>{o.name || tx('Taken', 'Déjà prise')}</small>{:else if color === c}<Check size={20} strokeWidth={3.5} />{/if}
                </button>
              {/each}
            </div>
            <!-- The native picker, stretched over the button: the only way every phone opens it on a tap. -->
            <label class="custom" class:on={!!color && !l.colors.includes(color)}>
              <span class="dot" style={color && !l.colors.includes(color) ? `background:${color}` : ''}>{#if !color || l.colors.includes(color)}<Pipette size={16} />{/if}</span>
              {color && !l.colors.includes(color) ? tx('Your own colour', 'Ta couleur perso') : tx('Pick another colour', 'Choisir une autre couleur')}
              <input type="color" value={color || '#ff2e7e'} onchange={(e) => (paint(e.currentTarget.value), (e.currentTarget.value = color))} aria-label={tx('Pick another colour', 'Choisir une autre couleur')} />
            </label>
            {#if warn}<p class="warn" role="status">{warn}</p>{/if}
          </div>
          <div class="go">
            <button type="button" class="btn main" disabled={!name.trim() || !me || !!clash} onclick={() => ready(true)}>
              {!name.trim() ? tx('Type your name first', "Mets ton prénom d'abord") : clash ? tx('Name and character already taken', 'Prénom et perso déjà pris') : tx("I'm in", 'Je joue')}
            </button>
          </div>
        </form>
      </main>
    {/if}
  {:else if m}
    <div class="shell" class:tools={ADMIN} style="--mine:{m.color}">
      <header>
        <span><b>{tx('Round', 'Tour')} {v.round}</b>/{v.rounds}</span>
        <span>{nth(m.rank)} {tx('of', 'sur')} {v.players?.length}</span>
        {#if prompt && !wide.current}<span class="purse">{@html ico(v.icons.star)} <b>{m.stars}</b> {@html ico(v.icons.gift)} <b>{m.gifts}</b></span>
          <button class="btn look" class:lit={v.wide} disabled={v.wide === undefined} onclick={zoom} aria-pressed={!!v.wide} aria-label={tx('See the whole board', 'Voir tout le plateau')}><Scan size={18} /></button>{/if}
      </header>
      {#if wide.current || !prompt}
        <!-- The pocket view: who you are, what you have. Calm on purpose. -->
        <main class="pocket">
          <section class="me">
            {@render hero(m.avatar)}
            <h1>{m.name}</h1>
          </section>
          {#if m.effects.length}
            <div class="fx">{#each m.effects as e}<span class="pill">{@html ico(e)}</span>{/each}</div>
          {/if}

          <section class="glass stats" class:five={m.bottoms > 0}>
            <span style="--i:var(--candy)">{@html ico(v.icons.star)}<b>{m.stars}</b><small>{tx(m.stars > 1 ? 'stars' : 'star', m.stars > 1 ? 'étoiles' : 'étoile')}</small></span>
            <span style="--i:var(--ecto)">{@html ico(v.icons.gift)}<b>{m.gifts}</b><small>{tx(m.gifts > 1 ? 'gifts' : 'gift', m.gifts > 1 ? 'cadeaux' : 'cadeau')}</small></span>
            <span><Beer /><b>{m.sips}</b><small>{tx(m.sips > 1 ? 'sips' : 'sip', m.sips > 1 ? 'gorgées' : 'gorgée')}</small></span>
            <span><Martini /><b>{m.shots}</b><small>{m.shots > 1 ? 'shots' : 'shot'}</small></span>
            {#if m.bottoms}<span><GlassWater /><b>{m.bottoms}</b><small>{tx('bottoms up', m.bottoms > 1 ? 'culs secs' : 'cul sec')}</small></span>{/if}
          </section>

          {#if v.crew}
            <section class="glass crew">
              <span><small>{tx('Your car', 'Ta voiture')}</small><b>{v.crew.members.map((f) => f.name).join(', ')}</b></span>
              <span><small>{tx('Together', 'Ensemble')}</small><b>{@html ico(v.icons.star)} {v.crew.stars} {@html ico(v.icons.gift)} {v.crew.gifts}</b></span>
              <span><small>{tx('Rank', 'Place')}</small><b>{nth(v.crew.rank)}/{v.crew.teams}</b></span>
            </section>
          {/if}

          <section class="glass bag" aria-label={tx('Your bag', 'Ton sac')}>
            {#each m.items as it}
              <div class="item"><span class="si">{@html ico(it.icon)}</span><span><b>{it.name}</b><small>{@html ico(it.text)}</small></span></div>
            {:else}
              <p class="dim">{tx('Your bag is empty. Items show up here.', "Ton sac est vide. Tes objets s'affichent ici.")}</p>
            {/each}
          </section>

          <button class="btn look" class:lit={v.wide} disabled={v.wide === undefined} onclick={zoom} aria-pressed={!!v.wide}><Scan size={20} /> {v.wide ? tx('Back to the game', 'Revenir au jeu') : tx('See the whole board', 'Voir tout le plateau')}</button>

          {#if !wide.current && v.driver}
            <footer class="glass" class:lit={mine} style="--c:{v.driver.color}">
              {#if mine}<Dices size={22} /> <strong>{tx("It's your turn, look at the screen", "C'est ton tour, regarde l'écran")}</strong>
              {:else}<i style="background:{v.driver.color}"></i> <span>{tx("It's", "C'est à")} <b>{v.driver.name}</b>{tx("'s turn", ' de jouer')}</span>{/if}
            </footer>
          {/if}
        </main>
      {/if}

      {#if wide.current || prompt}
        <section class="desk" class:glass={wide.current} bind:this={desk}>
          {#if prompt}
            {#key prompt.id}
              <div class="turn" in:fly={{ y: wide.current ? 0 : 24, duration: 200 }}>
                {#if prompt.kind === 'game'}
                  <MiniGame q={prompt} done={(val) => answer(prompt, val)} live={(val, label) => send({ t: 'live', q: prompt.id, v: val, label })} />
                {:else}
                  <Ask q={prompt} {v} answer={(val) => answer(prompt, val)} />
                {/if}
              </div>
            {/key}
          {:else if v.driver}
            <div class="idle" style="--mine:{v.driver.color}" in:fade={{ duration: 200 }}>
              {@render hero(v.driver.avatar)}
              <h1>{mine ? tx("It's your turn", "C'est ton tour") : tx(`${v.driver.name} is playing`, `${v.driver.name} joue`)}</h1>
              <p class="dim"><Tv size={18} /> {tx('Watch the big screen, your questions show up here.', "Regarde l'écran, tes questions s'affichent ici.")}</p>
            </div>
          {/if}
        </section>
      {/if}

      {#if wide.current}
        <aside class="glass others" aria-label={tx('Players', 'Joueurs')}>
          {#each v.players ?? [] as f (f.id)}
            <div class="row" class:now={v.driver?.id === f.id} style="--c:{f.color}">{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{/if} <b>{f.name}</b> {#if v.driver?.id === f.id}<Dices size={18} />{/if}</div>
          {/each}
        </aside>
      {/if}
    </div>
    {#if !prompt && v.prompt && v.prompt.id === answered}
      <div class="toast glass" role="status" transition:fade={{ duration: 150 }}><Check size={16} strokeWidth={3} /> {tx('Sent', "C'est envoyé")}</div>
    {/if}
  {/if}

  {#if ADMIN && v.admin}
    {#if !(v.phase === 'lobby' && me?.ready)}
      <button class="glass key" class:show={panel} aria-expanded={panel} onclick={() => (panel = !panel)}><Sliders size={18} /> <span>Admin</span></button>
    {/if}
    {#if panel && !(v.phase === 'lobby' && me?.ready)}
      <button class="veil" aria-label={tx('Close', 'Fermer')} tabindex="-1" onclick={() => (panel = false)} transition:fade={{ duration: 150 }}></button>
      <div class="drawer" role="dialog" aria-label="Admin" transition:fly={wide.current ? { x: 60, duration: 200 } : { y: 60, duration: 200 }}>
        <Admin a={v.admin} lobby={v.phase === 'lobby'} {prompt} answer={(val) => prompt && answer(prompt, val)} close={() => (panel = false)} />
      </div>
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
    filter: blur(5px);
    transform: scale(1.05); /* hides the blur's soft edge */
  }
  .scene::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--ink);
    opacity: 0.62;
  }
  .scene.calm::after {
    opacity: 0.74;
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
    padding: calc(16px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px));
  }
  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    text-align: center;
  }
  /* Centred while it fits, scrolls from the top when it doesn't. */
  .center::before,
  .center::after {
    content: '';
    margin: auto;
  }
  h1 {
    margin: 0;
    font: 800 26px/1.15 var(--label);
    letter-spacing: -0.02em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .dim {
    margin: 0;
    max-width: 34ch;
    font-size: 16px;
    line-height: 1.45;
    color: var(--bone-dim);
  }
  .center .btn {
    margin-top: 8px;
  }
  .ok {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font: 600 17px var(--ui);
    color: var(--slime);
  }
  .toast {
    --dim: 80%;
    position: fixed;
    z-index: 50;
    top: calc(56px + env(safe-area-inset-top, 0px));
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    width: max-content;
    margin: 0 auto;
    padding: 9px 14px;
    border-radius: var(--r-m);
    font: 600 14px var(--ui);
  }

  /* The character, on the light it stands in. */
  .hero {
    position: relative;
    flex: none;
    width: clamp(130px, 28vh, 240px);
    aspect-ratio: 1;
  }
  .hero::before {
    content: '';
    position: absolute;
    left: 2%;
    right: 2%;
    bottom: -5%;
    height: 24%;
    border-radius: 50%;
    background: radial-gradient(closest-side, var(--mine) 30%, transparent);
    opacity: 0.75;
  }
  .hero img {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .back {
    width: 100%;
    max-width: 440px;
    margin-top: 12px;
  }

  /* ── Join ── */
  form {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-height: 100%;
    max-width: 520px;
    margin: 0 auto;
  }
  form h1 {
    padding-top: 8px;
  }
  .tools form h1 {
    padding-right: 104px;
  }
  .lab {
    display: block;
    margin: 0 0 6px;
    font: 600 14px var(--ui);
    color: var(--bone-dim);
  }
  .name {
    display: block;
    width: 100%;
    height: 52px;
    padding: 0 14px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: var(--r-m);
    background: rgba(13, 7, 22, 0.6);
    color: var(--bone);
    font: 600 19px var(--ui);
    -webkit-appearance: none;
    appearance: none;
  }
  .name:focus {
    border-color: var(--mine);
    outline: 1px solid var(--mine);
    outline-offset: 0;
  }
  .avatars {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px 2px;
    padding-top: 12px; /* the picked one is taller */
  }
  .avatar {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    aspect-ratio: 1;
  }
  .avatar::before {
    content: '';
    position: absolute;
    left: 6%;
    right: 6%;
    bottom: -6%;
    height: 26%;
    border-radius: 50%;
    background: radial-gradient(closest-side, var(--mine) 45%, transparent);
    opacity: 0;
    transition: opacity 0.16s;
  }
  .avatar.on::before {
    opacity: 1;
  }
  .avatar img {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0.62;
    transform: scale(0.88);
    transform-origin: 50% 100%;
    transition: transform 0.2s var(--out), opacity 0.16s;
  }
  .avatar.on {
    z-index: 1;
  }
  .avatar.on img {
    opacity: 1;
    transform: scale(1.18);
  }
  .avatar.dup img {
    opacity: 0.4;
  }
  .avatar small {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 2px;
    width: max-content;
    margin: 0 auto;
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--bone);
    color: var(--ink);
    font: 700 11px/1.3 var(--ui);
    white-space: nowrap;
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .color {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    height: 44px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--r-s);
    background: var(--sw);
    color: #14081f;
  }
  .color.on {
    box-shadow: 0 0 0 2px var(--ink), 0 0 0 4px var(--bone);
  }
  /* Taken: the real colour, struck through, with the name of who has it. */
  .color.taken {
    background: linear-gradient(to top right, transparent calc(50% - 2.5px), var(--ink) calc(50% - 2px) calc(50% + 2px), transparent calc(50% + 2.5px)), var(--sw);
    cursor: default;
  }
  .color small {
    max-width: 100%;
    padding: 3px 7px;
    overflow: hidden;
    border-radius: 4px;
    background: var(--ink);
    color: var(--bone);
    font: 600 12px/1.2 var(--ui);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .custom {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 48px;
    margin-top: 8px;
    padding: 0 10px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: var(--r-m);
    background: rgba(13, 7, 22, 0.6);
    font: 600 16px var(--ui);
  }
  .custom.on {
    border-color: var(--bone);
  }
  .dot {
    display: grid;
    place-items: center;
    flex: none;
    width: 30px;
    height: 30px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.14);
  }
  .custom input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
  .custom:focus-within {
    outline: 2px solid var(--bone);
    outline-offset: 2px;
  }
  .warn {
    margin: 8px 0 0;
    font: 600 14px/1.35 var(--ui);
    color: var(--candy);
  }
  .go {
    position: sticky;
    bottom: calc(-16px - env(safe-area-inset-bottom, 0px));
    z-index: 2;
    margin: auto -16px calc(-16px - env(safe-area-inset-bottom, 0px));
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom, 0px));
    background: linear-gradient(transparent, var(--ink) 32%);
  }
  .go .btn {
    width: 100%;
    min-height: 56px;
    font-size: 18px;
  }
  .go .btn:disabled {
    background: #35293f;
  }

  /* ── In game ── */
  .shell {
    display: flex;
    flex-direction: column;
  }
  header {
    flex: none;
    display: flex;
    align-items: center;
    gap: 14px;
    height: calc(52px + env(safe-area-inset-top, 0px));
    padding: env(safe-area-inset-top, 0px) calc(16px + env(safe-area-inset-right, 0px)) 0 calc(16px + env(safe-area-inset-left, 0px));
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    font: 500 15px var(--ui);
    font-variant-numeric: tabular-nums;
    color: var(--bone-dim);
  }
  header b {
    font-weight: 700;
    color: var(--bone);
  }
  header span + span {
    padding-left: 14px;
    border-left: 1px solid rgba(255, 255, 255, 0.16);
  }
  header .purse {
    margin-left: auto;
    padding: 0;
    border: 0;
    color: var(--candy);
  }
  .tools header {
    padding-right: calc(64px + env(safe-area-inset-right, 0px));
  }
  .look {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 52px;
  }
  header .look {
    width: 44px;
    min-height: 40px;
    padding: 0;
  }
  .pocket,
  .desk {
    flex: 1;
    min-height: 0;
    height: auto;
  }
  .desk {
    position: relative;
  }
  .turn {
    height: 100%;
  }
  .pocket {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 12px;
  }
  .me {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    text-align: center;
  }
  .me h1 {
    font-size: clamp(24px, 8vw, 32px);
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding: 12px 0 11px;
  }
  .stats.five {
    grid-template-columns: repeat(5, 1fr);
  }
  .stats span {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: center;
    align-items: center;
    gap: 3px 6px;
    min-width: 0;
  }
  .stats span + span {
    border-left: 1px solid rgba(255, 255, 255, 0.12);
  }
  .stats b {
    font: 700 21px/1.1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .stats small {
    grid-column: 1 / 3;
    text-align: center;
    font-size: 13px;
    color: var(--bone-dim);
  }
  .stats :global(svg) {
    width: 17px;
    height: 17px;
    color: var(--i, var(--bone-dim));
  }
  .five :global(svg) {
    display: none;
  }
  .five span {
    grid-template-columns: auto;
    justify-items: center;
  }
  .five small {
    grid-column: 1;
  }
  .bag {
    padding: 2px 14px;
  }
  .bag .dim {
    padding: 13px 0;
    font-size: 15px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
  }
  .item + .item {
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }
  .si {
    flex: none;
    font-size: 24px;
    line-height: 1;
    color: var(--candy);
  }
  .item b {
    display: block;
    font: 600 16px/1.25 var(--ui);
  }
  .item small {
    font-size: 14px;
    line-height: 1.35;
    color: var(--bone-dim);
  }
  .crew {
    display: flex;
    gap: 16px;
    padding: 10px 14px;
  }
  .crew span {
    min-width: 0;
  }
  .crew span:first-child {
    flex: 1;
  }
  .crew small {
    display: block;
    font-size: 13px;
    color: var(--bone-dim);
  }
  .crew b {
    display: block;
    font: 600 15px/1.35 var(--ui);
  }
  .fx {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }
  .fx .pill {
    padding: 5px 10px;
    font-size: 14px;
  }
  footer {
    position: sticky;
    bottom: 0;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 52px;
    padding: 8px 14px;
    font-size: 16px;
  }
  footer i {
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }
  footer strong {
    font: 700 16px var(--ui);
  }

  /* ── Admin ── */
  .key {
    --dim: 78%;
    position: fixed;
    z-index: 45; /* above a running minigame */
    top: calc(4px + env(safe-area-inset-top, 0px));
    right: calc(8px + env(safe-area-inset-right, 0px));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: var(--r-m);
    font: 600 15px var(--ui);
  }
  .key span {
    display: none;
  }
  .join ~ .key {
    top: calc(14px + env(safe-area-inset-top, 0px));
    right: 16px;
    width: auto;
    padding: 0 13px;
  }
  .join ~ .key span {
    display: inline;
  }
  .veil {
    position: fixed;
    inset: 0;
    z-index: 46;
    border: 0;
    background: rgba(8, 4, 14, 0.6);
  }
  .drawer {
    position: fixed;
    z-index: 47;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 86vh;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0 16px calc(16px + env(safe-area-inset-bottom, 0px));
    border-top: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: var(--r-l) var(--r-l) 0 0;
    background: #1b1026;
  }
  .tools.in .hero {
    width: min(150px, 18vh);
  }
  .board {
    width: 100%;
    max-width: 440px;
    margin-top: 12px;
    padding: 0 14px 14px;
    text-align: left;
  }

  @media (max-height: 700px) {
    .hero {
      width: 118px;
    }
    form {
      gap: 14px;
    }
    .me {
      gap: 9px;
    }
  }

  /* ── Laptop ── */
  @media (min-width: 820px) and (min-height: 500px) {
    .join form {
      min-height: 0;
      margin-top: 5vh;
    }
    .go {
      position: static;
      margin: 0;
      padding: 0;
      background: none;
    }
    .shell {
      display: grid;
      grid-template: 52px minmax(0, 1fr) / minmax(260px, 320px) minmax(0, 1fr) minmax(190px, 240px);
      gap: 0 20px;
      padding: 0 20px 20px;
    }
    header {
      grid-column: 1 / 4;
      padding-left: 0;
      margin-bottom: 0;
    }
    .pocket,
    .desk,
    .others {
      margin-top: 20px;
    }
    .pocket {
      padding: 0;
    }
    .me {
      flex: 0 0 auto;
      padding-bottom: 8px;
    }
    /* Holds the minigames too: they fill the nearest containing block, and this is one. */
    .desk {
      contain: layout;
      overflow: hidden;
    }
    .idle {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      height: 100%;
    }
    .idle h1 {
      font-size: 30px;
    }
    .idle p {
      display: flex;
      align-items: center;
      gap: 8px;
      max-width: none;
    }
    .others {
      align-self: start;
      max-height: calc(100% - 20px);
      padding: 6px;
      overflow-y: auto;
      scrollbar-width: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 9px;
      height: 46px;
      padding: 0 10px 0 6px;
      border-radius: var(--r-s);
      font: 600 15px var(--ui);
    }
    .row.now {
      background: rgba(255, 255, 255, 0.14);
    }
    .row img {
      width: 38px;
      height: 38px;
      object-fit: contain;
    }
    .row b {
      margin-right: auto;
      padding-left: 8px;
      overflow: hidden;
      border-left: 3px solid var(--c);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .key,
    .join ~ .key {
      top: 4px;
      right: 20px;
      width: auto;
      padding: 0 13px;
    }
    .key span {
      display: inline;
    }
    .drawer {
      top: 0;
      left: auto;
      width: 400px;
      max-height: none;
      border-top: 0;
      border-left: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 0;
    }
  }
</style>
