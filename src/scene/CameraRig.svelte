<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import { Vector3, type PerspectiveCamera } from 'three'
  import { game, scene, byId } from '../lib/state.svelte'
  import { pawnSpot, ALTAR } from '../lib/layout'

  let cam: PerspectiveCamera | undefined = $state()
  const pos = new Vector3(0, 18, 22)
  const look = new Vector3(0, 0, 0)
  const wantPos = new Vector3()
  const wantLook = new Vector3()
  let t = 0
  let shake = 0
  let lastShake = 0

  useTask((dt) => {
    if (!cam) return
    t += dt
    const f = scene.focus && game.started ? byId(scene.focus) : null
    if (scene.diceZoom) {
      wantLook.set(ALTAR[0], 0.3, ALTAR[2])
      wantPos.set(ALTAR[0], 6.5, ALTAR[2] + 6.5)
    } else if (f) {
      const s = pawnSpot(f.pos, 0, 1)
      // Pull back toward the island centre so the board stays in frame behind the pawn.
      wantLook.set(s[0] * 0.8, 0.6 + s[1], s[2] * 0.8)
      wantPos.set(s[0] * 0.85, 11 + s[1], s[2] * 0.7 + 9)
    } else {
      wantLook.set(Math.sin(t * 0.05) * 1.5, 0, -0.5)
      wantPos.set(Math.sin(t * 0.07) * 4, 19 + Math.sin(t * 0.11), 22)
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

<T.PerspectiveCamera makeDefault bind:ref={cam} fov={38} near={0.1} far={300} position={[0, 18, 22]} />
