<script lang="ts">
  // Numbered dots to hit in order, when their ring closes on them. Now and then a chase: the next one shows up when
  // you hit the last. Drawn on a canvas; the pattern comes from the seed, the same for everyone.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import { board, mix, palette, type Frame, type GameProps } from './board'
  import { DOT, TALL, dots, type Dot } from './logic'

  let { q, start, progress, finish }: GameProps = $props()
  const { list, rush } = dots(q.seed)
  const P = palette()
  const HUES = [P.candy, P.ecto, P.slime, P.hex]

  /** The ring takes this long to close; shorter as it speeds up. */
  const lead = (d: Dot) => 1050 - 250 * (d.at / q.duration)
  /** Finger tolerance around a dot, in radii. How late a hit may be, in ms (early: it only shakes). */
  const REACH = 1.35, LATE = 300, EARLY = 380

  type State = { got: number | null; at: number; shake: number; held: number }
  const st = new Map<Dot, State>(list.map((d) => [d, { got: null, at: 0, shake: 0, held: 0 }]))
  const step = rush.map(() => ({ i: 0, born: 0 }))
  let score = 0, combo = 0
  let hold: { d: Dot; id: number } | null = null
  const finger = { x: 0, y: 0 }
  let fx: { x: number; y: number; at: number; c: string; text: string }[] = []
  let size = { w: 1, h: 1, k: 1, ox: 0, oy: 0 }
  const now = () => performance.now() - start

  function win(x: number, y: number, n: number, text: string, c: string) {
    if (n > 0) (combo++, (score += n + Math.min(combo, 20) * 2), buzz(combo % 10 ? 9 : [12, 30, 12]))
    else (combo = 0), (score = Math.max(0, score + n)), buzz(90)
    fx.push({ x, y, at: now(), c, text })
    progress(score)
  }
  const near = (p: { x: number; y: number }) => Math.hypot(p.x - finger.x, p.y - finger.y) < DOT * REACH

  function press(id: number) {
    const t = now()
    const k = rush.findIndex((r) => t >= r.at && t < r.end)
    if (k >= 0) {
      const p = rush[k].pts[step[k].i]
      if (!near(p)) return
      step[k] = { i: step[k].i + 1, born: t }
      return win(p.x, p.y, 50, '', P.candy)
    }
    const up = list.filter((d) => st.get(d)!.got === null && t >= d.at - lead(d) && d !== hold?.d)
    const bad = up.find((d) => d.kind === 'bad' && near(d))
    const first = up.find((d) => d.kind !== 'bad')
    if (first && near(first)) {
      const off = t - first.at
      if (off < -EARLY) return void (st.get(first)!.shake = t)
      const s = st.get(first)!
      const [n, text] = Math.abs(off) < 90 ? [100, tx('Perfect', 'Parfait')] : Math.abs(off) < 180 ? [60, tx('Good', 'Bien')] : [30, off < 0 ? tx('Early', 'Trop tôt') : tx('Late', 'Trop tard')]
      if (first.kind === 'hold') (hold = { d: first, id }), (s.at = t), (s.held = n)
      else (s.got = n), (s.at = t)
      return win(first.x, first.y, n, text, HUES[first.g % 4])
    }
    if (bad) return (st.get(bad)!.got = 0), win(bad.x, bad.y, -100, '−100', P.blood)
    const wrong = up.find(near)
    if (wrong) (st.get(wrong)!.shake = t), buzz(30) // not its turn
  }
  /** Where the head of a hold is, 0 to 1 along its path. */
  const along = (d: Dot, t: number) => Math.min(1, Math.max(0, (t - d.at) / d.ms!))
  const head = (d: Dot, t: number) => ({ x: d.x + (d.to!.x - d.x) * along(d, t), y: d.y + (d.to!.y - d.y) * along(d, t) })
  function drop(t: number) {
    if (!hold) return
    const s = st.get(hold.d)!
    const done = along(hold.d, t) > 0.85
    s.got = done ? 100 : 0
    s.at = t
    const p = head(hold.d, t)
    hold = null
    win(p.x, p.y, done ? 100 : 0, done ? tx('Held!', 'Tenu !') : tx('Dropped', 'Lâché'), done ? P.slime : P.blood)
  }

  const place = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    finger.x = (e.clientX - r.x - size.ox) / size.k
    finger.y = (e.clientY - r.y - size.oy) / size.k
  }

  const frame: Frame = (g, w, h) => {
    const t = now()
    const k = Math.min(w, h / TALL)
    size = { w, h, k, ox: (w - k) / 2, oy: (h - k * TALL) / 2 }
    if (hold && (along(hold.d, t) >= 1 || Math.hypot(head(hold.d, t).x - finger.x, head(hold.d, t).y - finger.y) > DOT * 2.4)) drop(t)
    for (const d of list) {
      const s = st.get(d)!
      if (s.got !== null || d === hold?.d || t < d.at + LATE) continue
      s.got = 0
      s.at = t
      if (d.kind !== 'bad') win(d.x, d.y, 0, tx('Missed', 'Raté'), P.blood)
    }
    g.translate(size.ox, size.oy)
    const R = DOT * k
    const disc = (p: { x: number; y: number }, r: number, c: string) => (g.beginPath(), g.arc(p.x * k, p.y * k, r, 0, 7), (g.fillStyle = c), g.fill())
    const ring = (p: { x: number; y: number }, r: number, c: string, lw: number) => (g.beginPath(), g.arc(p.x * k, p.y * k, r, 0, 7), (g.strokeStyle = c), (g.lineWidth = lw), g.stroke())
    const word = (s: string, x: number, y: number, px: number, c: string) => ((g.font = `800 ${px}px ${P.font}`), (g.textAlign = 'center'), (g.textBaseline = 'middle'), (g.fillStyle = c), g.fillText(s, x, y))
    const up = list.filter((d) => (st.get(d)!.got === null || d === hold?.d) && t >= d.at - lead(d))

    // The way from each dot to the next one.
    const path = up.filter((d) => d.kind !== 'bad')
    g.setLineDash([2, 10])
    g.lineCap = 'round'
    path.slice(1).forEach((d, i) => {
      const a = path[i].to ?? path[i]
      g.beginPath(), g.moveTo(a.x * k, a.y * k), g.lineTo(d.x * k, d.y * k)
      g.strokeStyle = P.dim, g.globalAlpha = 0.5, g.lineWidth = 3, g.stroke()
    })
    g.setLineDash([])

    for (const d of [...up].reverse()) {
      const s = st.get(d)!
      const c = d.kind === 'bad' ? P.blood : HUES[d.g % 4]
      const age = t - (d.at - lead(d))
      const jolt = t - s.shake < 220 && s.shake ? Math.sin((t - s.shake) / 14) * 7 : 0
      g.save()
      g.translate(jolt, 0)
      g.globalAlpha = Math.min(1, age / 200)
      if (d.kind === 'hold') {
        g.beginPath(), g.moveTo(d.x * k, d.y * k), g.lineTo(d.to!.x * k, d.to!.y * k)
        g.lineCap = 'round', g.strokeStyle = c, g.lineWidth = R * 2, g.globalAlpha *= 0.32, g.stroke()
        g.globalAlpha = Math.min(1, age / 200)
        ring(d.to!, R - 2, c, 3)
      }
      const p = d === hold?.d ? head(d, t) : d
      const first = path[0] === d
      if (d.kind === 'bad') {
        disc(p, R * 0.9, P.ink2)
        ring(p, R * 0.9, c, 5)
        const x = R * 0.32
        g.beginPath(), g.moveTo(p.x * k - x, p.y * k - x), g.lineTo(p.x * k + x, p.y * k + x), g.moveTo(p.x * k + x, p.y * k - x), g.lineTo(p.x * k - x, p.y * k + x), (g.lineWidth = 7), g.stroke()
      } else {
        disc(p, R, first ? c : mix(c, P.ink2, 0.45))
        ring(p, R - 2, P.bone, 4)
        word(String(d.n), p.x * k, p.y * k + 1, R * 0.85, first ? P.ink : P.bone)
        if (d !== hold?.d) ring(p, R * (1 + 1.7 * Math.max(0, (d.at - t) / lead(d))), c, 5)
        else ring(p, R * 1.35, P.bone, 5)
      }
      g.restore()
    }

    const c = rush.findIndex((r) => t >= r.at - 900 && t < r.end)
    if (c >= 0) {
      const r = rush[c]
      if (t < r.at) word(tx('Go go go!', 'À fond !'), k / 2, (k * TALL) / 2, k * 0.12, P.candy)
      else {
        const p = r.pts[step[c].i]
        const pop = Math.min(1, (t - Math.max(r.at, step[c].born)) / 90)
        disc(p, R * (0.6 + 0.4 * pop), P.candy)
        ring(p, R * (0.6 + 0.4 * pop) - 2, P.bone, 4)
        word(String(step[c].i + 1), p.x * k, p.y * k + 1, R * 0.85, P.ink)
        g.fillStyle = P.candy
        g.fillRect(0, k * TALL - 6, k * (1 - (t - r.at) / (r.end - r.at)), 6)
      }
    }

    fx = fx.filter((f) => t - f.at < 520)
    for (const f of fx) {
      const a = (t - f.at) / 520
      g.globalAlpha = 1 - a
      ring(f, R * (1 + a * 0.9), f.c, 6 * (1 - a) + 1)
      if (f.text) word(f.text, f.x * k, f.y * k - R * (0.2 + a * 0.6), k * 0.055, P.bone)
      g.globalAlpha = 1
    }
    if (combo > 2) word(`×${combo}`, k / 2, k * 0.05, k * 0.07, P.dim)
    if (t >= q.duration) finish(score)
  }

  // A mouse aims, a key hits: X, C or space.
  const key = (e: KeyboardEvent) => !e.repeat && ['KeyX', 'KeyC', 'Space'].includes(e.code) && press(-1)
  onMount(() => progress(0))
</script>

<svelte:window onkeydown={key} onkeyup={() => hold?.id === -1 && drop(now())} />
<canvas
  use:board={frame}
  onpointerdown={(e) => (place(e), press(e.pointerId))}
  onpointermove={(e) => (!hold || hold.id === e.pointerId || hold.id === -1) && place(e)}
  onpointerup={(e) => hold?.id === e.pointerId && drop(now())}
  onpointercancel={(e) => hold?.id === e.pointerId && drop(now())}
></canvas>
