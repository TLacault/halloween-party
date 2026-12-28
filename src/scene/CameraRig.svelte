<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import { CatmullRomCurve3, Vector2, Vector3, type PerspectiveCamera } from 'three'
  import { game, lobby, scene, rng3d, ui } from '../lib/state.svelte'
  import { sleighAt, tiles, ALTAR } from '../lib/layout'
  import { DISCO } from '../lib/theme'

  let cam: PerspectiveCamera | undefined = $state()
  const wantPos = new Vector3()
  const wantLook = new Vector3()
  let t = 0

  // Setup = character select, low and close. Starting the game swoops in toward the crypt, then up over the board.
  const SETUP_POS = DISCO ? new Vector3(0, 2.9, 14.4) : new Vector3(0, 3.4, 13.8)
  const SETUP_LOOK = DISCO ? new Vector3(0, 1.75, 3) : new Vector3(0, 0.9, 3.6)
  // The disco board is twice the size: the overview stands further back.
  const [UP, BACK] = DISCO ? [40, 35] : [24, 25]
  const pos = SETUP_POS.clone()
  const look = SETUP_LOOK.clone()
  const INTRO = 2.8
  const introPos = new CatmullRomCurve3([SETUP_POS, new Vector3(0, 2.6, 8.5), new Vector3(0, 6, 6.5), new Vector3(0, 14, 15), new Vector3(0, UP * 0.8, BACK * 0.88)])
  const introLook = new CatmullRomCurve3([SETUP_LOOK, new Vector3(0, 1.4, 1), new Vector3(0, 1, -1), new Vector3(0, 0.3, -0.8), new Vector3(0, 0, -0.5)])
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
  // Lens shift: slides the picture beside a panel, in parts of the screen, without moving the camera.
  const shift = new Vector2()
  const wantShift = new Vector2()
  function lens(c: PerspectiveCamera, dt: number) {
    const full = !game.started && lobby.players.length > 6 && DISCO
    const finale = game.started && ui.panel?.kind === 'final' && DISCO
    wantShift.set(finale ? 0.315 : full ? 0.088 : 0, finale ? -0.22 : 0)
    const k = 1 - Math.exp(-dt * 2)
    shift.lerp(wantShift, k)
    c.fov += ((full ? 2 * Math.atan(0.048 * Math.min(10, lobby.players.length + 1)) * (180 / Math.PI) : 38) - c.fov) * k
    c.setViewOffset(c.aspect, 1, shift.x * c.aspect, shift.y, c.aspect, 1)
  }
  let shake = 0
  let lastShake = 0

  useTask((dt) => {
    if (!cam) return
    t += dt
    lens(cam, dt)
    const f = scene.focus && game.started
    const intro = scene.intro ? (performance.now() - scene.intro) / 1000 / INTRO : 2
    if (intro < 1) {
      const e = ease(Math.max(0, intro))
      pos.copy(introPos.getPoint(e))
      look.copy(introLook.getPoint(e))
      cam.position.copy(pos)
      cam.lookAt(look)
      return
    }
    if (!game.started) {
      wantPos.copy(SETUP_POS)
      wantLook.copy(SETUP_LOOK)
    } else if (scene.diceZoom && rng3d.type === 'wheel') {
      // The roulette lies on the ground: look straight down so it sits in the middle of the screen.
      // fov 38°: from 12 up, the 4.5-wide wheel fills about two thirds of the screen height.
      wantLook.set(ALTAR[0], 0, ALTAR[2])
      wantPos.set(ALTAR[0], 12, ALTAR[2] + 0.9)
    } else if (scene.diceZoom) {
      wantLook.set(ALTAR[0], 0.3, ALTAR[2])
      wantPos.set(ALTAR[0], 6.5, ALTAR[2] + 6.5)
    } else if (scene.look) {
      // The tutorial points at something.
      const { at, dist } = scene.look
      wantLook.set(...at)
      wantPos.set(at[0], at[1] + dist * 0.72, at[2] + dist * 0.69)
    } else if (ui.panel?.kind === 'final' && DISCO) {
      wantLook.set(0, 2, 0)
      wantPos.set(Math.sin(t * 0.25) * 1.5, 2.6, 15.5)
    } else if (f && scene.fork) {
      // Both roads in frame, with the choice panel's half of the screen left to it.
      const [a, b] = scene.fork.map((i) => tiles[i])
      wantLook.set((a.x + b.x + sleighAt.x) / 3, sleighAt.y, (a.z + b.z + sleighAt.z) / 3 + 1.2)
      wantPos.set(wantLook.x, sleighAt.y + 12, wantLook.z + 8.5)
    } else if (f && DISCO) {
      const s = sleighAt
      wantLook.set(s.x * 0.9, s.y + 0.4, s.z * 0.94 - 0.6)
      wantPos.set(s.x * 0.88, s.y + 10.5, s.z * 0.94 + 9.6)
    } else if (f) {
      const s = sleighAt
      // Pull back toward the island centre so the board stays in frame behind the sleigh.
      wantLook.set(s.x * 0.8, 0.6 + s.y, s.z * 0.8)
      wantPos.set(s.x * 0.85, 11 + s.y, s.z * 0.7 + 9)
    } else {
      wantLook.set(Math.sin(t * 0.05) * 1.5, 0, DISCO ? 1.6 : 0.8)
      wantPos.set(Math.sin(t * 0.07) * 4, UP + Math.sin(t * 0.11), BACK)
    }
    const k = 1 - Math.exp(-dt * (scene.diceZoom ? 3.5 : 2))
    pos.lerp(wantPos, k)
    look.lerp(wantLook, k)

    if (scene.shake !== lastShake) (lastShake = scene.shake), (shake = 1)
    shake = Math.max(0, shake - dt * 1.6)
    const j = shake * shake * 0.5
    cam.position.set(pos.x + (Math.random() - 0.5) * j, pos.y + (Math.random() - 0.5) * j, pos.z + (Math.random() - 0.5) * j)
    cam.lookAt(look)
  })
</script>

<T.PerspectiveCamera makeDefault bind:ref={cam} fov={38} near={0.1} far={300} position={SETUP_POS.toArray()} />
