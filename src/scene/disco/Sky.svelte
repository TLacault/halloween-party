<script lang="ts">
  // The party in the air: fireworks when something is worth it, confetti after them, paper snow in the blizzard mood.
  import { T, useTask, useThrelte } from '@threlte/core'
  import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three'
  import { game, scene, ui } from '../../lib/state.svelte'
  import { settings } from '../../lib/settings.svelte'
  import { sfx } from '../../lib/audio'
  import type { Mood } from '../../lib/rules'
  import { gloss, Kit } from './kit'
  import { confetti, fireworks } from './sky'

  const { camera, size } = useThrelte()
  const fire = fireworks()
  const paper = confetti(settings.gfx === 'low' ? 260 : settings.gfx === 'high' ? 1100 : 700)
  /** How much paper falls in each mood when nothing is being celebrated, its colour ('' = all of them) and the wind. */
  const FALL: Partial<Record<Mood, [number, string, number]>> = { blizzard: [0.95, '#eef4ff', 1], aurora: [0.35, '', 0], fever: [0.4, '#ffc531', 0], rush: [0.2, '', 0.5], evil: [0, '#ff2030', 0], blackout: [0, '', 0] }

  const one = new Kit()
  one.ball(0.42, '#ffffff', 0, 0, 0, { rough: 0.1, metal: 0.35, glow: 0.35, s: [1, 1.2, 1] }, 14).cone(0.07, 0.1, '#ffffff', 0, -0.54, 0, {}, 6).cyl(0.008, 0.008, 1, '#cfd3ea', 0, -1.05, 0, {}, 4)
  const B = 14
  const balloons = new InstancedMesh(one.geometry(), gloss, B)
  balloons.frustumCulled = balloons.visible = false
  for (let i = 0; i < B; i++) balloons.setColorAt(i, new Color(['#ff2f9a', '#00d5ff', '#ffc531', '#a35cff', '#2bff9a'][i % 5]))
  const home = Array.from({ length: B }, () => new Vector3())

  let queue: number[] = [] // seconds until each rocket of the salvo
  let party = 0, last = scene.celebrate, round = game.round, show = 0, up = 99, clock = 0
  const m = new Matrix4(), q = new Quaternion(), v = new Vector3(), dir = new Vector3(), one1 = new Vector3(1, 1, 1), tint = new Color()

  function salvo(n: number, gap = 0.32) {
    queue.push(...Array.from({ length: n }, (_, i) => i * gap + Math.random() * 0.15))
  }
  useTask((dt) => {
    const cam = camera.current as PerspectiveCamera
    clock += dt
    if (scene.celebrate !== last) {
      last = scene.celebrate
      party = 5.5
      salvo(8)
      up = 0
      cam.getWorldDirection(dir)
      v.setFromMatrixColumn(cam.matrixWorld, 0)
      home.forEach((h, i) => h.copy(cam.position).addScaledVector(dir, 13 + Math.random() * 9).addScaledVector(v, ((i + 0.5) / B - 0.5) * 24 + Math.random()).setY(cam.position.y + dir.y * 16 - 8 - Math.random() * 4))
    }
    if (game.started && game.round !== round) (round = game.round), salvo(4, 0.4), (party = Math.max(party, 2.5))
    // The end of the night: the sky never stops.
    if (ui.panel?.kind === 'final' && (show -= dt) < 0) (show = 1.1), salvo(2, 0.5), (party = 3)
    queue = queue.map((t) => t - dt)
    for (const t of queue)
      if (t <= 0) {
        const x = Math.random() * 2 - 1
        // over the sides and the top, clear of the panel in the middle
        fire.launch(cam, x, Math.abs(x) > 0.55 ? Math.random() * 1.2 - 0.3 : 0.35 + Math.random() * 0.45, size.current.height / 1080, game.mood === 'fever')
        sfx.firework()
      }
    queue = queue.filter((t) => t > 0)
    fire.update(dt)

    party = Math.max(0, party - dt)
    const [idle, color, wind] = FALL[game.mood] ?? [0.05, '', 0]
    const k = Math.min(1, dt * 1.5)
    const want = scene.diceZoom ? 0 : Math.max(party > 0 ? 1 : 0, game.started ? idle : 0.12)
    paper.u.uAmount.value += (want - paper.u.uAmount.value) * k
    paper.u.uWind.value += (wind - paper.u.uWind.value) * k
    paper.u.uOwn.value += ((color && !party ? 0 : 1) - paper.u.uOwn.value) * k
    if (color) paper.u.uTint.value.lerp(tint.set(color), k)
    paper.u.uClock.value = clock
    cam.getWorldDirection(dir)
    paper.u.uMid.value.copy(cam.position).addScaledVector(dir, 13)
    paper.mesh.visible = paper.u.uAmount.value > 0.01

    if ((balloons.visible = (up += dt) < 9)) {
      home.forEach((h, i) => balloons.setMatrixAt(i, m.compose(v.set(h.x + Math.sin(up * 1.3 + i) * 0.4, h.y + up * (2.6 + (i % 4) * 0.45), h.z), q, one1)))
      balloons.instanceMatrix.needsUpdate = true
    }
  })
</script>

{#each fire.rockets as r}<T is={r} />{/each}
<T is={paper.mesh} />
<T is={balloons} />
