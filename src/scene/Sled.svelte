<script lang="ts">
  // Everyone rides Santa's (stolen) sleigh. It glides tile to tile along the path, the driver
  // sits up front, the reindeer gallop while it moves.
  import { T, useTask } from '@threlte/core'
  import { Group, Vector3 } from 'three'
  import Pawn from './Pawn.svelte'
  import { game } from '../lib/state.svelte'
  import { BOARD } from '../lib/rules'
  import { curve, sleighAt } from '../lib/layout'
  import { sleigh, reindeer } from './xmas'

  const N = BOARD.length
  const rows = $derived(Math.max(1, Math.ceil(game.players.length / 2)))
  const built = $derived(sleigh(rows))
  const deer = [reindeer(true), reindeer(), reindeer(), reindeer()]

  /** Seat of the k-th rider: the driver (k = 0) up front, then rows of two. */
  function seat(k: number, L: number): [number, number, number] {
    const row = Math.floor(k / 2)
    const lone = k === game.players.length - 1 && k % 2 === 0
    return [lone ? 0 : k % 2 ? 0.38 : -0.38, 0.55, L / 2 - 0.75 - row * 0.95]
  }

  const root = new Group()
  const look = new Vector3()
  let u = game.pos // the tile the sleigh is drawn at, fractional
  let lift = 0
  let gallop = 0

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
    gallop += moving ? dt * 14 : 0

    const p = curve.getPointAt(u / N)
    const ahead = curve.getPointAt(((u + 0.4) % N) / N)
    root.position.set(p.x, p.y + 0.08 + lift + (moving ? Math.abs(Math.sin(gallop * 0.5)) * 0.06 : 0), p.z)
    look.set(ahead.x, ahead.y + lift + 0.08, ahead.z)
    root.lookAt(look)
    sleighAt.copy(root.position)
    for (const [i, r] of deer.entries()) {
      r.legs.forEach((l, j) => (l.rotation.x = moving ? Math.sin(gallop + j * 1.6 + i) * 0.7 : l.rotation.x * 0.9))
      r.group.position.y = moving ? Math.abs(Math.sin(gallop + i)) * 0.12 : 0
    }
  })
</script>

<T is={root}>
  <T.Group scale={0.75}>
    <T is={built.group} />
    {#each deer as r, i}
      <T is={r.group} position={[i % 2 ? 0.55 : -0.55, 0, built.length / 2 + 1.6 + Math.floor(i / 2) * 1.7]} />
    {/each}
    {#each game.players as p, i (p.id)}
      <Pawn player={p} seat={seat((i - game.turn + game.players.length) % game.players.length, built.length)} />
    {/each}
    <!-- a lantern on the dash so the sleigh glows in the dark -->
    <T.PointLight color="#ffd9a0" intensity={6} distance={6} position={[0, 2.2, built.length / 2 + 0.3]} />
  </T.Group>
</T>
