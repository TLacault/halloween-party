<script lang="ts">
  // Citrus thrown up in volleys: swipe through it, several in one go pay more. Never through a glass.
  import { onMount } from 'svelte'
  import { buzz } from '../link.svelte'
  import { board, mix, palette, type Frame, type GameProps } from './board'
  import { volleys, type Fruit } from './logic'

  let { q, start, progress, finish }: GameProps = $props()
  const P = palette()
  const SKIN = { lemon: '#ffd84a', lime: '#7ddc4a', orange: '#ff9a3d', glass: '#dff3ff' }
  /** Board widths per second², and a fruit's radius in widths. */
  const PULL = 1.45, SIZE = 0.095
  const TALL = 1.45

  const list = volleys(q.seed, q.duration)
  const cut = new Map<Fruit, { at: number; a: number; x: number; y: number }>()
  let trail: { x: number; y: number; at: number }[] = []
  let words: { x: number; y: number; at: number; text: string; c: string }[] = []
  let score = 0, combo = 0, lastCut = 0, hurt = -1e4
  let size = { k: 1, ox: 0, oy: 0 }
  const now = () => performance.now() - start
  onMount(() => progress(0))

  const spot = (f: Fruit, t: number) => {
    const s = (t - f.at) / 1000
    return { x: f.x + f.vx * s, y: TALL + SIZE - f.vy * s + (PULL / 2) * s * s }
  }

  function swipe(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const t = now()
    const b = { x: (e.clientX - r.x - size.ox) / size.k, y: (e.clientY - r.y - size.oy) / size.k, at: t }
    const a = trail.at(-1)
    trail.push(b)
    if (!a || t - a.at > 200) return
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy
    if (len < 1e-5) return
    if (t - lastCut > 350) combo = 0
    for (const f of list) {
      if (t < f.at || cut.has(f)) continue
      const p = spot(f, t)
      const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len))
      if (Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y) > SIZE * 1.15) continue
      cut.set(f, { at: t, a: Math.atan2(dy, dx), ...p })
      if (f.kind === 'glass') {
        score = Math.max(0, score - 3), combo = 0, hurt = t
        words.push({ ...p, at: t, text: '−3', c: P.blood })
        buzz(160)
      } else {
        score++, combo++, lastCut = t
        if (combo === 3) score += 3
        words.push({ ...p, at: t, text: combo === 3 ? '+4 !' : '+1', c: SKIN[f.kind] })
        buzz(combo === 3 ? [12, 20, 25] : 10)
      }
      progress(score)
    }
  }

  function citrus(g: CanvasRenderingContext2D, R: number, c: string, half?: boolean) {
    const arc = (r: number, fill: string) => (g.beginPath(), g.arc(0, 0, r, 0, half ? Math.PI : 7), (g.fillStyle = fill), g.fill())
    arc(R, c)
    if (!half) return arc(R * 0.82, mix('#ffffff', c, 0.12))
    // The inside, once it is cut: white pith and its wedges.
    arc(R * 0.86, '#fff6dc')
    for (let i = 0; i < 4; i++) {
      g.beginPath(), g.moveTo(0, R * 0.05), g.arc(0, 0, R * 0.74, (i * Math.PI) / 4 + 0.07, ((i + 1) * Math.PI) / 4 - 0.07), g.closePath()
      g.fillStyle = c, g.fill()
    }
  }
  function glass(g: CanvasRenderingContext2D, R: number) {
    g.lineWidth = R * 0.12, g.lineJoin = g.lineCap = 'round', g.strokeStyle = SKIN.glass
    g.beginPath(), g.moveTo(-R * 0.72, -R * 0.4), g.lineTo(R * 0.72, -R * 0.4), g.lineTo(0, R * 0.35), g.closePath(), (g.fillStyle = P.blood), g.fill()
    g.beginPath(), g.moveTo(-R * 0.95, -R * 0.7), g.lineTo(R * 0.95, -R * 0.7), g.lineTo(0, R * 0.35), g.closePath(), g.moveTo(0, R * 0.35), g.lineTo(0, R), g.moveTo(-R * 0.45, R), g.lineTo(R * 0.45, R), g.stroke()
  }

  const frame: Frame = (g, w, h) => {
    const t = now()
    const k = Math.min(w, h / TALL)
    size = { k, ox: (w - k) / 2, oy: h - k * TALL }
    const jolt = Math.max(0, 1 - (t - hurt) / 350)
    if (jolt) (g.fillStyle = P.blood), (g.globalAlpha = jolt * 0.35), g.fillRect(0, 0, w, h), (g.globalAlpha = 1)
    g.translate(size.ox + Math.sin(t / 14) * jolt * 10, size.oy)
    const R = SIZE * k
    for (const f of list) {
      if (t < f.at || t > f.at + 4000) continue
      const c = cut.get(f)
      const s = (t - f.at) / 1000
      if (!c) {
        const p = spot(f, t)
        g.save(), g.translate(p.x * k, p.y * k), g.rotate(f.spin * s * (f.kind === 'glass' ? 0.25 : 1))
        f.kind === 'glass' ? glass(g, R * 1.1) : citrus(g, R, SKIN[f.kind])
        g.restore()
        continue
      }
      // Two halves (or splinters) fall off the blade.
      const u = (t - c.at) / 1000
      if (u > 1.4) continue
      for (const side of [0, 1]) {
        const away = (side ? -1 : 1) * u * 0.35
        g.save()
        g.translate((c.x + f.vx * u - Math.sin(c.a) * away) * k, (c.y + Math.cos(c.a) * away + PULL * 0.6 * u * u) * k)
        g.rotate(c.a + side * Math.PI + away * 3)
        if (f.kind === 'glass') for (const x of [-0.6, 0, 0.6]) g.beginPath(), g.moveTo(x * R, 0), g.lineTo((x + 0.35) * R, R * 0.2), g.lineTo((x + 0.1) * R, R * 0.75), g.closePath(), (g.fillStyle = SKIN.glass), g.fill()
        else citrus(g, R, SKIN[f.kind], true)
        g.restore()
      }
    }
    // The blade: a tapering stroke behind the finger.
    trail = trail.filter((p) => t - p.at < 130)
    g.lineCap = 'round', g.strokeStyle = P.bone
    trail.slice(1).forEach((p, i) => (g.beginPath(), g.moveTo(trail[i].x * k, trail[i].y * k), g.lineTo(p.x * k, p.y * k), (g.lineWidth = 2 + (8 * (i + 1)) / trail.length), g.stroke()))
    words = words.filter((p) => t - p.at < 650)
    g.textAlign = 'center'
    for (const p of words) {
      const a = (t - p.at) / 650
      g.globalAlpha = 1 - a * a
      g.font = `800 ${k * (p.text === '+1' ? 0.065 : 0.12)}px ${P.font}`, (g.fillStyle = p.c), g.fillText(p.text, p.x * k, (p.y - SIZE - a * 0.12) * k)
      g.globalAlpha = 1
    }
    if (t >= q.duration) finish(score)
  }
</script>

<!-- A finger cuts while it touches, a mouse as it goes by. -->
<canvas use:board={frame} onpointerdown={(e) => ((trail = []), (combo = 0), swipe(e))} onpointermove={swipe}></canvas>
