<script lang="ts">
  // One crew's vehicle (a solo player walks the road on foot, no vehicle). It glides tile to tile along the path; the driver sits alone up front, the
  // rest of the crew two by two behind. Vehicles sharing a tile park side by side, and a vehicle
  // gliding through another one hops over it (the overtake).
  import { T, useTask } from '@threlte/core'
  import { Group, Vector3 } from 'three'
  import Pawn from './Pawn.svelte'
  import { game, scene, current } from '../lib/state.svelte'
  import { BOARD, crew, teamOf, type Team } from '../lib/rules'
  import { curve, sleighAt } from '../lib/layout'
  import { sleigh, hearse } from './xmas'
  import { HW } from '../lib/theme'

  let { team }: { team: Team } = $props()

  const N = BOARD.length
  const riders = $derived(crew(game, team))
  const rows = $derived(1 + Math.ceil((riders.length - 1) / 2))
  const solo = $derived(team.members.length === 1)
  const built = $derived<{ group: Group; length: number; wheels?: Group[] } | null>(solo ? null : HW ? hearse(rows) : sleigh(rows))
  const driverIdx = $derived(team.drives % team.members.length)

  /** Seat of the k-th rider: the driver (k = 0) alone up front, then rows of two. */
  function seat(k: number, L: number): [number, number, number] {
    if (solo) return [0, 0.05, 0]
    const front = L / 2 - 0.75
    if (k === 0) return [0, 0.75, front]
    const row = 1 + Math.floor((k - 1) / 2)
    const lone = k === riders.length - 1 && k % 2 === 1
    return [lone ? 0 : k % 2 ? -0.38 : 0.38, 0.55, front - row * 0.95]
  }

  /** Lane across the road when several vehicles share the tile. */
  const lane = $derived.by(() => {
    const here = game.teams.filter((t) => t.pos === team.pos)
    return here.length < 2 ? 0 : (here.indexOf(team) - (here.length - 1) / 2) * 1.5
  })
  const focused = $derived(teamOf(game, scene.focus ?? current()?.id ?? '')?.id === team.id)

  const root = new Group()
  const look = new Vector3()
  let u = team.pos // the tile the vehicle is drawn at, fractional
  let lift = 0
  let side = 0
  let bounce = 0
  let moving = $state(false)

  useTask((dt) => {
    // Shortest way round to the target tile; far jumps (chimneys, avalanches) fly over in an arc.
    let d = team.pos - u
    d = ((d % N) + N + N / 2) % N - N / 2
    const far = Math.abs(d) > 6
    const speed = far ? Math.max(8, Math.abs(d) * 2.5) : 3.2
    const step = Math.sign(d) * Math.min(Math.abs(d), speed * dt)
    u = (u + step + N) % N
    moving = Math.abs(d) > 0.01
    // Gliding through a parked vehicle: hop over it.
    const over = moving && game.teams.some((t) => t !== team && Math.abs(((t.pos - u + N + N / 2) % N) - N / 2) < 0.6)
    lift += ((far ? 6 : over ? 1.4 : 0) - lift) * Math.min(1, dt * (far ? 4 : 6))
    side += ((moving ? 0 : lane) - side) * Math.min(1, dt * 4)
    bounce += moving ? dt * 7 : 0
    for (const w of built?.wheels ?? []) w.rotation.x += step * 4.5

    const p = curve.getPointAt(u / N)
    const ahead = curve.getPointAt(((u + 0.4) % N) / N)
    root.position.set(p.x, p.y + 0.08 + lift + (moving && !solo ? Math.abs(Math.sin(bounce)) * 0.06 : 0), p.z)
    look.set(ahead.x, ahead.y + lift + 0.08, ahead.z)
    root.lookAt(look)
    root.translateX(side)
    if (focused) sleighAt.copy(root.position)
  })
</script>

<T is={root}>
  <T.Group scale={0.75}>
    {#if built}<T is={built.group} />{/if}
    {#each riders as p, i (p.id)}
      <Pawn player={p} walking={solo && moving} seat={seat((i - driverIdx + riders.length) % riders.length, built?.length ?? 0)} />
    {/each}
  </T.Group>
</T>
