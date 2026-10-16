<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core'
  import { HTML } from '@threlte/extras'
  import { AnimationMixer, Group, LoopOnce, type AnimationAction, type Object3D } from 'three'
  import type { Player } from '../lib/rules'
  import { pawnSpot } from '../lib/layout'
  import { game, scene, current } from '../lib/state.svelte'
  import { cloneModel } from './models'
  import { settings } from '../lib/settings.svelte'

  let { player }: { player: Player } = $props()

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

  // Where this pawn should stand, sharing tiles politely.
  const spot = $derived.by(() => {
    const same = game.players.filter((p) => p.pos === player.pos)
    return pawnSpot(player.pos, same.indexOf(player), same.length)
  })

  const { camera } = useThrelte()
  let from = [...pawnSpot(player.pos, 0, 1)]
  let hop = 1
  let lastTarget = ''
  let jumpHeight = 0.55
  group.position.set(from[0], from[1], from[2])

  const isTurn = $derived(game.started && current()?.id === player.id)
  const highlighted = $derived(scene.focus === player.id)

  useTask((dt) => {
    mixer?.update(dt)
    const key = spot.join(',')
    if (key !== lastTarget) {
      const dist = Math.hypot(spot[0] - group.position.x, spot[2] - group.position.z)
      from = [group.position.x, group.position.y, group.position.z]
      hop = 0
      jumpHeight = Math.min(2.5, 0.4 + dist * 0.25)
      lastTarget = key
      if (dist > 0.05) play('jump')
    }
    if (hop < 1) {
      hop = Math.min(1, hop + dt * (jumpHeight > 1 ? 1.4 : 3.6))
      const e = hop * hop * (3 - 2 * hop)
      group.position.x = from[0] + (spot[0] - from[0]) * e
      group.position.z = from[2] + (spot[2] - from[2]) * e
      group.position.y = from[1] + (spot[1] - from[1]) * e + Math.sin(Math.PI * hop) * jumpHeight
      const dx = spot[0] - from[0]
      const dz = spot[2] - from[2]
      if (Math.hypot(dx, dz) > 0.05) group.rotation.y = Math.atan2(dx, dz)
      if (hop === 1) play('idle')
    } else {
      // Idle: turn to face the camera, the one on turn bobs a little.
      const c = camera.current.position
      const want = Math.atan2(c.x - group.position.x, c.z - group.position.z)
      let d = want - group.rotation.y
      d = Math.atan2(Math.sin(d), Math.cos(d))
      group.rotation.y += d * Math.min(1, dt * 3)
      if (isTurn && playing === 'idle' && Math.random() < 0.002) play('emote-yes', true), setTimeout(() => play('idle'), 1200)
    }
  })
</script>

<T is={group}>
  {#if model}
    <T is={model} scale={2.8} />
  {/if}
  <T.Mesh rotation.x={-Math.PI / 2} position.y={0.16}>
    <T.RingGeometry args={[0.36, isTurn || highlighted ? 0.5 : 0.44, 32]} />
    <T.MeshBasicMaterial color={player.color} toneMapped={false} transparent opacity={isTurn || highlighted ? 1 : 0.75} />
  </T.Mesh>
  <!-- Always mounted: adding/removing lights makes three recompile every shader (a big stall each turn). -->
  {#if settings.gfx !== 'low'}
    <T.PointLight color={player.color} intensity={isTurn || highlighted ? 6 : 0} distance={3} position.y={1.4} />
  {/if}
  <HTML position.y={2.6} center pointerEvents="none" zIndexRange={[10, 0]}>
    <div class="tag" class:on={isTurn} class:hl={highlighted} style="--c:{player.color}">
      <span class="name">{player.name}</span>
      {#if player.effects.length}
        <span class="fx">{player.effects.map((e) => e.label?.split(' ')[0] ?? '').join('')}</span>
      {/if}
    </div>
  </HTML>
</T>

<style>
  .tag {
    display: flex;
    align-items: center;
    gap: 0.3em;
    padding: 0.15em 0.6em;
    border-radius: 999px;
    background: color-mix(in oklab, var(--c) 30%, #0b0618 80%);
    border: 2px solid var(--c);
    color: #f5efe0;
    font: 700 clamp(13px, 0.9vw, 20px) / 1 'Bricolage Grotesque', sans-serif;
    white-space: nowrap;
    opacity: 0.85;
    transition: transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.4), opacity 0.2s;
  }
  .tag.on,
  .tag.hl {
    opacity: 1;
    transform: scale(1.35);
    box-shadow: 0 0 24px var(--c);
  }
</style>
