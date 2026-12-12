<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import type { PointLight } from 'three'
  import Model from './Model.svelte'
  import { tiles } from '../lib/layout'
  import { ALTAR } from '../lib/layout'
  import { seeded } from './models'
  import { present, snowman, candyCane, bigTree } from './xmas'
  import { HW } from '../lib/theme'

  // Procedural props by name; everything else is a Kenney model.
  const PROC: Record<string, () => import('three').Object3D> = {
    present: () => present(rnd(), 0.6),
    snowman: () => snowman(),
    cane: () => candyCane(1.6),
  }
  import { settings } from '../lib/settings.svelte'

  const lite = settings.gfx === 'low'
  const n = (count: number) => (lite ? Math.round(count / 2) : count)

  const rnd = seeded(31)
  const clear = (x: number, z: number, r: number) =>
    tiles.every((t) => Math.hypot(t.x - x, t.z - z) > r) && Math.hypot(x - ALTAR[0], z - ALTAR[2]) > 3 && Math.hypot(x, z + 1.5) > 3.2

  type Prop = { name: string; p: [number, number, number]; r: number; s: number }
  const props: Prop[] = []
  // The camera looks from the front (+z): keep tall things out of its way.
  function scatter(names: string[], count: number, minR: number, maxR: number, gap: number, scale: [number, number], tall = false) {
    let tries = 0
    while (count > 0 && tries++ < 4000) {
      const a = rnd() * Math.PI * 2
      const d = minR + rnd() * (maxR - minR)
      const x = Math.cos(a) * d * 1.7
      const z = Math.sin(a) * d
      if (!clear(x, z, gap)) continue
      if (tall && z > -1 && Math.abs(x) < 17) continue
      if (props.some((p) => Math.hypot(p.p[0] - x, p.p[2] - z) < gap * 0.9)) continue
      props.push({ name: names[Math.floor(rnd() * names.length)], p: [x, 0, z], r: rnd() * Math.PI * 2, s: scale[0] + rnd() * (scale[1] - scale[0]) })
      count--
    }
  }
  // Outer ring: forest. Middle: graves. Inner: the yard around the crypt.
  if (HW) {
    scatter(['pine', 'pine-crooked', 'pine-fall', 'pine-fall-crooked'], n(55), 9.8, 16, 1.6, [2.2, 3.4], true)
    scatter(['gravestone-round', 'gravestone-cross', 'gravestone-bevel', 'gravestone-broken', 'gravestone-wide', 'gravestone-roof', 'gravestone-decorative', 'cross', 'cross-wood', 'grave', 'grave-border'], n(50), 4.5, 11, 0.95, [0.9, 1.3])
    scatter(['pumpkin', 'pumpkin-carved', 'pumpkin-tall-carved', 'hay-bale', 'rocks', 'debris', 'urn-round', 'coffin-old', 'shovel-dirt', 'candle-multiple', 'lantern-candle'], n(28), 3.5, 11, 1, [0.9, 1.3])
  } else {
    scatter(['pine', 'pine-crooked', 'pine', 'pine-crooked'], n(55), 9.8, 16, 1.6, [2.2, 3.4], true)
    scatter(['present', 'present', 'present', 'cane', 'snowman', 'present', 'cane'], n(46), 4.5, 11, 0.95, [0.9, 1.3])
    scatter(['hay-bale', 'rocks', 'bench', 'lantern-candle', 'candle-multiple', 'fence', 'trunk', 'present'], n(24), 3.5, 11, 1, [0.9, 1.3])
  }
  scatter(['rocks-tall', 'trunk', 'trunk-long', 'rocks'], n(12), 8, 13, 1.4, [1.2, 1.8], true)

  // A few lanterns carry flickering warm lights.
  const glows = (
    [[-9.5, 0.5, 4.5], [10.4, 0.5, -3.8], [-4.2, 0.5, -5.2], [6.5, 0.5, 4.9], [-11, 0.5, -1], [3.2, 0.5, -5]] as [number, number, number][]
  ).slice(0, lite ? 2 : 6)
  const lights: PointLight[] = []
  let t = 0
  useTask((dt) => {
    t += dt
    lights.forEach((l, i) => l && (l.intensity = 5 + Math.sin(t * 11 + i * 3) * 1.2 + Math.sin(t * 23 + i) * 0.8))
  })
</script>

{#each props as p}
  {#if PROC[p.name]}
    <T is={PROC[p.name]()} position={p.p} rotation.y={p.r} scale={p.s} />
  {:else}
    <Model name={p.name} position={p.p} rotation={p.r} scale={p.s} />
  {/if}
{/each}

{#each glows as g, i}
  {#if HW}
    <Model name={i % 2 ? 'pumpkin-carved' : 'pumpkin-tall-carved'} position={[g[0], 0, g[2]]} rotation={Math.atan2(-g[0], -g[2])} scale={2.2} />
  {:else}
    <Model name="lightpost-single" position={[g[0], 0, g[2]]} rotation={Math.atan2(-g[0], -g[2])} scale={2} />
  {/if}
  <T.PointLight bind:ref={lights[i]} position={[g[0], HW ? 0.5 : 1.8, g[2]]} color={HW ? '#ff7a1a' : '#ffb35a'} intensity={5} distance={6} decay={1.6} />
{/each}

<!-- The giant Christmas tree in the middle, with braziers -->
{#if HW}
  <!-- The crypt. Kenney pieces all sit at y=0: the roof goes on the 1-unit walls, the door on the front face. -->
  <Model name="crypt-large" position={[0, 0, -1.6]} scale={2.6} />
  <Model name="crypt-large-roof" position={[0, 2.6, -1.6]} scale={2.6} />
  <Model name="crypt-large-door" position={[0, 0, -1.6 + 1.2 * 2.6]} scale={2.6} />
{:else}
  <T is={bigTree()} position={[0, 0, -1.6]} scale={1.15} />
  {#each [0, 1, 2, 3, 4, 5, 6, 7] as k}
    <T is={present(k * 0.17 + 0.05, 0.7)} position={[Math.cos(k * 0.8 + 0.4) * 2.6, 0, -1.6 + Math.sin(k * 0.8 + 0.4) * 2.2]} rotation.y={k} />
  {/each}
{/if}
{#each [[-2.4, 1.6], [2.4, 1.6]] as [x, z]}
  <Model name="fire-basket" position={[x, 0, z]} scale={2} />
  <T.PointLight position={[x, 1.6, z]} color="#ff5a1a" intensity={8} distance={7} decay={1.6} />
{/each}
{#if !HW}
  <Model name="lightpost-double" position={[-4.2, 0, 2.2]} scale={2.2} />
  <Model name="lightpost-double" position={[4.2, 0, 2.2]} scale={2.2} />
{/if}
