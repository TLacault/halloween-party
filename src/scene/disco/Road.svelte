<script lang="ts">
  import { T, useTask } from '@threlte/core'
  import { Color, Matrix4, Quaternion, Vector3 } from 'three'
  import { BOARD, NEXT, QUEST_AT, TILE_INFO } from '../../lib/rules'
  import { glide, tiles } from '../../lib/layout'
  import { game, scene, ui } from '../../lib/state.svelte'
  import { settings } from '../../lib/settings.svelte'
  import { beat } from '../../lib/audio'
  import { groove } from './kit'
  import { ripple } from './floor'
  import { arrows, pickups, QUEST_COLOR, roadMesh, signs, stars, tileMesh } from './road'

  const road = roadMesh()
  const tile = tileMesh()
  const piles = pickups()
  const star = stars()
  const arrow = arrows()
  const board = signs()
  $effect(() => {
    void settings.lang
    document.fonts.load('800 80px Unbounded').then(board.draw)
  })

  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), to = new Vector3(), c = new Color()
  const Y = new Quaternion()
  let was: number[] = []
  let t = 0
  let opened = 0 // the tiles light up one after another when the game opens

  useTask((dt) => {
    t += dt
    const b = beat()
    if (opened < 1) {
      opened = Math.min(1, opened + dt / 2.6)
      tiles.forEach((_, i) => {
        const k = Math.min(1, Math.max(0, (opened * 1.35 - i / tiles.length) / 0.35))
        tile.place(i, k ? 1 - (1 - k) ** 3 * Math.cos(k * 7) : 0.001)
      })
    }
    // A vehicle lands on a tile: it sinks, flashes, and a ring runs out over the dance floor.
    const at = game.teams.map((x) => x.pos)
    at.forEach((i, k) => {
      if (was[k] === undefined || was[k] === i) return
      tile.pulse.array[i] = 1
      ripple(tiles[i].x, tiles[i].z, TILE_INFO[BOARD[i]].color, b)
    })
    was = at
    const here = game.teams[game.turn]?.pos ?? -1
    const a = tile.pulse.array
    for (let i = 0; i < a.length; i++) a[i] = Math.max(i === here ? 0.35 + 0.25 * Math.sin(b * Math.PI) : scene.fork?.includes(i) ? 0.6 + 0.4 * Math.sin(b * Math.PI * 2) : 0, a[i] - dt * 1.6)
    tile.pulse.needsUpdate = true

    for (const mesh of piles) mesh.count = 0
    const evil = game.mood === 'evil'
    game.piles.forEach((n, i) => {
      if (!n) return
      const bad = evil || n < 0
      const mesh = piles[bad ? 3 : n < 3 ? 0 : n < 5 ? 1 : 2]
      p.copy(tiles[i])
      // floating a little behind the tile's middle, so its icon stays readable
      p.y += 0.62 + Math.sin(t * 2.2 + i) * 0.08
      p.z -= 0.32
      q.setFromAxisAngle(up, t * (bad ? 0.6 : 1) + i)
      if (bad) q.setFromAxisAngle(up, Math.sin(t * 1.5 + i) * 0.5) // the eyes keep looking at you
      s.setScalar((bad ? 0.95 + 0.07 * Math.sin(t * 8 + i) : 0.82) * opened)
      mesh.setMatrixAt(mesh.count++, m.compose(p, q, s))
    })
    for (const mesh of piles) mesh.instanceMatrix.needsUpdate = true

    const shown = evil ? star.bad : star.mesh
    star.mesh.count = star.bad.count = 0
    shown.count = star.beam.count = Math.min(16, game.stars.length)
    star.beam.material.uniforms.uBad.value = +evil
    game.stars.slice(0, 16).forEach((i, k) => {
      p.copy(tiles[i])
      s.setScalar(1)
      star.beam.setMatrixAt(k, m.compose(p, q.identity(), s))
      p.y += 2.1 + Math.sin(t * 2 + k) * 0.15
      if (evil) s.setScalar(1.05 + 0.08 * Math.sin(t * 8 + k))
      shown.setMatrixAt(k, m.compose(p, q.setFromAxisAngle(up, evil ? Math.sin(t * 1.5 + k) * 0.6 : t * 1.5 + k), s))
    })
    shown.instanceMatrix.needsUpdate = star.beam.instanceMatrix.needsUpdate = true

    // Fork: an arrow over each way out, the chosen one swells and the other bows out.
    const fork = scene.fork
    arrow.count = fork ? 2 : 0
    if (fork) {
      const picked = ui.panel?.kind === 'fork' ? ui.panel.index : -1
      const from = NEXT.findIndex((n) => fork.every((f) => n.includes(f)))
      fork.slice(0, 2).forEach((i, k) => {
        if (from < 0) return
        glide(from, i, 0.55, p)
        glide(from, i, 1, to)
        q.setFromAxisAngle(up, Math.atan2(to.x - p.x, to.z - p.z))
        Y.setFromAxisAngle(to.set(1, 0, 0), -0.12)
        const bump = 1 - (b % 1)
        p.y += 1.9
        p.addScaledVector(to.set(0, 0, 1).applyQuaternion(q), 0.5 + bump * 0.35)
        s.setScalar(picked < 0 ? 1.15 : picked === k ? 1.5 : 0.7)
        arrow.setMatrixAt(k, m.compose(p, q.multiply(Y), s))
        arrow.setColorAt(k, c.set(QUEST_AT[i] ? QUEST_COLOR[QUEST_AT[i]!.id] : '#ff4fb0'))
      })
      arrow.instanceMatrix.needsUpdate = arrow.instanceColor!.needsUpdate = true
    }
    board.mat.color.setScalar(Math.min(1.1, 0.35 + groove.lights.value * 0.75))
  })
</script>

<T is={road} />
<T is={tile.mesh} />
{#each piles as mesh}<T is={mesh} />{/each}
<T is={star.mesh} />
<T is={star.bad} />
<T is={star.beam} />
<T is={arrow} />
<T is={board.mesh} />
