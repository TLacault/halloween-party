// Two buttons, A and B. Any remote works: the setup screen learns its keys, and the
// usual presenter/keyboard keys plus mouse clicks are always mapped too.
import { sfx } from './audio'
import { menu } from './settings.svelte'
import { secret } from './secret.svelte'

export type Btn = 'A' | 'B'

const DEFAULT_A = ['Space', 'Enter', 'ArrowRight', 'ArrowDown', 'PageDown', 'KeyA', 'MediaPlayPause', 'AudioVolumeUp']
const DEFAULT_B = ['ArrowLeft', 'ArrowUp', 'PageUp', 'KeyB', 'Backspace', 'AudioVolumeDown']
const KEY = 'midnight-crypt-keys'

let learned: { A?: string; B?: string } = {}
try {
  learned = JSON.parse(localStorage.getItem(KEY) ?? '{}')
} catch {}

let waiters: ((b: Btn) => void)[] = []
let learning: ((code: string) => void) | null = null
const listeners = new Set<(b: Btn) => void>()

export function press(b: Btn) {
  sfx.click(b)
  for (const l of listeners) l(b)
  const ws = waiters
  waiters = []
  ws.forEach((w) => w(b))
}

/** Resolves on the next press of either button. */
export const nextButton = () => new Promise<Btn>((r) => waiters.push(r))

/** Like nextButton but gives up after ms (resolves null). */
export function nextButtonOr(ms: number) {
  return new Promise<Btn | null>((r) => {
    const w = (b: Btn) => (clearTimeout(t), r(b))
    const t = setTimeout(() => ((waiters = waiters.filter((x) => x !== w)), r(null)), ms)
    waiters.push(w)
  })
}

export const onButton = (fn: (b: Btn) => void) => (listeners.add(fn), () => listeners.delete(fn))

export function learnKey(which: Btn) {
  return new Promise<string>((r) => {
    learning = (code) => {
      learning = null
      learned[which] = code
      try {
        localStorage.setItem(KEY, JSON.stringify(learned))
      } catch {}
      r(code)
    }
  })
}
export const learnedKeys = () => learned

function codeOf(e: KeyboardEvent) {
  return e.code || e.key
}

export function installInput() {
  window.addEventListener(
    'keydown',
    (e) => {
      const code = codeOf(e)
      if (learning) return e.preventDefault(), learning(code)
      // Hidden pairs panel. Not in any menu or help text on purpose.
      if (e.ctrlKey && e.shiftKey && code === 'KeyY') return e.preventDefault(), (secret.open = !secret.open)
      if (secret.open) {
        if (code === 'Escape' || e.key === 'Escape') e.preventDefault(), (secret.open = false)
        return
      }
      if (code === 'Escape' || e.key === 'Escape') return e.preventDefault(), (menu.open = !menu.open)
      const t = e.target as HTMLElement
      if (menu.open || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return
      if (e.repeat) return
      const btn: Btn | null =
        code === learned.A ? 'A' : code === learned.B ? 'B' : DEFAULT_A.includes(code) ? 'A' : DEFAULT_B.includes(code) ? 'B' : null
      if (btn) e.preventDefault(), press(btn)
    },
    { capture: true },
  )
  window.addEventListener('pointerdown', (e) => {
    if (menu.open || secret.open || (e.target as HTMLElement).closest('[data-ui]')) return
    if (e.button === 0) press('A')
    if (e.button === 2) press('B')
  })
  window.addEventListener('contextmenu', (e) => e.preventDefault())
}
