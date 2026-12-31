<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import { BufferGeometry, Float32BufferAttribute, Group, type Mesh, type MeshStandardMaterial, type Object3D } from 'three'
  import { BOARD, TILE_INFO, type TileKind } from '../lib/rules'
  // Lucide icons per tile kind (the cards and text keep the theme's own icons).
  const TILE_ICON: Record<TileKind, string> = {
    start: HW ? 'castle' : 'house', gift: HW ? 'candy' : 'gift', punch: HW ? 'droplet' : 'wine', krampus: HW ? 'skull' : 'venetian-mask',
    duel: HW ? 'wand-sparkles' : 'snowflake', chimney: HW ? 'tombstone' : 'brick-wall', naughty: 'scroll-text', party: HW ? 'ghost' : 'party-popper',
    shop: 'shopping-bag', game: 'gamepad-2', jackpot: 'gem', trap: 'bomb',
  }
  import { tiles, curve } from '../lib/layout'
  import { game } from '../lib/state.svelte'
  import { iconTexture } from './models'
  import { starGeometry, pumpkin, pickup } from './xmas'
  import { HW } from '../lib/theme'

  // Pickups float above their tile, spin and glow, so nobody mistakes them for decoration.
  const pickCache = new Map<string, Object3D>()
  function pick(i: number, n: number) {
    const key = `${i}:${n}`
    if (!pickCache.has(key)) pickCache.set(key, pickup(n, (i * 0.137) % 1))
    return pickCache.get(key)!
  }
  const floats: Object3D[] = []
  const piles = $derived(game.piles.map((n, i) => ({ i, n })).filter((p) => p.n > 0 && game.started))
  const star = starGeometry(0.75, 0.32, 0.22)
  const golden = pumpkin(0.55, true)
  const starRefs: Object3D[] = []

  // Dirt path ribbon under the tiles.
  const path = (() => {
    const n = 400
    const w = 0.95
    const pos: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const p = curve.getPointAt(t % 1)
      const d = curve.getTangentAt(t % 1)
      const wob = w * (1 + 0.15 * Math.sin(i * 0.9))
      pos.push(p.x - d.z * wob, p.y + 0.012, p.z + d.x * wob, p.x + d.z * wob, p.y + 0.012, p.z - d.x * wob)
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  })()

  const mats: MeshStandardMaterial[] = []
  const icons: Mesh[] = []
  let t = 0
  useTask((dt) => {
    t += dt
    for (const o of starRefs) if (o) (o.rotation.y += dt * 1.4), (o.position.y = (HW ? 1.6 : 2.1) + Math.sin(t * 2) * 0.15)
    floats.forEach((f, k) => f && ((f.rotation.y += dt * 1.2), (f.position.y = 0.5 + Math.sin(t * 2.2 + k) * 0.12)))
    const active = game.started && game.teams[game.turn] ? game.teams[game.turn].pos : -1
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i]
      if (!m) continue
      const base = BOARD[i] === 'naughty' ? 0.15 : 0.3
      m.emissiveIntensity = i === active ? 1 + Math.sin(t * 6) * 0.4 : base + Math.sin(t * 1.3 + i * 0.7) * 0.08
      if (icons[i]) icons[i].position.y = 0.2 + Math.sin(t * 2 + i) * 0.04 + (i === active ? 0.12 : 0)
    }
  })
</script>

<T.Mesh geometry={path} receiveShadow>
  <T.MeshStandardMaterial color={HW ? '#4a3a2a' : '#8ea2c0'} roughness={0.6} side={2} />
</T.Mesh>

<!-- Ice bridge: frozen pillars under the raised part of the path -->
{#each tiles.filter((p) => p.y > 0.25) as p}
  <T.Mesh position={[p.x, p.y / 2, p.z]} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.32, 0.45, p.y, 7]} />
    <T.MeshStandardMaterial color={HW ? '#d8ccb0' : '#9ec9ea'} roughness={HW ? 0.9 : 0.3} />
  </T.Mesh>
{/each}

{#each tiles as p, i}
  {@const info = TILE_INFO[BOARD[i]]}
  <T.Group position={[p.x, p.y, p.z]}>
    <T.Mesh position.y={0.06} receiveShadow castShadow>
      <T.CylinderGeometry args={[0.7, 0.76, 0.12, 6]} />
      <T.MeshStandardMaterial color={HW ? '#2a2236' : '#22304a'} roughness={0.9} />
    </T.Mesh>
    <T.Mesh position.y={0.125} receiveShadow>
      <T.CylinderGeometry args={[0.62, 0.62, 0.02, 6]} />
      <T.MeshStandardMaterial bind:ref={mats[i]} color={info.color} emissive={info.color} emissiveIntensity={0.55} roughness={0.5} />
    </T.Mesh>
    <T.Mesh bind:ref={icons[i]} rotation.x={-Math.PI / 2} position.y={0.2}>
      <T.PlaneGeometry args={[0.9, 0.9]} />
      <T.MeshBasicMaterial map={iconTexture(TILE_ICON[BOARD[i]])} transparent depthWrite={false} toneMapped={false} />
    </T.Mesh>
  </T.Group>
{/each}

{#each piles as p, k (`${p.i}:${p.n}`)}
  {@const c = tiles[p.i]}
  <T.Group position={[c.x, c.y, c.z]}>
    <T is={pick(p.i, p.n)} oncreate={(o) => { floats[k] = o }} />
    <!-- glow ring on the tile and a faint beam -->
    <T.Mesh position.y={0.24} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[0.5, 0.66, 24]} />
      <T.MeshBasicMaterial color={HW ? '#ffb000' : '#ffd23f'} transparent opacity={0.85} toneMapped={false} />
    </T.Mesh>
    <T.Mesh position.y={0.8}>
      <T.CylinderGeometry args={[0.35, 0.55, 1.2, 16, 1, true]} />
      <T.MeshBasicMaterial color={HW ? '#ffb000' : '#ffd23f'} transparent opacity={0.12} depthWrite={false} toneMapped={false} side={2} />
    </T.Mesh>
  </T.Group>
{/each}

{#if game.started}
  {#each game.stars as at, k (k)}
  {@const c = tiles[at]}
  {@const evil = game.mood === 'evil'}
  <T.Group position={[c.x, c.y, c.z]}>
    {#if HW}
      <T is={golden.clone()} position.y={1.6} oncreate={(o) => { starRefs[k] = o }} />
    {:else}
      <T.Mesh oncreate={(o) => { starRefs[k] = o }} geometry={star} position.y={2.1} castShadow>
        <T.MeshStandardMaterial color={evil ? '#ff1f35' : '#ffd23f'} emissive={evil ? '#c0001a' : '#ffb000'} emissiveIntensity={1.6} metalness={0.6} roughness={0.3} />
      </T.Mesh>
    {/if}
    <T.Mesh position.y={1}>
      <T.CylinderGeometry args={[0.15, 0.7, 2, 16, 1, true]} />
      <T.MeshBasicMaterial color={evil ? '#ff1f35' : '#ffd23f'} transparent opacity={0.18} depthWrite={false} toneMapped={false} side={2} />
    </T.Mesh>
    <T.PointLight color={evil ? '#ff1f35' : '#ffd23f'} intensity={10} distance={6} position.y={2.2} />
  </T.Group>
  {/each}
{/if}
