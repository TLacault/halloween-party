<script lang="ts">
  // Everyone rides Santa's (stolen) sleigh. It glides tile to tile along the path. The driver sits
  // alone in the front seat, everyone else rides two by two behind.
  import { T, useTask } from '@threlte/core'
  import { Group, Vector3 } from 'three'
  import Pawn from './Pawn.svelte'
  import { game } from '../lib/state.svelte'
  import { BOARD } from '../lib/rules'
  import { curve, sleighAt } from '../lib/layout'
  import { sleigh, hearse } from './xmas'
  import { HW } from '../lib/theme'

  const N = BOARD.length
  const rows = $derived(1 + Math.ceil((game.players.length - 1) / 2))
  const built = $derived<{ group: Group; length: number; wheels?: Group[] }>(HW ? hearse(rows) : sleigh(rows))

  /** Seat of the k-th rider: the driver (k = 0) alone up front, then rows of two. */
  function seat(k: number, L: number): [number, number, number] {
    const front = L / 2 - 0.75
    if (k === 0) return [0, 0.75, front]
    const row = 1 + Math.floor((k - 1) / 2)
    const lone = k === game.players.length - 1 && k % 2 === 1
    return [lone ? 0 : k % 2 ? -0.38 : 0.38, 0.55, front - row * 0.95]
  }

  const root = new Group()
  const look = new Vector3()
  let u = game.pos // the tile the sleigh is drawn at, fractional
  let lift = 0
  let bounce = 0

  useTask((dt) => {
    // Shortest way round to the target tile; far jumps (portals, avalanches) fly over in an arc.
    let d = game.pos - u
    d = ((d % N) + N + N / 2) % N - N / 2
    const far = Math.abs(d) > 6
    const speed = far ? Math.max(8, Math.abs(d) * 2.5) : 3.2
    const step = Math.sign(d) * Math.min(Math.abs(d), speed * dt)
    u = (u + step + N) % N
    const moving = Math.abs(d) > 0.01
    lift += ((far ? 6 : 0) - lift) * Math.min(1, dt * (far ? 4 : 2))
    bounce += moving ? dt * 7 : 0
    for (const w of built.wheels ?? []) w.rotation.x += step * 4.5

    const p = curve.getPointAt(u / N)
    const ahead = curve.getPointAt(((u + 0.4) % N) / N)
    root.position.set(p.x, p.y + 0.08 + lift + (moving ? Math.abs(Math.sin(bounce)) * 0.06 : 0), p.z)
    look.set(ahead.x, ahead.y + lift + 0.08, ahead.z)
    root.lookAt(look)
    sleighAt.copy(root.position)
  })
</script>

<T is={root}>
  <T.Group scale={0.75}>
    <T is={built.group} />
    {#each game.players as p, i (p.id)}
      <Pawn player={p} seat={seat((i - game.turn + game.players.length) % game.players.length, built.length)} />
    {/each}
    <!-- a lantern on the dash so the sleigh glows in the dark -->
    <T.PointLight color="#ffd9a0" intensity={6} distance={6} position={[0, 2.2, built.length / 2 + 0.3]} />
  </T.Group>
</T>
