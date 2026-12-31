// The canvas the action games are drawn on, and what every game component is given.
import type { Ask } from '../../lib/protocol'

export type GameProps = {
  q: Extract<Ask, { kind: 'game' }>
  /** When the game went live, on performance.now()'s clock. */
  start: number
  /** Shown above the game and sent to the big screen. */
  progress: (v: number, label?: string) => void
  finish: (v: number | string, label?: string) => void
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
/** The theme's colours, for a canvas. */
export const palette = () => ({ ink: css('ink'), ink2: css('ink-2'), bone: css('bone'), dim: css('bone-dim'), candy: css('candy'), blood: css('blood'), hex: css('hex'), slime: css('slime'), ecto: css('ecto'), font: css('ui') })
/** `k` of `a` in `b` (#rrggbb): older phones have no color-mix() on a canvas. */
export const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')

export type Frame = (g: CanvasRenderingContext2D, w: number, h: number, dt: number) => void
/** `use:board={frame}`: calls `frame` for every frame with a clean canvas, in CSS pixels. */
export function board(node: HTMLCanvasElement, frame: Frame) {
  const g = node.getContext('2d')!
  let raf = 0
  let last = performance.now()
  const loop = () => {
    raf = requestAnimationFrame(loop)
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const w = node.clientWidth, h = node.clientHeight, k = Math.min(3, devicePixelRatio || 1)
    if (node.width !== Math.round(w * k) || node.height !== Math.round(h * k)) (node.width = Math.round(w * k)), (node.height = Math.round(h * k))
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, w, h)
    frame(g, w, h, dt)
  }
  loop()
  return { destroy: () => cancelAnimationFrame(raf) }
}
