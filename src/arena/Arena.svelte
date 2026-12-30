<script lang="ts">
  // The 3D games' own little world, parked far from the board so nothing has to be mounted when one starts.
  import { T, useTask, useThrelte } from '@threlte/core'
  import { HTML } from '@threlte/extras'
  import {
    AnimationMixer, BoxGeometry, Color, CylinderGeometry, Euler, Group, InstancedMesh, LoopOnce, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
    Quaternion, RingGeometry, SphereGeometry, Vector3, type AnimationAction,
  } from 'three'
  import { cloneModel } from '../scene/models'
  import { game, ui } from '../lib/state.svelte'
  import { sfx } from '../lib/audio'
  import { pads } from '../lib/phones.svelte'
  import { stage } from './index'
  import { hud } from './hud.svelte'
  import { COLORS, HALF, N, TILE, step, tileXZ, type World } from './sim'

  const AT = new Vector3(0, 0, 400)
  const { camera } = useThrelte()
  const root = new Group()
  root.position.copy(AT)
  root.visible = false

  const m4 = new Matrix4(), q = new Quaternion(), v = new Vector3(), s = new Vector3(), e = new Euler(), c = new Color(), white = new Color('#fff')
  const put = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, ry = 0, rx = 0) =>
    mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, 0)), s.set(sx, sy, sz)))
  const pool = (geo: ConstructorParameters<typeof InstancedMesh>[0], mat: MeshBasicMaterial | MeshStandardMaterial, n: number) => {
    const m = new InstancedMesh(geo, mat, n)
    m.frustumCulled = false
    for (let i = 0; i < n; i++) put(m, i, 0, -99, 0, 0.001), m.setColorAt(i, white)
    root.add(m)
    return m
  }
  const glow = (color = '#ffffff') => new MeshBasicMaterial({ color })
  const box = new BoxGeometry(1, 1, 1)
  const floor = pool(box, glow(), N * N)
  const sides = pool(box, new MeshStandardMaterial({ color: '#2a1838', roughness: 0.4, metalness: 0.5 }), N * N)
  const coins = pool(new CylinderGeometry(0.42, 0.42, 0.08, 20), new MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb020', emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.25 }), 40)
  const bombs = pool(new SphereGeometry(0.42, 16, 12), new MeshStandardMaterial({ color: '#1a1020', emissive: '#ff2040', emissiveIntensity: 0.12, roughness: 0.3 }), 41)
  const shades = pool(new CylinderGeometry(1, 1, 0.01, 20), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4 }), 60)
  const blocks = pool(box, new MeshStandardMaterial({ color: '#241433', roughness: 0.5 }), 40)
  const cones = pool(new CylinderGeometry(0.42, 0.42, 0.06, 20), glow(), 80)
  const hurdles = pool(box, glow('#ff2e7e'), 40)
  const eq = pool(box, glow(), 72)
  const sparks = pool(box, glow(), 160)
  const post = new Mesh(new CylinderGeometry(0.18, 0.5, 2.2, 12), new MeshStandardMaterial({ color: '#b9a8d8', metalness: 0.8, roughness: 0.25 }))
  post.position.y = 1.1
  const ball = new Mesh(new SphereGeometry(0.95, 18, 12), new MeshStandardMaterial({ color: '#ffffff', emissive: '#7a68a8', emissiveIntensity: 0.4, metalness: 0.9, roughness: 0.15, flatShading: true }))
  ball.position.y = 2.7
  const beams = ['#ff2e7e', '#2fd6e8'].map((color) => {
    const b = new Mesh(box, glow(color))
    b.scale.set(N * TILE * 1.42, 0.16, 0.16)
    b.position.y = 0.45
    return b
  })
  root.add(post, ball, ...beams)

  type Actor = { id: string; group: Group; ring: Mesh; mixer: AnimationMixer | null; idle?: AnimationAction; jump?: AnimationAction; win?: AnimationAction }
  let actors: Actor[] = []
  const ringGeo = new RingGeometry(0.5, 0.64, 28).rotateX(-Math.PI / 2)
  let tags = $state<{ id: string; name: string; color: string; group: Group }[]>([])
  const drop = new Float32Array(N * N)
  const bits = Array.from({ length: 160 }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, color: '#fff' }))
  let nextBit = 0
  const burst = (x: number, z: number, color: string, n: number, y = 0.6) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = 2 + Math.random() * 5
      Object.assign(bits[nextBit++ % bits.length], { life: 0.9, x, y, z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: 3 + Math.random() * 6, color })
    }
  }
  const who = (id: string) => game.players.find((p) => p.id === id)

  let shown: World | null = null
  function open(w: World) {
    drop.fill(0)
    actors = w.ps.map((p) => {
      const pl = who(p.id)!
      const group = new Group()
      const ring = new Mesh(ringGeo, glow(pl.color))
      const a: Actor = { id: p.id, group, ring, mixer: null }
      root.add(group, ring)
      cloneModel(pl.avatar).then(({ object, animations }) => {
        object.scale.multiplyScalar(1.55)
        group.add(object)
        a.mixer = new AnimationMixer(object)
        const act = (n: string) => { const k = animations.find((x) => x.name === n); return k && a.mixer!.clipAction(k) }
        a.idle = act('idle'), a.jump = act('jump'), a.win = act('emote-yes')
        a.idle?.play()
      })
      return a
    })
    tags = actors.map(({ id, group }) => ({ id, group, name: who(id)!.name, color: who(id)!.color }))
    root.visible = true
  }
  function close() {
    for (const a of actors) a.mixer?.stopAllAction(), root.remove(a.group, a.ring), (a.ring.material as MeshBasicMaterial).dispose()
    actors = []
    tags = []
    root.visible = false
  }

  const camPos = new Vector3(), camLook = new Vector3()
  let beat = 0, hudIn = 0
  useTask((delta) => {
    const w = stage.w
    if (w !== shown) {
      if (shown) close()
      if ((shown = w)) open(w!), camPos.set(0, 5, 26).add(AT), camLook.copy(AT)
    }
    if (!w) return
    const dt = Math.min(delta, 0.1)
    beat += dt * 2
    // Fixed small steps: a slow frame must not let anyone tunnel through a laser.
    for (let left = dt; left > 0.0001; left -= 1 / 60) step(w, Math.min(left, 1 / 60), (id) => pads[id])
    events(w)
    draw(w, dt)

    const p = ui.panel
    if ((hudIn -= dt) < 0 && p?.kind === 'arena') {
      hudIn = 0.1
      Object.assign(hud, { t: w.t, left: Math.max(0, w.dur - Math.max(0, w.t)), call: w.call, clock: w.clock, clockMax: w.clockMax, holder: w.game === 'bomb' ? (w.ps[w.call]?.id ?? '') : '', round: w.round })
      if (p.phase === 'intro' && w.t >= 0) (p.phase = 'play'), sfx.gong()
      if (p.phase !== 'done') {
        p.out = w.ps.filter((x) => !x.alive).map((x) => x.id)
        if (w.game === 'grab') for (const x of w.ps) p.scores[x.id] = x.score
      }
    }
    if (w.over) stage.end()

    // Wide during the game, close on the winner afterwards.
    const done = p?.kind === 'arena' && p.phase === 'done'
    const win = done ? actors.find((a) => !p.out.includes(a.id)) : null
    const wide = innerWidth / innerHeight < 1.7 ? 1.08 : 1
    if (win) camLook.lerp(v.copy(win.group.position).add(AT).setY(1), 0.06), camPos.lerp(v.copy(win.group.position).add(AT).add(s.set(0, 2.6, 6.5)), 0.05)
    else camLook.lerp(v.set(0, -0.6, 0.4).add(AT), 0.08), camPos.lerp(v.set(0, 15.5 * wide, 14.5 * wide).add(AT), 0.05)
    camera.current.position.copy(camPos)
    camera.current.lookAt(camLook)
  })

  function events(w: World) {
    for (const f of w.fx) {
      if (f.kind === 'out') burst(f.x, f.z, who(f.id!)?.color ?? '#fff', 26, 0), sfx.bad()
      else if (f.kind === 'coin') burst(f.x, f.z, '#ffd166', 6), sfx.note(Math.floor(Math.random() * 6))
      else if (f.kind === 'boom') burst(f.x, f.z, '#ff7a2f', 40), sfx.boom()
      else if (f.kind === 'bump') burst(f.x, f.z, '#ffffff', 5), sfx.dice()
      else if (f.kind === 'call') sfx.bell()
      else if (f.kind === 'pass') burst(f.x, f.z, '#ff2e7e', 10), sfx.whoosh()
      else if (f.kind === 'jump') {
        const a = actors.find((a) => a.id === f.id)
        a?.jump?.reset().setLoop(LoopOnce, 1).play()
      } else if (w.game === 'color') sfx.whoosh()
    }
    w.fx.length = 0
  }

  function draw(w: World, dt: number) {
    for (let i = 0; i < N * N; i++) {
      const [x, z] = tileXZ(i)
      const h = w.tiles[i]
      drop[i] = h > 0 ? drop[i] * Math.max(0, 1 - dt * 9) : Math.min(14, drop[i] + dt * (4 + drop[i] * 5))
      const y = -drop[i] - (h > 0 && h < 1 ? Math.random() * 0.07 : 0)
      const size = drop[i] > 13 ? 0.001 : TILE * 0.94
      if (w.game === 'color') c.set(COLORS[w.color[i]]).multiplyScalar(0.62)
      else if (w.game === 'derby') c.setHSL(0.76, 0.6, 0.16 + 0.16 * Math.max(0, Math.sin(z * 1.2 - w.t * (5.5 + Math.max(0, w.t) * 0.17) * 1.2)))
      else {
        // The dancefloor: rings of colour running outwards on the beat.
        const d = Math.hypot(x, z)
        c.setHSL((0.83 + 0.34 * Math.sin(d * 0.5 - beat * 0.7) * 0.5 + 0.02 * (i % 3)) % 1, 0.75, 0.2 + 0.13 * Math.max(0, Math.sin(d * 1.3 - beat * 3.1)) + ((i + Math.floor(i / N)) % 2) * 0.035)
      }
      if (h > 0 && h < 1) c.lerp(white, 0.75 * Math.abs(Math.sin(beat * 12)))
      floor.setColorAt(i, c)
      put(floor, i, x, y - 0.06, z, size, 0.12, size)
      put(sides, i, x, y - 0.42, z, size, 0.6, size)
    }
    let nc = 0, nb = 0, nk = 0, no = 0, nh = 0, ns = 0
    for (const it of w.items) {
      if (!it.live) continue
      if (it.kind === 'coin') put(coins, nc++, it.x, Math.max(0.55, it.y), it.z, 1, 1, 1, beat * 2, Math.PI / 2)
      else if (it.kind === 'bomb') put(bombs, nb++, it.x, it.y, it.z, 1)
      else if (it.kind === 'hurdle') put(hurdles, nh++, it.x, 0.32, it.z, it.w, 0.2, 0.2)
      else {
        put(blocks, nk++, it.x, 0.85, it.z, it.w, 1.7, 0.9)
        for (const k of [0.45, 1.2]) cones.setColorAt(no, c.set(k > 1 ? '#2fd6e8' : '#ff2e7e')), put(cones, no++, it.x, k, it.z + 0.46, k > 1 ? 0.7 : 1.1 + 0.12 * Math.sin(beat * 6.28), 1, k > 1 ? 0.7 : 1.1 + 0.12 * Math.sin(beat * 6.28), 0, Math.PI / 2)
      }
      if (it.kind === 'coin' || it.kind === 'bomb') put(shades, ns++, it.x, 0.012, it.z, 0.15 + 0.35 * Math.max(0, 1 - it.y / 9))
    }
    const done = w.over
    const podium = ui.panel?.kind === 'arena' && ui.panel.phase === 'done' ? ui.panel.out : [] // the winner's shot is theirs alone
    w.ps.forEach((p, i) => {
      const a = actors[i]
      if (!a) return
      const out = !p.alive && p.y < -4.9
      a.group.visible = !out && (p.alive || p.y < 0)
      if (!p.alive && p.y >= 0) a.group.visible = false // blown up or cut by a laser: only sparks are left
      a.ring.visible = p.alive && p.y > -0.2
      if (podium.includes(p.id)) a.group.visible = a.ring.visible = false
      a.group.position.set(p.x, p.y, p.z)
      a.ring.position.set(p.x, 0.03, p.z)
      const turn = Math.atan2(Math.sin(p.face - a.group.rotation.y), Math.cos(p.face - a.group.rotation.y))
      a.group.rotation.y += (done ? -a.group.rotation.y : turn) * Math.min(1, dt * 12)
      a.group.rotation.z = p.stun ? Math.sin(beat * 20) * 0.25 : 0
      a.group.rotation.x = Math.min(0.3, Math.hypot(p.vx, p.vz) * 0.03)
      if (done && p.alive) a.win?.play()
      a.mixer?.update(dt)
      if (a.ring.visible) put(shades, ns++, p.x, 0.014, p.z, Math.max(0.2, 0.42 - p.y * 0.1))
      if (w.game === 'bomb' && w.call === i && w.t >= 0 && !done) put(bombs, nb++, p.x, p.y + 2.5, p.z, 1 + 0.28 * Math.abs(Math.sin((w.clockMax - w.clock) ** 1.7 * 1.6)))
    })
    for (let i = nc; i < 40; i++) put(coins, i, 0, -99, 0, 0.001)
    for (let i = nb; i < 41; i++) put(bombs, i, 0, -99, 0, 0.001)
    for (let i = nk; i < 40; i++) put(blocks, i, 0, -99, 0, 0.001)
    for (let i = no; i < 80; i++) put(cones, i, 0, -99, 0, 0.001)
    for (let i = nh; i < 40; i++) put(hurdles, i, 0, -99, 0, 0.001)
    for (let i = ns; i < 60; i++) put(shades, i, 0, -99, 0, 0.001)

    // An equaliser all around, in the dark.
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, r = 15.5
      const h = 1 + 3.2 * Math.abs(Math.sin(i * 1.7 + beat * 2.2) * Math.sin(i * 0.6 - beat * 1.3))
      eq.setColorAt(i, c.setHSL((0.8 + 0.28 * Math.sin(a * 3 + beat * 0.3)) % 1, 0.8, 0.34))
      put(eq, i, Math.cos(a) * r, -3 + h / 2, Math.sin(a) * r, 0.8, h, 0.3, -a + Math.PI / 2)
    }
    bits.forEach((b, i) => {
      if (b.life > 0) (b.life -= dt), (b.vy -= 16 * dt), (b.x += b.vx * dt), (b.y += b.vy * dt), (b.z += b.vz * dt)
      sparks.setColorAt(i, c.set(b.color))
      put(sparks, i, b.x, b.y, b.z, Math.max(0.001, b.life * 0.2), Math.max(0.001, b.life * 0.2), 0.05, i, b.life * 9)
    })
    post.visible = ball.visible = w.game === 'laser'
    ball.rotation.y = beat * 0.5
    beams.forEach((b, k) => {
      b.visible = w.bars[k].on
      b.rotation.y = -w.bars[k].a
    })
    for (const m of [floor, sides, coins, bombs, shades, blocks, cones, hurdles, eq, sparks]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor && (m === floor || m === eq || m === sparks || m === cones)) m.instanceColor.needsUpdate = true
    }
  }
</script>

<T is={root}>
  {#each tags as t (t.id)}
    <T is={t.group}>
      {#if !(ui.panel?.kind === 'arena' && ui.panel.out.includes(t.id))}<HTML position={[0, 2.25, 0]} center zIndexRange={[20, 5]}><span class="tag" style="--c:{t.color}">{t.name}</span></HTML>{/if}
    </T>
  {/each}
</T>

<style>
  .tag {
    display: block;
    padding: 3px 12px;
    border-radius: var(--r-s);
    background: color-mix(in oklab, var(--c) 72%, transparent);
    border: 1px solid color-mix(in oklab, var(--c) 60%, #fff);
    color: #fff;
    font: 700 clamp(13px, 0.85vw, 18px) var(--label);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55);
    white-space: nowrap;
    pointer-events: none;
  }
</style>
