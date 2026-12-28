<script lang="ts">
  import { ico } from '../lib/icons'
  // One monster in the setup lineup: spotlit in its colour, rises from the grave when summoned,
  // emotes when its phone changes it. The tombstone nameplate under it is plain HTML.
  import { T, useTask } from '@threlte/core'
  import { HTML } from '@threlte/extras'
  import { AnimationMixer, Group, LoopOnce, MeshBasicMaterial, type AnimationAction, type Object3D } from 'three'
  import { cloneModel } from './models'
  import { lobby } from '../lib/state.svelte'
  import { phones } from '../lib/phones.svelte'
  import { tx } from '../lib/settings.svelte'
  import { DISCO } from '../lib/theme'

  type Entry = (typeof lobby.players)[number]
  let { entry, position }: { entry: Entry; position: [number, number, number] } = $props()

  const group = new Group()
  let model = $state<Object3D>()
  let mixer: AnimationMixer | null = null
  let actions: Record<string, AnimationAction> = {}
  let loadedAvatar = ''
  let firstLoad = true

  async function load(avatar: string) {
    const { object, animations } = await cloneModel(avatar)
    if (avatar !== entry.avatar) return
    model = object
    mixer = new AnimationMixer(object)
    actions = Object.fromEntries(animations.map((c) => [c.name, mixer!.clipAction(c)]))
    actions.idle?.play()
    if (!firstLoad) {
      const e = actions['emote-yes']
      if (e) {
        e.setLoop(LoopOnce, 1).reset().fadeIn(0.1).play()
        e.clampWhenFinished = false
        mixer.addEventListener('finished', () => actions.idle?.reset().fadeIn(0.2).play())
      }
    }
    firstLoad = false
  }
  $effect(() => {
    if (entry.avatar !== loadedAvatar) (loadedAvatar = entry.avatar), load(entry.avatar)
  })

  // Rising from the grave + a puff of fog.
  const puffMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })
  let puff = $state(0)
  let t = 0
  useTask((dt) => {
    t += dt
    mixer?.update(dt)
    const age = (performance.now() - entry.born) / 1000
    const rise = entry.born ? Math.min(1, age / 0.9) : 1
    const e = 1 - Math.pow(1 - rise, 3)
    group.position.set(position[0], position[1] - 2.2 * (1 - e), position[2])
    group.rotation.y = Math.atan2(-position[0], 12 - position[2]) * 0.8 + Math.sin(t * 0.6 + position[0]) * 0.08
    puff = entry.born && age < 1.4 ? age / 1.4 : 0
    puffMat.opacity = puff ? 0.55 * (1 - puff) : 0
  })

  const remove = () => (lobby.players = lobby.players.filter((p) => p !== entry))
</script>

<T is={group}>
  {#if model}<T is={model} scale={2.2} />{/if}
  <T.Mesh rotation.x={-Math.PI / 2} position.y={0.12}>
    <T.RingGeometry args={[0.45, 0.62, 40]} />
    <T.MeshBasicMaterial color={entry.color} toneMapped={false} />
  </T.Mesh>
  {#if !DISCO}<T.PointLight color={entry.color} intensity={9} distance={4} position={[0, 2.2, 0.9]} />{/if}
</T>

{#if puff}
  {#each [0, 1, 2, 3, 4, 5] as k}
    {@const a = (k / 6) * Math.PI * 2}
    <T.Mesh
      material={puffMat}
      position={[position[0] + Math.cos(a) * (0.3 + puff * 0.9), 0.3 + puff * 0.6, position[2] + Math.sin(a) * (0.3 + puff * 0.9)]}
      scale={0.25 + puff * 0.6}
    >
      <T.SphereGeometry args={[1, 10, 8]} />
    </T.Mesh>
  {/each}
{/if}

<HTML position={[position[0], 0, position[2] + 0.4]} center zIndexRange={[50, 10]}>
  <div class="plate pill" data-ui style="--c:{entry.color}" class:ready={entry.ready} class:away={phones.online[entry.id] === false}>
    <span class="name">{entry.name || '…'}</span>
    <span class="state">{@html ico(phones.online[entry.id] === false ? `📵 ${tx('away', 'absent')}` : entry.ready ? `✓ ${tx('ready', 'prêt')}` : tx('getting ready…', 'se prépare…'))}</span>
    <button class="x" onclick={remove} aria-label={tx('Remove', 'Retirer')}>{@html ico('✕')}</button>
  </div>
</HTML>

<style>
  .plate {
    position: relative;
    translate: 0 45%;
    max-width: calc(var(--u) * 9.5);
    padding: 0.45em 1.2em;
    text-align: center;
  }
  .name,
  .state {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font: 700 var(--fs-m) / 1.25 var(--label);
  }
  .state {
    font: 600 var(--fs-s) / 1.25 var(--ui);
    color: var(--bone-dim);
  }
  .ready .state {
    color: var(--slime);
  }
  .away {
    opacity: 0.5;
  }
  .x {
    position: absolute;
    top: -10px;
    right: -6px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid rgba(242, 234, 214, 0.3);
    background: var(--ink);
    color: var(--bone);
    font-size: 11px;
    cursor: pointer;
  }
</style>
