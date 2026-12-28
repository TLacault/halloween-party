<script lang="ts">
  // One crew's vehicle (a solo player walks the road on foot, no vehicle). It glides tile to tile along the path; the driver sits alone up front, the
  // rest of the crew two by two behind. Vehicles sharing a tile park side by side, and a vehicle
  // gliding through another one hops over it (the overtake).
  import { T, useTask } from '@threlte/core'
  import { Group, Vector3 } from 'three'
  import Pawn from './Pawn.svelte'
  import { game, scene, current } from '../lib/state.svelte'
  import { NEXT, PREV, crew, teamOf, type Team } from '../lib/rules'
  import { ahead, glide, sleighAt, tiles } from '../lib/layout'
  import { sleigh, hearse } from './xmas'
  import { convertible, disc } from './disco/cast'
  import { DISCO, HW } from '../lib/theme'

  let { team }: { team: Team } = $props()

  const riders = $derived(crew(game, team))
  const rows = $derived(1 + Math.ceil((riders.length - 1) / 2))
  const solo = $derived(team.members.length === 1)
  const built = $derived<{ group: Group; length: number; wheels?: Group[] } | null>(solo ? null : HW ? hearse(rows) : DISCO ? convertible(rows, team.color) : sleigh(rows))
  const skate = $derived(solo && DISCO ? disc(team.color) : null)
  const driverIdx = $derived(team.drives % team.members.length)

  /** Seat of the k-th rider: the driver (k = 0) alone up front, then rows of two. */
  function seat(k: number, L: number): [number, number, number] {
    if (solo) return [0, skate ? 0.1 : 0.05, 0]
    const front = L / 2 - 0.75
    if (k === 0) return [0, 0.75, front]
    const row = 1 + Math.floor((k - 1) / 2)
    const lone = k === riders.length - 1 && k % 2 === 1
    return [lone ? 0 : k % 2 ? -0.38 : 0.38, 0.55, front - row * 0.95]
  }

  /** Lane across the road when several vehicles share the tile. */
  const lane = $derived.by(() => {
    const here = game.teams.filter((t) => t.pos === team.pos)
    const i = here.indexOf(team)
    // On foot a crowd stands three abreast; vehicles park side by side.
    if (solo && here.length > 3) return { side: ((i % 3) - 1) * 1.05, back: (1 - Math.floor(i / 3)) * 0.95 }
    return { side: here.length < 2 ? 0 : (i - (here.length - 1) / 2) * (solo ? 1.05 : 1.5), back: 0 }
  })
  const focused = $derived(teamOf(game, scene.focus ?? current()?.id ?? '')?.id === team.id)

  const root = new Group()
  const look = new Vector3()
  let at = team.pos // the last tile reached…
  let road: number[] = [] // …the ones still to glide through…
  let k = 0 // …and how far to the next one, 0 to 1
  let jump: { from: Vector3; t: number; ms: number } | null = null // teleports fly over in an arc
  let lift = 0
  let side = 0
  let back = 0
  let bounce = 0
  let moving = $state(false)
  const p = new Vector3()
  const next = new Vector3()

  useTask((dt) => {
    const target = road.at(-1) ?? at
    if (team.pos !== target) {
      // One step along a road glides; anything else (chimney, avalanche) is a jump.
      if (!jump && (NEXT[target].includes(team.pos) || PREV[target] === team.pos)) road.push(team.pos)
      else {
        road = []
        k = 0
        at = team.pos
        jump = { from: root.position.clone(), t: 0, ms: 0.9 }
      }
    }
    const far = !!jump
    let step = 0
    if (jump) {
      jump.t = Math.min(1, jump.t + dt / jump.ms)
      p.lerpVectors(jump.from, tiles[at], jump.t * jump.t * (3 - 2 * jump.t))
      ahead(at, next)
      if (jump.t === 1) jump = null
    } else if (road.length) {
      step = dt * (3.2 + (road.length - 1) * 2)
      k += step
      while (road.length && k >= 1) (at = road.shift()!), (k -= 1)
      if (road.length) {
        glide(at, road[0], k, p)
        // Look a little further down the road, even across the next tile.
        if (k < 0.6 || !road[1]) glide(at, road[0], Math.min(1, k + 0.4), next)
        else glide(road[0], road[1], k - 0.6, next)
        if (next.distanceToSquared(p) < 0.01) ahead(road[0], next)
      } else k = 0
    }
    if (!far && !road.length) p.copy(tiles[at]), ahead(at, next)
    moving = far || road.length > 0
    // Gliding through a parked vehicle: hop over it.
    const over = !far && moving && game.teams.some((t) => t !== team && tiles[t.pos].distanceToSquared(p) < 1)
    lift += ((far ? 6 : over ? 1.4 : 0) - lift) * Math.min(1, dt * (far ? 4 : 6))
    side += ((moving ? 0 : lane.side) - side) * Math.min(1, dt * 4)
    back += ((moving ? 0 : lane.back) - back) * Math.min(1, dt * 4)
    bounce += moving ? dt * 7 : 0
    for (const w of built?.wheels ?? []) w.rotation.x += step * 4.5

    root.position.set(p.x, p.y + 0.08 + lift + (moving && !solo ? Math.abs(Math.sin(bounce)) * 0.06 : 0), p.z)
    look.set(next.x, root.position.y, next.z)
    root.lookAt(look)
    root.translateX(side)
    root.translateZ(back)
    if (focused) sleighAt.copy(root.position)
  })
</script>

<T is={root}>
  <T.Group scale={DISCO ? 0.95 : 0.75}>
    {#if built}<T is={built.group} />{/if}
    {#if skate}<T is={skate} />{/if}
    {#each riders as p, i (p.id)}
      <Pawn player={p} walking={solo && moving} seat={seat((i - driverIdx + riders.length) % riders.length, built?.length ?? 0)} />
    {/each}
  </T.Group>
</T>
