<script lang="ts">
  // Falling snow: one Points cloud, flakes drift down and wrap to the top. Heavier in a blizzard.
  import { T, useTask } from '@threlte/core'
  import { BufferAttribute, BufferGeometry, CanvasTexture } from 'three'
  import { game } from '../lib/state.svelte'
  import { settings } from '../lib/settings.svelte'

  const COUNT = settings.gfx === 'low' ? 900 : 2600
  const W = 44
  const H = 18
  const D = 34
  const pos = new Float32Array(COUNT * 3)
  const drift = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * W
    pos[i * 3 + 1] = Math.random() * H
    pos[i * 3 + 2] = (Math.random() - 0.5) * D
    drift[i] = Math.random() * Math.PI * 2
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(pos, 3))

  const flake = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.4, 'rgba(255,255,255,0.8)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 32, 32)
    return new CanvasTexture(c)
  })()

  let t = 0
  useTask((dt) => {
    t += dt
    const storm = game.mood === 'blizzard'
    const fall = storm ? 4.5 : 0.9
    const wind = storm ? 6 : 0.4
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3
      pos[k + 1] -= fall * dt * (0.7 + (i % 5) * 0.12)
      pos[k] += (Math.sin(t * 0.8 + drift[i]) * 0.3 + wind) * dt
      if (pos[k + 1] < 0) pos[k + 1] += H
      if (pos[k] > W / 2) pos[k] -= W
    }
    geo.attributes.position.needsUpdate = true
  })
</script>

<T.Points geometry={geo} frustumCulled={false}>
  <T.PointsMaterial map={flake} size={0.16} transparent depthWrite={false} sizeAttenuation color="#ffffff" opacity={0.9} />
</T.Points>
