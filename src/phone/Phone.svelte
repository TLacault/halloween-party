<script lang="ts">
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
  const prompt = $derived(v?.prompt && v.prompt.id !== answered ? v.prompt : null)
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
</script>

{#if !link.connected}
  <div class="offline" transition:fly={{ y: -30, duration: 200 }}>{tx('Reconnecting…', 'Reconnexion…')}</div>
{/if}

{#if !v}
  <main class="center"><div class="spinner"></div><p class="dim">{tx('Finding the game…', 'On cherche la partie…')}</p></main>
{:else if v.phase === 'full'}
  <main class="center">
    <p class="huge">{v.icons.ride}</p>
    <h1>{tx('A game is under way', 'Une partie est en cours')}</h1>
    <p class="dim">{tx('Watch the big screen, you can join the next one.', 'Regarde le grand écran, tu pourras rejoindre la prochaine.')}</p>
  </main>
{:else if v.phase === 'lobby'}
  {@const l = v.lobby!}
  {#if me?.ready}
    <main class="center" in:scale={{ start: 0.9, duration: 300, easing: backOut }}>
      <div class="portrait big" style="--c:{me.color}">{#if pic(me.avatar)}<img src={pic(me.avatar)} alt="" />{/if}</div>
      <h1 class="name" style="--c:{me.color}">{me.name}</h1>
      <p class="ok">✓ {tx("You're in", 'Tu es dans la partie')}</p>
      <p class="dim">{tx(`${l.count} ready. Watch the big screen, the game starts soon.`, `${l.count} prêt${l.count > 1 ? 's' : ''}. Regarde le grand écran, ça va commencer.`)}</p>
      <button class="ghost" onclick={() => ready(false)}>{tx('Change', 'Modifier')}</button>
    </main>
  {:else}
    <main class="join">
      <h1 class="title">{tx('Join the game', 'Rejoins la partie')}</h1>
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
          style="--c:{me?.color ?? 'var(--candy)'}"
        />
      </label>
      <section>
        <h2>{tx('Character', 'Personnage')}</h2>
        <div class="avatars">
          {#each l.avatars as a}
            <button class="avatar" class:on={me?.avatar === a} style="--c:{me?.color ?? '#fff'}" onclick={() => (join({ avatar: a }), buzz(8))}>
              {#if pic(a)}<img src={pic(a)} alt="" />{:else}<span class="dim">…</span>{/if}
            </button>
          {/each}
        </div>
      </section>
      <section>
        <h2>{tx('Colour', 'Couleur')}</h2>
        <div class="colors">
          {#each l.colors as c}
            <button class="color" class:on={me?.color === c} disabled={l.taken.includes(c)} style="--c:{c}" onclick={() => (join({ color: c }), buzz(8))} aria-label={c}></button>
          {/each}
        </div>
      </section>
      <button class="cta" disabled={!name.trim() || !me} onclick={() => ready(true)}>{tx("I'm ready", 'Je suis prêt')}</button>
    </main>
  {/if}
{:else if v.me}
  {@const m = v.me}
  <!-- The pocket view: who you are, what you have. Calm on purpose. -->
  <main class="pocket" style="--c:{m.color}">
    <header class="me">
      <div class="portrait">{#if pic(m.avatar)}<img src={pic(m.avatar)} alt="" />{/if}</div>
      <div>
        <h1 class="name">{m.name}</h1>
        <p class="dim">{tx('Rank', 'Rang')} {m.rank}/{v.players?.length} · {tx('round', 'tour')} {v.round}/{v.rounds}</p>
      </div>
    </header>
    <div class="stats">
      <div class="stat"><b>{m.stars}</b><span>{v.icons.star}</span></div>
      <div class="stat"><b>{m.gifts}</b><span>{v.icons.gift}</span></div>
    </div>
    {#if v.crew}
      <section class="crew">
        <h2>{tx('Your crew', 'Ton équipage')} · {v.crew.rank}/{v.crew.teams}</h2>
        <div class="mates">
          {#each v.crew.members as f}
            <span class="mate" style="--c:{f.color}">{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{/if}{f.name}</span>
          {/each}
        </div>
        <p class="crewscore">{v.crew.stars} {v.icons.star} · {v.crew.gifts} {v.icons.gift}</p>
      </section>
    {/if}
    {#if m.items.length}
      <section>
        <h2>{tx('Your bag', 'Ton sac')}</h2>
        {#each m.items as it}
          <div class="item"><span>{it.icon}</span><div><b>{it.name}</b><small>{it.text}</small></div></div>
        {/each}
        <p class="dim small">{tx('Use them at the start of your turn.', 'À utiliser au début de ton tour.')}</p>
      </section>
    {/if}
    {#if m.effects.length}
      <div class="fx">{#each m.effects as e}<span>{e}</span>{/each}</div>
    {/if}
    <p class="drinks">🍺 {m.sips} · 🥃 {m.shots}{#if m.bottoms} · 🍻 {m.bottoms}{/if}</p>
    <footer class="turn">
      {#if v.driver?.id === m.id}
        <strong>{tx("It's your turn!", "C'est ton tour !")}</strong>
      {:else if v.driver}
        <span>{v.icons.ride} {tx('At the reins', 'Aux rênes')} : <b style="color:{v.driver.color}">{v.driver.name}</b></span>
      {/if}
      <span class="dim">📺 {tx('Watch the screen', "Regarde l'écran")}</span>
    </footer>
  </main>

  {#if prompt}
    {#key prompt.id}
      {#if prompt.kind === 'game'}
        <MiniGame q={prompt} done={(val) => answer(prompt, val)} live={(val, label) => send({ t: 'live', q: prompt.id, v: val, label })} />
      {:else}
        <div class="sheet" class:urgent={prompt.kind === 'ok' && prompt.urgent} transition:fly={{ y: 80, duration: 260 }}>
          <div class="ask">
            {#if prompt.icon}<div class="aicon">{prompt.icon}</div>{/if}
            <h1>{prompt.title}</h1>
            {#if prompt.body && prompt.kind !== 'ok'}<p class="body">{@html md(prompt.body)}</p>{/if}
            {#if prompt.kind === 'ok'}<p class="body">{@html prompt.body ? md(prompt.body) : `📺 ${tx('It\'s on the big screen', 'Tout est sur le grand écran')}`}</p>{/if}
          </div>
          <div class="answers">
            {#if prompt.kind === 'ok'}
              <button class="cta" onclick={() => answer(prompt, 1)}>{prompt.label}</button>
            {:else if prompt.kind === 'choice'}
              {@const heads = groups(prompt.options)}
              <div class="options" class:grid={prompt.grid}>
                {#each prompt.options as o, i}
                  {#if heads[i]}<h2 class="group">{heads[i]}</h2>{/if}
                  <button class="option" disabled={o.off} onclick={() => answer(prompt, i)}>
                    {#if o.icon}<span class="oi">{o.icon}</span>{/if}
                    <span class="ol"><b>{o.label}</b>{#if o.sub}<small>{o.sub}</small>{/if}</span>
                  </button>
                {/each}
              </div>
            {:else if prompt.kind === 'player'}
              <div class="options grid">
                {#each prompt.ids as id}
                  {@const f = face(id)}
                  {#if f}
                    <button class="option person" style="--c:{f.color}" onclick={() => answer(prompt, id)}>
                      <span class="pp">{#if pic(f.avatar)}<img src={pic(f.avatar)} alt="" />{/if}</span>
                      <b>{f.name}</b>
                    </button>
                  {/if}
                {/each}
              </div>
            {:else if prompt.kind === 'number'}
              <form class="number" onsubmit={(e) => (e.preventDefault(), num !== '' && answer(prompt, Number(num)))}>
                <!-- svelte-ignore a11y_autofocus -->
                <input bind:value={num} type="number" inputmode="numeric" min={prompt.min} max={prompt.max} enterkeyhint="send" autofocus placeholder="?" />
                <button class="cta" disabled={num === ''}>{tx('Send', 'Envoyer')}</button>
              </form>
            {/if}
          </div>
        </div>
      {/if}
    {/key}
  {:else if v.prompt && v.prompt.id === answered}
    <div class="sent" transition:fade={{ duration: 150 }}>✓ {tx('Sent', 'Envoyé')}</div>
  {/if}
{/if}

<style>
  main {
    height: 100dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: calc(20px + env(safe-area-inset-top, 0px)) 20px calc(20px + env(safe-area-inset-bottom, 0px));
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
    font: 800 24px / 1.15 var(--label);
  }
  h2 {
    margin: 0 0 10px;
    font: 700 12px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.18em;
    color: var(--bone-dim);
  }
  .dim {
    color: var(--bone-dim);
    margin: 0;
  }
  .small {
    font-size: 13px;
  }
  .huge {
    font-size: 72px;
    margin: 0;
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
    padding: 8px 16px;
    border-radius: 999px;
    background: var(--blood);
    font: 700 13px var(--label);
  }

  /* Joining */
  .join {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .title {
    font: 400 40px / 1 var(--display);
    color: var(--candy);
  }
  .field {
    display: grid;
    gap: 8px;
  }
  .field span {
    font: 700 12px var(--label);
    text-transform: uppercase;
    letter-spacing: 0.18em;
    color: var(--bone-dim);
  }
  .field input {
    width: 100%;
    padding: 14px 16px;
    border-radius: 16px;
    border: 2px solid color-mix(in oklab, var(--c) 60%, transparent);
    background: rgba(242, 234, 214, 0.06);
    color: var(--bone);
    font: 700 22px var(--label);
    outline: none;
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
    border: 2px solid transparent;
    background: rgba(242, 234, 214, 0.05);
    overflow: hidden;
    transition: transform 0.12s, border-color 0.12s, background 0.12s;
  }
  .avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .avatar.on {
    border-color: var(--c);
    background: color-mix(in oklab, var(--c) 25%, transparent);
    transform: scale(1.06);
  }
  .avatar:active {
    transform: scale(0.95);
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 10px;
  }
  .color {
    aspect-ratio: 1;
    border-radius: 50%;
    border: 3px solid transparent;
    background: var(--c);
    transition: transform 0.12s;
  }
  .color.on {
    border-color: var(--bone);
    transform: scale(1.12);
    box-shadow: 0 0 18px var(--c);
  }
  .color:disabled {
    opacity: 0.18;
    cursor: default;
  }
  .cta {
    width: 100%;
    padding: 20px;
    border: 0;
    border-radius: 20px;
    background: var(--blood);
    color: #fff;
    font: 800 20px var(--label);
    box-shadow: 0 12px 40px rgba(224, 30, 60, 0.4);
    transition: transform 0.1s, opacity 0.2s;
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
  .ghost {
    margin-top: 12px;
    padding: 12px 22px;
    border-radius: 14px;
    border: 1px solid rgba(242, 234, 214, 0.25);
    background: none;
    font: 600 15px var(--ui);
  }
  .ok {
    margin: 0;
    color: var(--slime);
    font: 700 16px var(--label);
  }
  .portrait {
    width: 64px;
    height: 64px;
    flex: none;
    border-radius: 18px;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 30%, var(--ink-2));
    box-shadow: 0 0 0 2px var(--c);
  }
  .portrait.big {
    width: 150px;
    height: 150px;
    border-radius: 36px;
    box-shadow: 0 0 0 3px var(--c), 0 0 50px color-mix(in oklab, var(--c) 50%, transparent);
  }
  .portrait img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .name {
    color: var(--c);
  }

  /* Pocket view */
  .pocket {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .me {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .stat {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
    padding: 18px 10px;
    border-radius: 20px;
    background: rgba(242, 234, 214, 0.05);
  }
  .stat b {
    font: 800 44px / 1 var(--label);
    font-variant-numeric: tabular-nums;
  }
  .stat span {
    font-size: 28px;
  }
  .crew {
    padding: 14px;
    border-radius: 18px;
    border: 1px solid rgba(242, 234, 214, 0.12);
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
    background: color-mix(in oklab, var(--c) 22%, transparent);
    font: 700 14px var(--label);
  }
  .mate img {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    object-fit: cover;
  }
  .crewscore {
    margin: 10px 0 0;
    font: 700 16px var(--label);
  }
  .item {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 10px 0;
    border-top: 1px solid rgba(242, 234, 214, 0.08);
  }
  .item > span {
    font-size: 28px;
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
  .fx {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .fx span {
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(163, 92, 255, 0.2);
    font-size: 14px;
  }
  .drinks {
    margin: 0;
    color: var(--bone-dim);
    font: 600 15px var(--label);
  }
  .turn {
    margin-top: auto;
    display: grid;
    gap: 6px;
    text-align: center;
    padding-top: 12px;
  }
  .turn strong {
    font: 800 22px var(--label);
    color: var(--candy);
  }

  /* A question: the whole screen, big targets */
  .sheet {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: calc(24px + env(safe-area-inset-top, 0px)) 18px calc(18px + env(safe-area-inset-bottom, 0px));
    background: linear-gradient(180deg, var(--ink-2), var(--ink));
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .sheet.urgent {
    background: radial-gradient(circle at 50% 30%, #7a0f22, var(--ink));
    animation: throb 0.6s ease-in-out infinite alternate;
  }
  @keyframes throb {
    to {
      background-position: 0 6px;
      box-shadow: inset 0 0 80px rgba(255, 31, 75, 0.5);
    }
  }
  .ask {
    text-align: center;
  }
  .aicon {
    font-size: 54px;
    line-height: 1.1;
  }
  .body {
    margin: 10px auto 0;
    max-width: 32ch;
    color: var(--bone-dim);
    font-size: 16px;
    line-height: 1.4;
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
    background: rgba(242, 234, 214, 0.06);
    text-align: left;
    transition: transform 0.1s, background 0.1s;
  }
  .option:active {
    transform: scale(0.97);
    background: rgba(242, 234, 214, 0.14);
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
    border-color: color-mix(in oklab, var(--c) 50%, transparent);
    background: color-mix(in oklab, var(--c) 14%, transparent);
  }
  .person b {
    font: 700 16px var(--label);
  }
  .pp {
    width: 64px;
    height: 64px;
    border-radius: 18px;
    overflow: hidden;
    background: color-mix(in oklab, var(--c) 30%, var(--ink-2));
  }
  .pp img {
    width: 100%;
    height: 100%;
    object-fit: cover;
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
    background: rgba(242, 234, 214, 0.06);
    color: var(--bone);
    font: 800 56px var(--label);
    text-align: center;
    outline: none;
  }
  .sent {
    position: fixed;
    z-index: 10;
    left: 50%;
    bottom: calc(24px + env(safe-area-inset-bottom, 0px));
    translate: -50% 0;
    padding: 10px 20px;
    border-radius: 999px;
    background: color-mix(in oklab, var(--slime) 25%, var(--ink));
    font: 700 15px var(--label);
  }
</style>
