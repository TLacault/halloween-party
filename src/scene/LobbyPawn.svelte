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
  /** In a crowd the names are smaller, and the back row wears them over its heads. */
  let { entry, position, crowd, above, low }: { entry: Entry; position: [number, number, number]; crowd: boolean; above: boolean; low: boolean } = $props()
  const away = $derived(phones.online[entry.id] === false)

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

<HTML position={above ? [position[0], 2.65, position[2]] : [position[0], 0, position[2] + 0.4]} center zIndexRange={[50, 10]}>
  <div class="plate glass" data-ui style="--c:{entry.color}; --k:{Math.min(1, 9 / (entry.name.length || 1))}" class:crowd class:above class:low class:ready={entry.ready} class:away>
    <!-- The colour bar turns into a tick once ready: no room to spare with sixteen names. -->
    <span class="state" title={away ? tx('away', 'absent') : entry.ready ? tx('ready', 'prêt') : tx('getting ready', 'se prépare')}>{#if away}{@html ico('📵')}{:else if entry.ready}{@html ico('✓')}{:else}<i class="bar"></i>{/if}</span>
    {entry.name || '…'}
    <button class="x" onclick={remove} aria-label={tx('Remove', 'Retirer')}>{@html ico('✕')}</button>
  </div>
</HTML>

<style>
  .plate {
    position: relative;
    translate: 0 70%;
    display: flex;
    align-items: center;
    gap: 0.35em;
    padding: 0.3em 0.6em;
    border-radius: var(--r-s);
    font: 600 calc(var(--u) * 1.5) / 1.25 var(--ui);
    white-space: nowrap;
  }
  .crowd {
    font-size: calc(var(--u) * 1.15 * var(--k));
  }
  /* From fourteen on, neighbours take turns on two lines. */
  .low {
    translate: 0 calc(70% + var(--u) * 2.4);
  }
  .above {
    translate: 0 -50%;
  }
  .above.low {
    translate: 0 calc(-50% - var(--u) * 2.4);
  }
  .state {
    display: grid;
    color: color-mix(in oklab, var(--c) 86%, white);
    stroke-width: 3;
  }
  .plate:not(.ready),
  .away {
    opacity: 0.6;
  }
  /* Only when the mouse is on the name: nobody removes anyone from the couch. */
  .x {
    position: absolute;
    top: -12px;
    right: -12px;
    width: 26px;
    height: 26px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    background: var(--ink);
    color: var(--bone);
    font-size: 12px;
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .plate:hover .x,
  .x:focus-visible {
    opacity: 1;
  }
</style>
