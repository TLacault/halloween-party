<script lang="ts">
  // The coin, the roulette, the card and the d20, in 3D on the altar where the dice roll.
  // The result is decided by the director first; each object is animated so it lands on it.
  import { T, useTask } from '@threlte/core'
  import {
    CanvasTexture, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, MeshStandardMaterial, Quaternion,
    SRGBColorSpace, Vector3, type Group, type Mesh,
  } from 'three'
  import { rng3d } from '../lib/state.svelte'
  import { ALTAR } from '../lib/layout'
  import { WHEEL, cardLabel } from '../lib/rules'
  import { iconCanvas } from '../lib/icons'
  const SEG = 360 / WHEEL.length // degrees per roulette segment
  import { tx } from '../lib/settings.svelte'

  function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d')!)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
  }

  // ─── coin ───
  const coinFace = (emoji: string, label: string) =>
    canvas(512, 512, (g) => {
      g.translate(512, 0) // drawn mirrored: the cylinder caps show their texture flipped
      g.scale(-1, 1)
      const r = g.createRadialGradient(200, 180, 20, 256, 256, 256)
      r.addColorStop(0, '#fff3b0')
      r.addColorStop(0.5, '#ffc531')
      r.addColorStop(1, '#b37400')
      g.fillStyle = r
      g.fillRect(0, 0, 512, 512)
      g.strokeStyle = '#ffe27a'
      g.lineWidth = 18
      g.beginPath()
      g.arc(256, 256, 220, 0, Math.PI * 2)
      g.stroke()
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.drawImage(iconCanvas(emoji, '#5a3a00', 200, 2.4), 156, 130)
      g.fillStyle = '#5a3a00'
      g.font = '800 64px Unbounded, sans-serif'
      g.fillText(label, 256, 400)
    })
  const coinMats = [
    new MeshStandardMaterial({ color: '#e0a100', metalness: 0.8, roughness: 0.3 }),
    new MeshStandardMaterial({ map: coinFace('🎅', tx('HEADS', 'FACE')), metalness: 0.4, roughness: 0.4 }),
    new MeshStandardMaterial({ map: coinFace('🦌', tx('TAILS', 'PILE')), metalness: 0.4, roughness: 0.4 }),
  ]
  // Cylinder caps map UVs sideways: turn each face so it reads upright once the coin stands.
  for (const [m, r] of [[coinMats[1], Math.PI / 2], [coinMats[2], -Math.PI / 2]] as const) (m.map!.center.set(0.5, 0.5), (m.map!.rotation = r), m.map!.repeat.set(-1, 1))
  const coinGeo = new CylinderGeometry(0.9, 0.9, 0.14, 48)

  // ─── roulette ───
  const wheelTex = canvas(1024, 1024, (g) => {
    const c = 512
    for (let i = 0; i < WHEEL.length; i++) {
      const seg = WHEEL[i]
      const a0 = ((i * SEG - 90) * Math.PI) / 180
      const a1 = (((i + 1) * SEG - 90) * Math.PI) / 180
      g.fillStyle = seg.drink === 'shot' ? '#1a1020' : seg.gifts ? '#1fbf5f' : i % 2 ? '#d8162f' : '#f6f1e4'
      g.beginPath()
      g.moveTo(c, c)
      g.arc(c, c, 500, a0, a1)
      g.closePath()
      g.fill()
      g.strokeStyle = '#ffc531'
      g.lineWidth = 6
      g.stroke()
      g.save()
      g.translate(c, c)
      g.rotate(((i + 0.5) * SEG * Math.PI) / 180)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = i % 2 || seg.drink === 'shot' || seg.gifts ? '#fff' : '#3a0a12'
      g.font = '800 96px Unbounded, sans-serif'
      g.fillText(String(seg.steps), 0, -360)
      const mark = seg.drink === 'shot' ? '🥃' : seg.drink ? '🍺' : seg.gifts ? '🎁' : ''
      if (mark) g.drawImage(iconCanvas(mark, g.fillStyle as string, 84, 2.6), -42, -272)
      g.restore()
    }
    g.fillStyle = '#ffc531'
    g.beginPath()
    g.arc(c, c, 70, 0, Math.PI * 2)
    g.fill()
  })

  // ─── card: a real playing card, rounded corners cut out of the texture ───
  const CW = 720, CH = 1008, CR = 84
  const SUIT_ICON: Record<string, string> = { '♥': 'heart', '♦': 'diamond', '♣': 'club', '♠': 'spade' }
  function cardShape(g: CanvasRenderingContext2D, inset = 0, r = CR) {
    g.beginPath()
    g.roundRect(inset, inset, CW - inset * 2, CH - inset * 2, Math.max(8, r - inset))
  }
  const cardBack = canvas(CW, CH, (g) => {
    cardShape(g)
    g.clip()
    const bg = g.createLinearGradient(0, 0, CW, CH)
    bg.addColorStop(0, '#a0142e')
    bg.addColorStop(1, '#5a0717')
    g.fillStyle = bg
    g.fillRect(0, 0, CW, CH)
    // fine gold lattice
    g.strokeStyle = 'rgba(255, 210, 120, 0.13)'
    g.lineWidth = 3
    for (let i = -CH; i < CW + CH; i += 44) {
      g.beginPath(), g.moveTo(i, 0), g.lineTo(i + CH, CH), g.stroke()
      g.beginPath(), g.moveTo(i, CH), g.lineTo(i + CH, 0), g.stroke()
    }
    g.strokeStyle = '#e9c46a'
    g.lineWidth = 6
    cardShape(g, 34)
    g.stroke()
    g.lineWidth = 2
    cardShape(g, 50)
    g.stroke()
    // medallion
    g.fillStyle = '#5a0717'
    g.beginPath(), g.arc(CW / 2, CH / 2, 150, 0, Math.PI * 2), g.fill()
    g.lineWidth = 6
    g.stroke()
    g.drawImage(iconCanvas('🎄', '#e9c46a', 220, 1.8), CW / 2 - 110, CH / 2 - 110)
  })
  const cardFace = $derived(
    canvas(CW, CH, (g) => {
      const red = rng3d.suit === '♥' || rng3d.suit === '♦'
      const ink = red ? '#c8102e' : '#16111d'
      const suit = SUIT_ICON[rng3d.suit] ?? 'heart'
      cardShape(g)
      g.clip()
      const bg = g.createRadialGradient(CW / 2, CH * 0.4, 40, CW / 2, CH / 2, CH * 0.7)
      bg.addColorStop(0, '#fffdf7')
      bg.addColorStop(1, '#efe6d2')
      g.fillStyle = bg
      g.fillRect(0, 0, CW, CH)
      g.strokeStyle = 'rgba(176, 138, 62, 0.55)'
      g.lineWidth = 3
      cardShape(g, 30)
      g.stroke()
      const label = cardLabel(rng3d.value)
      g.fillStyle = ink
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const corner = () => {
        g.font = '700 104px Unbounded, sans-serif'
        g.fillText(label, 104, 124)
        g.drawImage(iconCanvas(suit, ink, 84, 1.5, true), 62, 186)
      }
      corner()
      g.save()
      g.translate(CW, CH)
      g.rotate(Math.PI)
      corner()
      g.restore()
      // centre: the suit, big; faces get their letter on it
      g.drawImage(iconCanvas(suit, ink, 380, 1.2, true), CW / 2 - 190, CH / 2 - 190)
      if (rng3d.value === 1 || rng3d.value > 10) {
        g.fillStyle = '#fffdf7'
        g.font = '800 120px Unbounded, sans-serif'
        g.fillText(label, CW / 2, CH / 2 + (suit === 'heart' ? -6 : suit === 'spade' ? 10 : 0))
      }
    }),
  )

  // ─── d20: 20 numbered faces from an atlas, 5 columns × 4 rows ───
  const d20Geo = (() => {
    const geo = new IcosahedronGeometry(0.85, 0) // non-indexed: 20 faces × 3 vertices
    const uv: number[] = []
    for (let f = 0; f < 20; f++) {
      const cx = ((f % 5) + 0.5) / 5
      const cy = 1 - (Math.floor(f / 5) + 0.5) / 4
      uv.push(cx - 0.45 / 5, cy - 0.38 / 4, cx + 0.45 / 5, cy - 0.38 / 4, cx, cy + 0.5 / 4)
    }
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    return geo
  })()
  const d20Tex = canvas(1280, 1024, (g) => {
    g.fillStyle = '#5b2bbf'
    g.fillRect(0, 0, 1280, 1024)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let f = 0; f < 20; f++) {
      const x = (f % 5) * 256 + 128
      const y = Math.floor(f / 5) * 256 + 128
      g.fillStyle = f === 19 ? '#ffc531' : '#fff'
      g.font = `800 ${f >= 9 ? 74 : 88}px Unbounded, sans-serif`
      g.fillText(String(f + 1) + (f === 5 || f === 8 ? '.' : ''), x, y + 22)
    }
  })
  // For each face: the rotation that turns it toward the camera with its number upright.
  const toCam = new Vector3(0, 0.72, 0.7).normalize()
  const screenUp = new Vector3(0, 1, 0).addScaledVector(toCam, -toCam.y).normalize()
  const faceQ = Array.from({ length: 20 }, (_, f) => {
    const pos = d20Geo.attributes.position
    const p = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos, f * 3 + k))
    const n = new Vector3().subVectors(p[1], p[0]).cross(new Vector3().subVectors(p[2], p[0])).normalize()
    const c = p[0].clone().add(p[1]).add(p[2]).divideScalar(3)
    const q1 = new Quaternion().setFromUnitVectors(n, toCam)
    const up = p[2].clone().sub(c).applyQuaternion(q1).normalize()
    const angle = Math.atan2(new Vector3().crossVectors(up, screenUp).dot(toCam), up.dot(screenUp))
    return new Quaternion().setFromAxisAngle(toCam, angle).multiply(q1)
  })
  const spinAxis = new Vector3(1, 0.3, 0.6).normalize()
  const qSpin = new Quaternion()

  let coin: Mesh | undefined = $state()
  let wheel: Mesh | undefined = $state()
  let card: Group | undefined = $state()
  let die: Mesh | undefined = $state()

  const ease = (k: number) => 1 - Math.pow(1 - k, 3)
  useTask(() => {
    if (!rng3d.type) return
    const k = Math.min(1, (performance.now() - rng3d.start) / rng3d.duration)
    const e = ease(k)
    if (coin && rng3d.type === 'coin') {
      // Ends standing up, tilted toward the camera, the winning face out.
      coin.position.y = 1.4 + Math.sin(Math.PI * k) * 2.6
      coin.rotation.x = e * (Math.PI * 2 * 7 + 0.8 + (rng3d.value ? 0 : Math.PI))
    }
    if (wheel && rng3d.type === 'wheel') wheel.rotation.z = e * (Math.PI * 2 * 5) + ((rng3d.value * SEG + SEG / 2) * Math.PI) / 180
    if (card && rng3d.type === 'card') {
      card.position.y = 0.2 + e * 1.3
      card.rotation.y = Math.PI * (1 - e) * 3
    }
    if (die && rng3d.type === 'd20') {
      qSpin.setFromAxisAngle(spinAxis, (1 - e) * Math.PI * 7)
      die.quaternion.copy(qSpin).multiply(faceQ[rng3d.value - 1])
      die.position.y = 1.5 + Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 2.2
    }
  })
</script>

<T.Group position={[ALTAR[0], 0, ALTAR[2] - 0.2]}>
  {#if rng3d.type === 'coin'}
    <T.Mesh bind:ref={coin} geometry={coinGeo} material={coinMats} castShadow />
  {:else if rng3d.type === 'wheel'}
    <T.Group position.y={1.35} rotation.x={-0.6} scale={0.78}>
      <T.Mesh bind:ref={wheel} castShadow>
        <T.CircleGeometry args={[1.6, 64]} />
        <T.MeshStandardMaterial map={wheelTex} roughness={0.5} />
      </T.Mesh>
      <T.Mesh position.z={-0.08} rotation.x={Math.PI / 2}>
        <T.CylinderGeometry args={[1.72, 1.72, 0.14, 64]} />
        <T.MeshStandardMaterial color="#ffc531" metalness={0.7} roughness={0.3} />
      </T.Mesh>
      <!-- the pointer at the top -->
      <T.Mesh position={[0, 1.72, 0.1]} rotation.z={Math.PI}>
        <T.ConeGeometry args={[0.18, 0.45, 4]} />
        <T.MeshStandardMaterial color="#ffd23f" emissive="#ffb000" emissiveIntensity={1} />
      </T.Mesh>
    </T.Group>
  {:else if rng3d.type === 'card'}
    <T.Group bind:ref={card} rotation.x={-0.55}>
      <T.Mesh castShadow>
        <T.PlaneGeometry args={[1.5, 2.1]} />
        <T.MeshStandardMaterial map={cardFace} roughness={0.45} alphaTest={0.5} />
      </T.Mesh>
      <T.Mesh rotation.y={Math.PI}>
        <T.PlaneGeometry args={[1.5, 2.1]} />
        <T.MeshStandardMaterial map={cardBack} roughness={0.45} alphaTest={0.5} />
      </T.Mesh>
    </T.Group>
  {:else if rng3d.type === 'd20'}
    <T.Mesh bind:ref={die} geometry={d20Geo} castShadow>
      <T.MeshStandardMaterial map={d20Tex} flatShading roughness={0.35} emissive="#2a1060" emissiveIntensity={0.3} />
    </T.Mesh>
  {/if}
  {#if rng3d.type}<T.PointLight color="#fff2d8" intensity={14} distance={7} position={[0, 4, 2.5]} />{/if}
</T.Group>
