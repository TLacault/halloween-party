<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import { BufferGeometry, Float32BufferAttribute, type Mesh, type MeshStandardMaterial } from 'three'
  import { BOARD, TILE_INFO } from '../lib/rules'
  import { tiles, curve } from '../lib/layout'
  import { game, current } from '../lib/state.svelte'
  import { emojiTexture } from './models'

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
    const active = game.started ? current()?.pos : -1
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i]
      if (!m) continue
      const base = BOARD[i] === 'crypt' ? 0.15 : 0.3
      m.emissiveIntensity = i === active ? 1 + Math.sin(t * 6) * 0.4 : base + Math.sin(t * 1.3 + i * 0.7) * 0.08
      if (icons[i]) icons[i].position.y = 0.2 + Math.sin(t * 2 + i) * 0.04 + (i === active ? 0.12 : 0)
    }
  })
</script>

<T.Mesh geometry={path} receiveShadow>
  <T.MeshStandardMaterial color="#2a1a14" roughness={1} side={2} />
</T.Mesh>

<!-- Bone bridge: stone pillars under the raised part of the path -->
{#each tiles.filter((p) => p.y > 0.25) as p}
  <T.Mesh position={[p.x, p.y / 2, p.z]} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.32, 0.45, p.y, 7]} />
    <T.MeshStandardMaterial color="#4a4256" roughness={0.95} />
  </T.Mesh>
{/each}

{#each tiles as p, i}
  {@const info = TILE_INFO[BOARD[i]]}
  <T.Group position={[p.x, p.y, p.z]}>
    <T.Mesh position.y={0.06} receiveShadow castShadow>
      <T.CylinderGeometry args={[0.7, 0.76, 0.12, 6]} />
      <T.MeshStandardMaterial color="#1b1424" roughness={0.9} />
    </T.Mesh>
    <T.Mesh position.y={0.125} receiveShadow>
      <T.CylinderGeometry args={[0.62, 0.62, 0.02, 6]} />
      <T.MeshStandardMaterial bind:ref={mats[i]} color={info.color} emissive={info.color} emissiveIntensity={0.55} roughness={0.5} />
    </T.Mesh>
    <T.Mesh bind:ref={icons[i]} rotation.x={-Math.PI / 2} position.y={0.2}>
      <T.PlaneGeometry args={[0.9, 0.9]} />
      <T.MeshBasicMaterial map={emojiTexture(info.icon)} transparent depthWrite={false} toneMapped={false} />
    </T.Mesh>
  </T.Group>
{/each}
