<script lang="ts">
  // Mood lighting: sky, moon, fog, lightning. Everything eases toward the current mood.
  import { T, useTask, useThrelte } from '@threlte/core'
  import { Stars, Sparkles } from '@threlte/extras'
  import { Color, FogExp2, Object3D, PointLight, type DirectionalLight, type HemisphereLight, type MeshBasicMaterial , type SpotLight } from 'three'
  import { game, scene, byId } from '../lib/state.svelte'
  import { pawnSpot } from '../lib/layout'
  import { sfx } from '../lib/audio'
  import type { Mood } from '../lib/rules'
  import { settings } from '../lib/settings.svelte'

  const lite = settings.gfx === 'low'
  const shadowSize = settings.gfx === 'high' ? 2048 : 1024

  type Look = { sky: string; ground: string; hemi: number; moonCol: string; moon: number; fog: string; density: number; moonBall: string; spot: number }
  const LOOKS: Record<Mood, Look> = {
    night: { sky: '#8a7bff', ground: '#2c1a48', hemi: 1.7, moonCol: '#c4d0ff', moon: 3, fog: '#1a0d33', density: 0.022, moonBall: '#fff2c8', spot: 30 },
    blood: { sky: '#ff3030', ground: '#300008', hemi: 1.2, moonCol: '#ff4a3a', moon: 2.6, fog: '#3a0010', density: 0.03, moonBall: '#ff2a1a', spot: 30 },
    blackout: { sky: '#101020', ground: '#000000', hemi: 0.05, moonCol: '#203040', moon: 0.05, fog: '#000000', density: 0.06, moonBall: '#202028', spot: 90 },
    rave: { sky: '#ff3df2', ground: '#1b0040', hemi: 1.5, moonCol: '#3dfff2', moon: 1.8, fog: '#2a0855', density: 0.016, moonBall: '#ff7af5', spot: 40 },
    witching: { sky: '#3dff8a', ground: '#001a0a', hemi: 1.1, moonCol: '#8affc0', moon: 1.8, fog: '#021a0c', density: 0.03, moonBall: '#b8ffd8', spot: 40 },
  }

  const { scene: threeScene } = useThrelte()
  const fog = new FogExp2('#1a0d33', 0.022)
  threeScene.fog = fog
  threeScene.background = new Color('#0b0618')

  let hemi: HemisphereLight | undefined = $state()
  let moon: DirectionalLight | undefined = $state()
  let spot: SpotLight | undefined = $state()
  let moonMat: MeshBasicMaterial | undefined = $state()
  let flash = 0
  let raveT = 0
  let nextBolt = 12
  let lastFlash = 0
  const spotTarget = new Object3D()
  const tmp = new Color()
  const raveLights = [0, 1, 2].map(() => new PointLight('#ffffff', 0, 14))

  const ease = (c: Color, hex: string, k: number) => c.lerp(tmp.set(hex), k)

  useTask((dt) => {
    if (!hemi || !moon || !spot || !moonMat) return
    const L = LOOKS[game.mood]
    const k = Math.min(1, dt * 1.8)
    raveT += dt
    if (game.mood === 'rave') {
      const h = (raveT * 0.25) % 1
      hemi.color.setHSL(h, 1, 0.6)
      moon.color.setHSL((h + 0.5) % 1, 1, 0.6)
      raveLights.forEach((l, i) => {
        if (!l) return
        l.intensity = 30
        l.color.setHSL((h + i / 3) % 1, 1, 0.55)
        l.position.set(Math.cos(raveT * 1.3 + i * 2.1) * 9, 3, Math.sin(raveT * 1.7 + i * 2.1) * 5)
      })
    } else {
      ease(hemi.color, L.sky, k)
      ease(moon.color, L.moonCol, k)
      raveLights.forEach((l) => l && (l.intensity *= 0.9))
    }
    ease(hemi.groundColor, L.ground, k)
    ease(fog.color, L.fog, k)
    ease(threeScene.background as Color, L.fog, k)
    ease(moonMat.color, L.moonBall, k)
    fog.density += (L.density - fog.density) * k
    hemi.intensity += (L.hemi - hemi.intensity) * k

    // Lightning, except in the dark and at the rave.
    nextBolt -= dt
    if (nextBolt < 0 && (game.mood === 'night' || game.mood === 'blood' || game.mood === 'witching')) {
      flash = 1
      nextBolt = 18 + Math.random() * 30
      setTimeout(() => sfx.thunder(), 300 + Math.random() * 900)
    }
    if (scene.flash !== lastFlash) (lastFlash = scene.flash), (flash = 1)
    flash = Math.max(0, flash - dt * 3.5)
    const flicker = flash > 0 ? flash * (0.6 + Math.random() * 0.8) : 0
    moon.intensity += (L.moon - moon.intensity) * k
    moon.intensity += flicker * 8

    // The spotlight follows whoever the camera follows.
    const f = scene.focus ? byId(scene.focus) : null
    if (f) {
      const s = pawnSpot(f.pos, 0, 1)
      spotTarget.position.set(s[0], s[1], s[2])
      spot.position.set(s[0], s[1] + 7, s[2] + 1.5)
    }
    spot.intensity += ((f ? L.spot : 0) - spot.intensity) * k
  })
</script>

<T.HemisphereLight bind:ref={hemi} args={['#7a6bff', '#24123d', 1.1]} />
<T.DirectionalLight
  bind:ref={moon}
  position={[-14, 22, -18]}
  intensity={2.2}
  castShadow={!lite}
  shadow.mapSize={[shadowSize, shadowSize]}
  shadow.camera.left={-22}
  shadow.camera.right={22}
  shadow.camera.top={16}
  shadow.camera.bottom={-16}
  shadow.camera.far={70}
  shadow.bias={-0.0005}
/>
<T is={spotTarget} />
<T.SpotLight bind:ref={spot} angle={0.45} penumbra={0.6} distance={14} decay={1.2} color="#fff0d8" castShadow={settings.gfx === 'high'} target={spotTarget} />
{#each raveLights as light}
  <T is={light} />
{/each}

<!-- Moon -->
<T.Mesh position={[-30, 26, -48]}>
  <T.SphereGeometry args={[5, 48, 48]} />
  <T.MeshBasicMaterial bind:ref={moonMat} color="#fff2c8" toneMapped={false} fog={false} />
</T.Mesh>

{#if !lite}
  <Stars radius={90} depth={40} count={3000} factor={4} fade speed={0.5} />
  <Sparkles count={160} scale={[34, 4, 22]} position={[0, 1.6, 0]} size={5} speed={0.3} color="#ffd36b" opacity={0.9} />
  <Sparkles count={60} scale={[30, 2, 18]} position={[0, 0.4, 0]} size={3} speed={0.15} color="#a35cff" opacity={0.7} />
{:else}
  <Stars radius={90} depth={40} count={800} factor={4} fade speed={0} />
{/if}

<!-- Ground -->
<T.Mesh rotation.x={-Math.PI / 2} receiveShadow>
  <T.CircleGeometry args={[60, 64]} />
  <T.MeshStandardMaterial color="#26351f" roughness={1} />
</T.Mesh>
