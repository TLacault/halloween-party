<script lang="ts">
  // A marble on a bar table: lean the phone to keep it on. The middle pays double. Gusts, elbows and a shrinking table.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import { board, mix, palette, type Frame, type GameProps } from './board'
  import { tableSize, troubles } from './logic'
  import { leaning } from './sensors'

  let { q, start, progress, finish }: GameProps = $props()
  const P = palette()
  const events = troubles(q.seed, q.duration)
  /** Table radii per second²: how hard a full lean pushes. The knobs to turn if it feels too easy or too hard. */
  const PUSH = 2.6, WIND = 0.95, KNOCK = 0.75, DRAG = 0.55, SLOPE = 0.28
  const HUB = 0.32
  /** What a fall costs: it lands you back in the middle, which pays. */
  const FALL = 25

  const ball = { x: 0.02, y: 0, vx: 0, vy: 0, fell: 0, spin: 0 }
  let score = 0, jolt = 0, size = 1
  const hit = new Set<object>()
  let node: HTMLCanvasElement
  let hand: ReturnType<typeof leaning>
  let note = $state('')
  onMount(() => {
    hand = leaning(node)
    progress(0)
  })

  const frame: Frame = (g, w, h, dt) => {
    if (!hand) return
    const t = performance.now() - start
    hand.read(dt)
    const { lean } = hand
    size += (tableSize(t / q.duration) - size) * Math.min(1, dt * 5)
    jolt = Math.max(0, jolt - dt * 2.5)
    const on = events.filter((e) => t >= e.at - e.warn && t < e.at + Math.max(e.ms, 200))
    // One leg is short: the table always leans a little, slowly changing its mind.
    const leg = t / 2600 + q.seed * 6
    let ax = lean.x * PUSH + Math.cos(leg) * SLOPE, ay = lean.y * PUSH + Math.sin(leg) * SLOPE
    for (const e of on) {
      if (t < e.at) continue
      if (e.kind === 'wind') (ax += Math.cos(e.a) * e.f * WIND), (ay += Math.sin(e.a) * e.f * WIND)
      else if (!hit.has(e)) (hit.add(e), (jolt = 1), buzz([50, 30, 50]), (ball.vx += Math.cos(e.a) * e.f * KNOCK), (ball.vy += Math.sin(e.a) * e.f * KNOCK))
    }
    if (ball.fell) {
      // Back in the middle after a second.
      if (t - ball.fell > 1000) Object.assign(ball, { x: 0, y: 0, vx: 0, vy: 0, fell: 0 })
    } else {
      const k = Math.exp(-DRAG * dt)
      ball.vx = (ball.vx + ax * dt) * k
      ball.vy = (ball.vy + ay * dt) * k
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
      const d = Math.hypot(ball.x, ball.y)
      if (d > size) (ball.fell = t), (score = Math.max(0, score - FALL)), buzz([120, 60, 120])
      else (score += dt * (d < HUB ? 20 : 10)), progress(Math.round(score))
    }
    note = ball.fell ? `−${FALL}` : on.length ? (on[0].kind === 'wind' ? tx('Wind!', 'Du vent !') : tx('Watch the elbow!', 'Attention au coude !')) : ''

    // The whole table leans with the phone.
    const R = Math.min(w * 0.46, h * 0.44)
    node.style.transform = `perspective(900px) rotateX(${-lean.y * 16}deg) rotateY(${lean.x * 16}deg)`
    g.translate(w / 2 + Math.sin(t / 18) * jolt * 9, h / 2 + Math.cos(t / 15) * jolt * 6)
    const disc = (x: number, y: number, r: number, c: string) => (g.beginPath(), g.arc(x, y, Math.max(0, r), 0, 7), (g.fillStyle = c), g.fill())
    disc(-lean.x * 8, 12 - lean.y * 8, R * size, 'rgba(0,0,0,0.45)')
    disc(0, 0, R * size, mix(P.hex, P.ink2, 0.38))
    // About to lose its edge: the part that goes blinks.
    const soon = tableSize((t + 900) / q.duration)
    if (soon < size - 0.05 && t % 240 < 130) (g.beginPath(), g.arc(0, 0, (R * (size + soon)) / 2, 0, 7), (g.strokeStyle = P.blood), (g.lineWidth = R * (size - soon)), g.stroke())
    g.beginPath(), g.arc(0, 0, R * size - 3, 0, 7), (g.strokeStyle = P.bone), (g.lineWidth = 5), g.stroke()
    disc(0, 0, R * HUB, mix(P.candy, P.ink2, 0.8))
    g.font = `800 ${R * 0.17}px ${P.font}`, (g.textAlign = 'center'), (g.textBaseline = 'middle'), (g.fillStyle = P.ink), g.fillText('×2', 0, 2)

    for (const e of on) {
      const live = t >= e.at
      g.save()
      g.rotate(e.a)
      g.strokeStyle = g.fillStyle = e.kind === 'wind' ? P.ecto : P.blood
      g.globalAlpha = live ? 1 : 0.35 + 0.65 * ((t % 300) / 300)
      g.lineWidth = 7, (g.lineCap = g.lineJoin = 'round')
      if (e.kind === 'wind')
        // Arrows pushing the way the wind blows, running once it is there.
        for (const [i, y] of [-0.5, 0, 0.5].entries()) {
          const x = (-0.75 + (live ? ((t / 500 + i * 0.3) % 1) * 1.2 : 0)) * R
          g.beginPath(), g.moveTo(x - R * 0.2, y * R), g.lineTo(x + R * 0.1, y * R), g.moveTo(x - R * 0.02, y * R - R * 0.1), g.lineTo(x + R * 0.1, y * R), g.lineTo(x - R * 0.02, y * R + R * 0.1), g.stroke()
        }
      else {
        const x = -R * (size + (live ? 0.05 : 0.28))
        g.beginPath(), g.moveTo(x + R * 0.12, 0), g.lineTo(x - R * 0.14, -R * 0.18), g.lineTo(x - R * 0.14, R * 0.18), g.closePath(), g.fill()
      }
      g.restore()
    }

    const drop = ball.fell ? Math.min(1, (t - ball.fell) / 450) : 0
    if (drop < 1) {
      const x = (ball.x + ball.vx * drop * 0.4) * R, y = (ball.y + ball.vy * drop * 0.4) * R, r = R * 0.11 * (1 - drop)
      disc(x + 5, y + 8, r, 'rgba(0,0,0,0.4)')
      disc(x, y, r, P.bone)
      disc(x + r * 0.12, y + r * 0.16, r * 0.86, '#fff')
      disc(x - r * 0.3, y - r * 0.35, r * 0.24, P.ecto)
    }
    if (t >= q.duration) finish(Math.round(score))
  }
</script>

<p class="note">{note}</p>
<canvas bind:this={node} use:board={frame}></canvas>
