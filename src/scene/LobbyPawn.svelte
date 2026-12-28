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
  <div class="plate" data-ui style="--c:{entry.color}" class:ready={entry.ready} class:away={phones.online[entry.id] === false}>
    <span class="name">{entry.name || '…'}</span>
    <span class="state">{@html ico(phones.online[entry.id] === false ? `📵 ${tx('away', 'absent')}` : entry.ready ? `✓ ${tx('ready', 'prêt')}` : tx('getting ready…', 'se prépare…'))}</span>
    <button class="x" onclick={remove} aria-label={tx('Remove', 'Retirer')}>{@html ico('✕')}</button>
  </div>
</HTML>

<style>
  .plate {
    position: relative;
    translate: 0 45%;
    width: clamp(124px, 7.6vw, 180px);
    padding: 14px 10px 10px;
    border-radius: 60px 60px 10px 10px;
    background: linear-gradient(180deg, #5d566b, #39334a 70%, #2a2537);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.12), inset 0 -10px 20px rgba(0, 0, 0, 0.35), 0 10px 30px rgba(0, 0, 0, 0.5),
      0 0 26px color-mix(in oklab, var(--c) 35%, transparent);
    border: 2px solid color-mix(in oklab, var(--c) 55%, #8a8396);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .name {
    color: var(--bone);
    font: 700 clamp(15px, 1vw, 19px) var(--label);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .state {
    font: 600 clamp(11px, 0.7vw, 13px) var(--ui);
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
    top: -8px;
    right: -8px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid rgba(242, 234, 214, 0.3);
    background: #1c1033;
    color: var(--bone-dim);
    font-size: 11px;
    cursor: pointer;
  }
</style>
