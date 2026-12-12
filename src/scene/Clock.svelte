<script lang="ts">
  // The doom clock floating over the crypt. Hands move from 9 PM to midnight across the rounds.
  import { T, useTask } from '@threlte/core'
  import { CanvasTexture, SRGBColorSpace, type Group } from 'three'
  import { game } from '../lib/state.svelte'
  import { clockTime } from '../lib/rules'

  const face = (() => {
    const s = 512
    const c = document.createElement('canvas')
    c.width = c.height = s
    const g = c.getContext('2d')!
    g.fillStyle = '#efe6d2'
    g.beginPath()
    g.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#2a0a12'
    g.lineWidth = 18
    g.stroke()
    g.fillStyle = '#2a0a12'
    g.font = '700 58px "Rubik Wet Paint", serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2
      g.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i - 1], s / 2 + Math.cos(a) * 190, s / 2 + Math.sin(a) * 190)
    }
    // the last quarter, 9 to 12, bleeds red
    g.strokeStyle = 'rgba(200,0,30,0.55)'
    g.lineWidth = 40
    g.beginPath()
    g.arc(s / 2, s / 2, 236, Math.PI, Math.PI * 1.5)
    g.stroke()
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
  })()

  let hour: Group | undefined = $state()
  let minute: Group | undefined = $state()
  let root: Group | undefined = $state()
  let shown = 0
  let tt = 0
  useTask((dt) => {
    if (!hour || !minute || !root) return
    tt += dt
    const { frac } = clockTime(game.round, game.rounds)
    shown += (frac - shown) * Math.min(1, dt * 1.5)
    const totalMin = 21 * 60 + shown * 180
    minute.rotation.z = -((totalMin % 60) / 60) * Math.PI * 2
    hour.rotation.z = -(((totalMin / 60) % 12) / 12) * Math.PI * 2
    root.position.y = 10.4 + Math.sin(tt * 0.8) * 0.15
  })
</script>

<T.Group bind:ref={root} position={[0, 10.4, -3]} rotation.x={-0.3} scale={1.35}>
  <T.Mesh>
    <T.CircleGeometry args={[1.6, 64]} />
    <T.MeshBasicMaterial map={face} toneMapped={false} />
  </T.Mesh>
  <T.Mesh position.z={-0.05}>
    <T.TorusGeometry args={[1.62, 0.09, 12, 64]} />
    <T.MeshStandardMaterial color="#3b2a1a" metalness={0.8} roughness={0.35} emissive="#ff3b1a" emissiveIntensity={0.4} />
  </T.Mesh>
  <T.Group bind:ref={hour} position.z={0.02}>
    <T.Mesh position.y={0.42}>
      <T.BoxGeometry args={[0.1, 0.85, 0.02]} />
      <T.MeshBasicMaterial color="#14060a" />
    </T.Mesh>
  </T.Group>
  <T.Group bind:ref={minute} position.z={0.04}>
    <T.Mesh position.y={0.6}>
      <T.BoxGeometry args={[0.06, 1.2, 0.02]} />
      <T.MeshBasicMaterial color="#b3001b" />
    </T.Mesh>
  </T.Group>
</T.Group>
