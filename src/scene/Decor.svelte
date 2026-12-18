<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import type { PointLight } from 'three'
  import Model from './Model.svelte'
  import { tiles, curve, SKULL_FEATURES as SK } from '../lib/layout'
  import { Shape } from 'three'
  import { ALTAR, ALTAR_PRESENTS } from '../lib/layout'
  import { seeded } from './models'
  import { HW } from '../lib/theme'
  import { game } from '../lib/state.svelte'

  import { settings } from '../lib/settings.svelte'

  const lite = settings.gfx === 'low'
  const n = (count: number) => (lite ? Math.round(count / 2) : count)

  const rnd = seeded(31)
  /** Between the setup camera (z ≈ 14) and the lobby line-up (z ≈ 2.4–6): nothing may stand there. */
  const lobbyView = (x: number, z: number) => Math.abs(x) < 8 + (z - 2) * 0.25 && z > -0.4
  // The whole road, not just the tiles: a prop between two tiles blocked the path. The ribbon is
  // up to 1.1 wide each side; a prop of spacing r reaches about 0.6 r from its centre.
  const road = curve.getSpacedPoints(500)
  const clear = (x: number, z: number, r: number) =>
    !lobbyView(x, z) &&
    road.every((t) => Math.hypot(t.x - x, t.z - z) > 1.1 + r * 0.6) && Math.hypot(x - ALTAR[0], z - ALTAR[2]) > 3 && Math.hypot(x, z + 1.5) > 3.2 &&
    (!HW || (SK.eyes.every(([ex, ez]) => Math.hypot(x - ex, z - ez) > SK.eyeR + 0.8) && !(Math.abs(x) < 3.6 && z > 1 && z < 8.5)))

  // Skull face (Halloween): two sunken eye sockets with a ghost-fire inside, a nose cavity under the altar,
  // and a row of gravestone teeth along the jaw.
  const nose = (() => {
    const sh = new Shape()
    sh.moveTo(-3.4, -1.6)
    sh.lineTo(3.4, -1.6)
    sh.lineTo(0, -7.4)
    sh.closePath()
    return sh
  })()
  const teeth = Array.from({ length: 7 }, (_, k) => SK.teeth.from + (k * (SK.teeth.to - SK.teeth.from)) / 6)
  const fires: import('three').Mesh[] = []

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
      if (tall && z < -4 && Math.abs(x) < 7) continue // inside the star's top point: it hid the tiles behind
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
    // Kenney Holiday Kit (models/holiday)
    scatter(['holiday/tree-snow-a', 'holiday/tree-snow-b', 'holiday/tree-snow-c', 'holiday/tree-snow-a'], n(55), 9.8, 16, 1.6, [2.4, 3.6], true)
    scatter(['holiday/present-a-cube', 'holiday/present-b-round', 'holiday/present-a-rectangle', 'holiday/candy-cane-red', 'holiday/snowman', 'holiday/present-b-cube', 'holiday/candy-cane-green', 'holiday/snow-pile'], n(46), 4.5, 11, 0.95, [1.6, 2.4])
    scatter(['holiday/lantern', 'holiday/bench', 'holiday/sock-red-cane', 'holiday/sock-green-cane', 'holiday/snow-bunker', 'holiday/rocks-medium', 'holiday/nutcracker', 'holiday/gingerbread-woman'], n(24), 3.5, 11, 1, [1, 1.4])
  }
  scatter(['rocks-tall', 'trunk', 'trunk-long', 'rocks'], n(12), 8, 13, 1.4, [1.2, 1.8], true)

  function place(name: string, x: number, z: number, s: number, gap: number) {
    if (!clear(x, z, gap) || props.some((p) => Math.hypot(p.p[0] - x, p.p[2] - z) < gap * 0.9)) return
    props.push({ name, p: [x, 0, z], r: rnd() * Math.PI * 2, s })
  }
  // Along the road: small trees just outside it, red-and-white candy canes just inside (Christmas).
  tiles.forEach((t, i) => {
    if (lite ? i % 6 : i % 3) return
    const out = Math.atan2(t.z + 0.6, t.x)
    const tree = HW ? (i % 2 ? 'pine' : 'pine-crooked') : `holiday/tree-snow-${'abc'[i % 3]}`
    place(tree, t.x + Math.cos(out) * 1.9, t.z + Math.sin(out) * 1.9, HW ? 0.9 + rnd() * 0.3 : 1 + rnd() * 0.35, 0.95)
    if (!HW && i % 6 === 3) place('holiday/candy-cane-red', t.x - Math.cos(out) * 1.8, t.z - Math.sin(out) * 1.8, 2 + rnd() * 0.4, 0.85)
  })
  // A wall of big trees behind the star's top point, where the ground was empty.
  for (let k = 0; k < (lite ? 7 : 14); k++)
    place(HW ? 'pine' : `holiday/tree-snow-${'abc'[k % 3]}`, -13 + (k / ((lite ? 7 : 14) - 1)) * 26 + (rnd() - 0.5) * 1.5, -16.5 - rnd() * 5 - (k % 2) * 1.5, HW ? 3.6 + rnd() * 1.2 : 3.8 + rnd() * 1.4, 2)

  // A few lanterns carry flickering warm lights.
  const glows = (
    [[-11.5, 0.5, 5.2], [10.4, 0.5, -3.8], [-4.2, 0.5, -5.2], [11.5, 0.5, 4.4], [-11, 0.5, -1], [3.2, 0.5, -5]] as [number, number, number][]
  ).slice(0, lite ? 2 : 6)
  const lights: PointLight[] = []
  let t = 0
  useTask((dt) => {
    t += dt
    lights.forEach((l, i) => l && (l.intensity = 5 + Math.sin(t * 11 + i * 3) * 1.2 + Math.sin(t * 23 + i) * 0.8))
    fires.forEach((f, i) => f && ((f.position.y = 1.1 + Math.sin(t * 2 + i * 2) * 0.2), f.scale.setScalar(1 + Math.sin(t * 7 + i) * 0.08)))
  })
</script>

{#each props as p}
  <Model name={p.name} position={p.p} rotation={p.r} scale={p.s} />
{/each}

{#each glows as g, i}
  {#if HW}
    <Model name={i % 2 ? 'pumpkin-carved' : 'pumpkin-tall-carved'} position={[g[0], 0, g[2]]} rotation={Math.atan2(-g[0], -g[2])} scale={2.2} />
  {:else}
    <Model name="lightpost-single" position={[g[0], 0, g[2]]} rotation={Math.atan2(-g[0], -g[2])} scale={2} />
  {/if}
  <T.PointLight bind:ref={lights[i]} position={[g[0], HW ? 0.5 : 1.8, g[2]]} color={HW ? '#ff7a1a' : '#ffb35a'} intensity={5} distance={6} decay={1.6} />
{/each}

<!-- The centrepiece, with braziers -->
{#if HW}
  <!-- The crypt. Kenney pieces all sit at y=0: the roof goes on the 1-unit walls, the door on the front face. -->
  <Model name="crypt-large" position={[0, 0, -1.6]} scale={2.6} />
  <Model name="crypt-large-roof" position={[0, 2.6, -1.6]} scale={2.6} />
  <Model name="crypt-large-door" position={[0, 0, -1.6 + 1.2 * 2.6]} scale={2.6} />
{:else}
  <!-- No giant tree here: from the camera it hid the star's top point. Just the pile of presents. -->
  {#each ALTAR_PRESENTS as [x, z, name, yaw]}
    <Model name={`holiday/${name}`} position={[x, 0, z]} rotation={yaw} scale={2.4} />
  {/each}
{/if}
{#each [[-2.4, 1.6], [2.4, 1.6]] as [x, z]}
  <Model name="fire-basket" position={[x, 0, z]} scale={2} />
  <T.PointLight position={[x, 1.6, z]} color="#ff5a1a" intensity={8} distance={7} decay={1.6} />
{/each}
{#if HW}
  {#each SK.eyes as [x, z], i}
    <T.Mesh position={[x, 0.02, z]} rotation.x={-Math.PI / 2} receiveShadow>
      <T.CircleGeometry args={[SK.eyeR, 32]} />
      <T.MeshStandardMaterial color="#050308" roughness={1} />
    </T.Mesh>
    <T.Mesh position={[x, 0.03, z]} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[SK.eyeR, SK.eyeR + 0.35, 32]} />
      <T.MeshStandardMaterial color="#d8ccb0" roughness={0.9} />
    </T.Mesh>
    {#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as k}
      <Model name="rocks" position={[x + Math.cos(k * 0.7) * (SK.eyeR + 0.2), 0, z + Math.sin(k * 0.7) * (SK.eyeR + 0.2)]} rotation={k} scale={0.9} />
    {/each}
    <T.Mesh oncreate={(m) => { fires[i] = m }} position={[x, 1.1, z]}>
      <T.IcosahedronGeometry args={[0.55, 1]} />
      <T.MeshStandardMaterial color="#3dff8a" emissive="#3dff8a" emissiveIntensity={3} flatShading toneMapped={false} />
    </T.Mesh>
    <T.PointLight position={[x, 1.4, z]} color="#3dff8a" intensity={14} distance={7} decay={1.4} />
  {/each}
  <T.Mesh position={[0, 0.015, 0]} rotation.x={-Math.PI / 2} receiveShadow>
    <T.ShapeGeometry args={[nose]} />
    <T.MeshStandardMaterial color="#050308" roughness={1} />
  </T.Mesh>
  <!-- teeth: hidden on the setup screen, where they'd stand between the camera and the lineup -->
  {#if game.started}
    {#each teeth as x}
      <Model name="gravestone-round" position={[x, 0, SK.teeth.z]} scale={1.5} />
    {/each}
  {/if}
{/if}
{#if !HW}
  <Model name="lightpost-double" position={[-4.2, 0, 2.2]} scale={2.2} />
  <Model name="lightpost-double" position={[4.2, 0, 2.2]} scale={2.2} />
{/if}
