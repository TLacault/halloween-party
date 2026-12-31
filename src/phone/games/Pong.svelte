<script lang="ts">
  // A slingshot: pull the ball back, aim, let go. It lands on the table of the TV, which counts.
  import { onMount } from 'svelte'
  import { tx } from '../../lib/settings.svelte'
  import { buzz } from '../link.svelte'
  import { board, mix, palette, type Frame, type GameProps } from './board'

  let { q, start, progress, finish }: GameProps = $props()
  const P = palette()
  /** Ms before the next ball. The TV refuses faster ones. */
  const RELOAD = 1400
  let node: HTMLCanvasElement
  let pull: { id: number; x: number; y: number; dx: number; dy: number } | null = null
  let thrown = { at: -1e4, a: 0, p: 0 }
  const room = () => node.clientHeight * 0.42
  /** Straight ahead is 0, right is positive; full strength is the whole pull. */
  const aim = (dx: number, dy: number) => ({ a: Math.max(-1.2, Math.min(1.2, Math.atan2(-dx, Math.max(1, dy)))), p: Math.min(1, Math.hypot(dx, Math.max(0, dy)) / room()) })
  onMount(() => {
    node.addEventListener('pointerdown', (e) => {
      if (pull || performance.now() - thrown.at < RELOAD) return
      pull = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
      node.setPointerCapture(e.pointerId)
      buzz(8)
    })
    node.addEventListener('pointermove', (e) => pull?.id === e.pointerId && ((pull.dx = e.clientX - pull.x), (pull.dy = e.clientY - pull.y)))
    node.addEventListener('pointercancel', () => (pull = null))
    node.addEventListener('pointerup', (e) => {
      if (pull?.id !== e.pointerId) return
      const { a, p } = aim(pull.dx, pull.dy)
      pull = null
      if (p < 0.12) return // changed their mind
      thrown = { at: performance.now(), a, p }
      buzz(25)
      progress(Math.round((a / 1.2 + 1) * 500) * 1000 + Math.round(p * 999))
    })
  })
  const frame: Frame = (g, w, h) => {
    const now = performance.now(), x = w / 2, y = h * 0.42, r = Math.min(w, h) * 0.085
    const disc = (x: number, y: number, r: number, c: string) => (g.beginPath(), g.arc(x, y, Math.max(0, r), 0, 7), (g.fillStyle = c), g.fill())
    const fly = (now - thrown.at) / 380
    g.lineCap = g.lineJoin = 'round'
    if (pull) {
      const { a, p } = aim(pull.dx, pull.dy)
      const bx = x - Math.sin(a) * p * room(), by = y + Math.cos(a) * p * room()
      // The elastic, the ball, and where it goes.
      g.strokeStyle = P.dim, (g.lineWidth = 6)
      g.beginPath(), g.moveTo(x - w * 0.2, y), g.lineTo(bx, by), g.lineTo(x + w * 0.2, y), g.stroke()
      const l = h * 0.1 + p * h * 0.26, tx = x + Math.sin(a) * l, ty = y - Math.cos(a) * l
      g.strokeStyle = mix(P.blood, P.candy, p), (g.lineWidth = 9)
      g.setLineDash([2, 20]), g.beginPath(), g.moveTo(x, y), g.lineTo(tx, ty), g.stroke(), g.setLineDash([])
      g.save(), g.translate(tx, ty), g.rotate(a), g.beginPath(), g.moveTo(-15, 13), g.lineTo(0, -6), g.lineTo(15, 13), g.stroke(), g.restore()
      disc(bx, by, r, '#fff')
      g.font = `800 26px ${P.font}`, (g.textAlign = 'center'), (g.fillStyle = P.bone), g.fillText(`${Math.round(p * 100)} %`, bx, by + r + 34)
    } else {
      g.strokeStyle = P.dim, (g.lineWidth = 6)
      g.beginPath(), g.moveTo(x - w * 0.2, y), g.lineTo(x + w * 0.2, y), g.stroke()
      if (fly < 1) disc(x + Math.sin(thrown.a) * fly * h * 0.6, y - Math.cos(thrown.a) * fly * h * 0.6, r * (1 - fly * 0.6), '#fff')
      const back = Math.min(1, (now - thrown.at - 380) / (RELOAD - 380))
      if (back > 0) disc(x, y, r * back, back < 1 ? P.dim : '#fff')
      if (back >= 1) {
        g.strokeStyle = P.dim, (g.lineWidth = 5)
        const d = y + r + 26 + Math.sin(now / 220) * 6
        g.beginPath(), g.moveTo(x - 14, d), g.lineTo(x, d + 14), g.lineTo(x + 14, d), g.stroke()
      }
    }
    if (now - start >= q.duration) finish(0, tx('Time\'s up!', 'Terminé !'))
  }
</script>

<p class="note">{tx('Pull back, aim, let go', 'Tire vers toi, vise, lâche')}</p>
<canvas bind:this={node} use:board={frame}></canvas>
