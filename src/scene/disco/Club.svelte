<script lang="ts">
  // The club around the board: dance floor, light, stage, mirror ball, moving heads and districts.
  // Every light exists from the start and only changes strength, so no mood ever recompiles a shader.
  import { T, useTask, useThrelte } from '@threlte/core'
  import { Color, FogExp2, Group, Mesh, Object3D, Vector3, type DirectionalLight, type HemisphereLight, type SpotLight } from 'three'
  import { game, scene, rng3d } from '../../lib/state.svelte'
  import { sleighAt } from '../../lib/layout'
  import { beat, sfx } from '../../lib/audio'
  import type { Mood } from '../../lib/rules'
  import { settings } from '../../lib/settings.svelte'
  import { clubEnvironment, groove, loadModels } from './kit'
  import { drawFloor, floorMaterial, ripple, SHOWS } from './floor'
  import { crowd } from './crowd'
  import { beams, mirrorBall, MODELS, props } from './props'

  type Look = {
    sky: string; ground: string; hemi: number; key: string; keyI: number; fog: string; density: number
    /** neon signs, floor, mirror-ball spots, moving heads: how much of each */
    neon: number; floor: number; dots: number; dotCol: string; heads: number; spot: number; env: number
  }
  const LOOKS: Record<Mood, Look> = {
    night: { sky: '#8a7bff', ground: '#ff3ea5', hemi: 0.8, key: '#e6dcff', keyI: 1.7, fog: '#0a0418', density: 0.009, neon: 1, floor: 1, dots: 0.9, dotCol: '#ffffff', heads: 0.7, spot: 40, env: 0.75 },
    mulled: { sky: '#ffb070', ground: '#ff5a2a', hemi: 1, key: '#ffcf9a', keyI: 1.7, fog: '#2a0c08', density: 0.011, neon: 1, floor: 1, dots: 0.9, dotCol: '#ffd9a0', heads: 0.7, spot: 40, env: 0.7 },
    blizzard: { sky: '#dfe9ff', ground: '#8fb4ff', hemi: 1.1, key: '#ffffff', keyI: 0.9, fog: '#8b9dc4', density: 0.019, neon: 0.9, floor: 1, dots: 0.6, dotCol: '#ffffff', heads: 0.35, spot: 50, env: 0.6 },
    aurora: { sky: '#3dffb0', ground: '#ff3df2', hemi: 1, key: '#ffffff', keyI: 1.5, fog: '#0a0620', density: 0.007, neon: 1.25, floor: 1, dots: 1.7, dotCol: '#ffffff', heads: 1.5, spot: 40, env: 0.9 },
    fever: { sky: '#ffd23f', ground: '#ff8a00', hemi: 1.2, key: '#ffe2a0', keyI: 2, fog: '#2a1602', density: 0.009, neon: 1.1, floor: 1, dots: 1.5, dotCol: '#ffd76a', heads: 1.1, spot: 45, env: 0.95 },
    evil: { sky: '#ff2038', ground: '#50000a', hemi: 0.7, key: '#ff4a50', keyI: 1.1, fog: '#1c0004', density: 0.012, neon: 0.7, floor: 1, dots: 0.4, dotCol: '#ff2030', heads: 1.3, spot: 45, env: 0.4 },
    blackout: { sky: '#2a2f6a', ground: '#04050a', hemi: 0.16, key: '#5060c0', keyI: 0.12, fog: '#010108', density: 0.014, neon: 0.85, floor: 1, dots: 0, dotCol: '#8090ff', heads: 0, spot: 130, env: 0.1 },
    rush: { sky: '#3df0ff', ground: '#ffe14a', hemi: 1, key: '#ffffff', keyI: 1.7, fog: '#04122a', density: 0.008, neon: 1.2, floor: 1, dots: 1.3, dotCol: '#c8f6ff', heads: 1.2, spot: 40, env: 0.8 },
  }

  const { scene: world, renderer } = useThrelte()
  const fog = new FogExp2('#0a0418', 0.009)
  world.fog = fog
  world.background = fog.color
  world.environment = clubEnvironment(renderer)
  floorMaterial.uniforms.uFog.value = fog.color

  const lite = settings.gfx === 'low'
  floorMaterial.uniforms.uSolid.value = lite ? 1 : 0.8
  const decor = new Group()
  loadModels(MODELS).then(() => {
    const mesh = props()
    decor.add(mesh)
    if (lite) return
    // The wet-looking floor: the same mesh upside down, seen through the glass tiles.
    const below = new Mesh(mesh.geometry, mesh.material)
    below.scale.y = -1
    below.position.y = -0.02
    decor.add(below)
  })

  const ball = mirrorBall()
  const heads = beams()
  const dancers = crowd()
  let hemi: HemisphereLight | undefined = $state()
  let key: DirectionalLight | undefined = $state()
  let spot: SpotLight | undefined = $state()
  const spotTarget = new Object3D()
  const tint = new Color()
  const ease = (c: Color, hex: string, k: number) => c.lerp(tint.set(hex), k)
  const BALL = new Vector3(0, 7, -1.5)
  let flash = 0, lastFlash = 0, lastParty = 0, ballY = 7, gust = 5, headsI = 0
  groove.ball.value = BALL

  useTask((dt) => {
    if (!hemi || !key || !spot) return
    const L = LOOKS[game.mood]
    const k = Math.min(1, dt * 2.2)
    const b = beat()
    groove.beat.value = b
    groove.time.value += dt
    if (game.mood === 'aurora') hemi.color.setHSL((b / 16) % 1, 1, 0.6), key.color.setHSL((b / 16 + 0.5) % 1, 1, 0.72)
    else ease(hemi.color, L.sky, k), ease(key.color, L.key, k)
    ease(hemi.groundColor, L.ground, k)
    ease(fog.color, L.fog, k)
    ease(groove.dotCol.value, L.dotCol, k)
    fog.density += (L.density - fog.density) * k
    floorMaterial.uniforms.uDensity.value = fog.density
    hemi.intensity += (L.hemi - hemi.intensity) * k
    world.environmentIntensity += (L.env - world.environmentIntensity) * k
    groove.dots.value += (L.dots * (1 - 0.6 * +scene.diceZoom) - groove.dots.value) * k

    if (scene.flash !== lastFlash) (lastFlash = scene.flash), (flash = 1)
    if (game.mood === 'blizzard' && (gust -= dt) < 0) (gust = 5 + Math.random() * 6), (flash = 0.6), sfx.whoosh()
    flash = Math.max(0, flash - dt * 3)
    const alarm = game.mood === 'evil' ? 0.55 + 0.45 * Math.sin(b * Math.PI * 0.5) : 1 // the red light swells every two bars
    key.intensity += (L.keyI * alarm - key.intensity) * Math.min(1, dt * 6) + flash * 0.8
    // blackout: a neon tube about to give up
    const flicker = game.mood === 'blackout' && Math.sin(b * 7) + Math.sin(b * 11.3) > 1.75 ? 0.3 : 1
    groove.lights.value += (L.neon * alarm * flicker - groove.lights.value) * Math.min(1, dt * 10)

    const on = !!scene.focus && game.started
    if (on) spotTarget.position.copy(sleighAt), spot.position.set(sleighAt.x + 1, sleighAt.y + 8, sleighAt.z + 3)
    spot.intensity += ((on ? L.spot : 0) - spot.intensity) * k

    if (scene.celebrate !== lastParty) (lastParty = scene.celebrate), ripple(scene.focus ? sleighAt.x : 0, scene.focus ? sleighAt.z : 0, '#ffe9a0', b, 3)
    drawFloor(b, game.mood, scene.diceZoom ? 0.45 : 1)

    // The mirror ball: out of the way when a throw is filmed from above.
    ballY += ((scene.diceZoom ? 26 : game.started ? 7.5 : 5.6) - ballY) * Math.min(1, dt * 2.5)
    BALL.y = ballY
    ball.position.copy(BALL)
    ball.rotation.y += dt * 0.35

    headsI += (L.heads * (scene.diceZoom ? 0 : 1) - headsI) * k
    heads.update(b, headsI, game.mood)
    dancers.update(b)
    floorMaterial.uniforms.uSpots.value = headsI * 0.22
    const pal = SHOWS[game.mood].colors ?? ['#ff2f9a', '#00d5ff', '#ffc531', '#a35cff']
    floorMaterial.uniforms.uSpot.value.forEach((c: Color, i: number) => ease(c, pal[i % pal.length], k))
  })
</script>

<T.HemisphereLight bind:ref={hemi} args={['#8a7bff', '#ff3ea5', 0.8]} />
<T.DirectionalLight bind:ref={key} position={[9, 26, 16]} intensity={1.7} />
<T is={spotTarget} />
<T.SpotLight bind:ref={spot} angle={0.42} penumbra={0.7} distance={18} decay={1.1} color="#fff0e0" target={spotTarget} />

<T.Mesh rotation.x={-Math.PI / 2} material={floorMaterial} renderOrder={-1}>
  <T.PlaneGeometry args={[320, 320]} />
</T.Mesh>
<T is={decor} />
<T is={ball} />
<T is={heads.object} />
{#each dancers.meshes as mesh}<T is={mesh} />{/each}
