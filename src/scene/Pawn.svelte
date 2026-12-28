<script lang="ts">
  import { ico } from '../lib/icons'
  import { T, useTask } from '@threlte/core'
  import { HTML } from '@threlte/extras'
  import { AnimationMixer, Group, LoopOnce, type AnimationAction, type Object3D } from 'three'
  import type { Player } from '../lib/rules'
  import { game, scene, current } from '../lib/state.svelte'
  import { cloneModel } from './models'
  import { settings } from '../lib/settings.svelte'
  import { DISCO } from '../lib/theme'

  // A monster riding in the sleigh, or walking the road alone (`walking`: hops along).
  // `seat` is in the vehicle's own space; changing seats is a little hop.
  let { player, seat, walking = false }: { player: Player; seat: [number, number, number]; walking?: boolean } = $props()

  const group = new Group()
  let model = $state<Object3D>()
  let mixer: AnimationMixer | null = null
  const actions: Record<string, AnimationAction> = {}
  let playing = ''

  cloneModel(player.avatar).then(({ object, animations }) => {
    model = object
    mixer = new AnimationMixer(object)
    for (const clip of animations) actions[clip.name] = mixer.clipAction(clip)
    play('idle')
  })

  function play(name: string, once = false) {
    const a = actions[name]
    if (!a || playing === name) return
    a.reset().setLoop(once ? LoopOnce : 2201, Infinity).fadeIn(0.15).play()
    a.clampWhenFinished = once
    if (playing) actions[playing]?.fadeOut(0.15)
    playing = name
  }

  let from = [...seat]
  let hop = 1
  let lastTarget = seat.join(',')
  group.position.set(seat[0], seat[1], seat[2])

  const isTurn = $derived(game.started && current()?.id === player.id)
  const highlighted = $derived(scene.focus === player.id)
  let t = Math.random() * 10

  useTask((dt) => {
    mixer?.update(dt)
    t += dt
    const key = seat.join(',')
    if (key !== lastTarget) {
      from = [group.position.x, group.position.y, group.position.z]
      hop = 0
      lastTarget = key
      play('jump')
    }
    if (hop < 1) {
      hop = Math.min(1, hop + dt * 2.2)
      const e = hop * hop * (3 - 2 * hop)
      group.position.x = from[0] + (seat[0] - from[0]) * e
      group.position.z = from[2] + (seat[2] - from[2]) * e
      group.position.y = from[1] + (seat[1] - from[1]) * e + Math.sin(Math.PI * hop) * 0.9
      if (hop === 1) play('idle')
    } else if (walking) {
      play(actions.walk ? 'walk' : 'jump')
      group.rotation.y = 0
    } else {
      if (playing === 'walk' || playing === 'jump') play('idle')
      // Riding: a little sway, the driver waves now and then.
      group.position.y = seat[1] + Math.abs(Math.sin(t * 6)) * 0.03
      group.rotation.y = Math.sin(t * 0.7 + seat[2]) * 0.25
      if (isTurn && playing === 'idle' && Math.random() < 0.003) play('emote-yes', true), setTimeout(() => play('idle'), 1200)
    }
  })
</script>

<T is={group}>
  {#if model}
    <T is={model} scale={1.5} />
  {/if}
  <!-- Always mounted: adding/removing lights makes three recompile every shader (a big stall each turn). -->
  {#if settings.gfx !== 'low' && !DISCO}
    <T.PointLight color={player.color} intensity={isTurn || highlighted ? 5 : 0} distance={2.5} position={[0, 1.4, 0.6]} />
  {/if}
  <HTML position.y={1.75} center pointerEvents="none" zIndexRange={[10, 0]}>
    <div class="tag" class:on={isTurn} class:hl={highlighted} style="--c:{player.color}">
      <span class="name">{player.name}</span>
      {#if player.effects.length}
        <span class="fx">{@html ico(player.effects.map((e) => e.label?.split(' ')[0] ?? '').join(''))}</span>
      {/if}
    </div>
  </HTML>
</T>

<style>
  .tag {
    transform: scale(0.8);
    display: flex;
    align-items: center;
    gap: 0.3em;
    padding: 0.15em 0.6em;
    border-radius: 999px;
    background: color-mix(in oklab, var(--c) 30%, var(--ink) 80%);
    border: 2px solid var(--c);
    color: #f5efe0;
    font: 700 clamp(13px, 0.9vw, 20px) / 1 'Bricolage Grotesque', sans-serif;
    white-space: nowrap;
    opacity: 0.85;
    transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s;
  }
  .tag.on,
  .tag.hl {
    opacity: 1;
    transform: scale(1.35);
    box-shadow: 0 0 24px var(--c);
  }
</style>
