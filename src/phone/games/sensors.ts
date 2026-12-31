// How the phone is held, with a finger or the keys when it can't tell (plain http, a refusal, a laptop): every game is
// playable both ways, and both end up as the same numbers.
import { held as facing, wrap, type Pose } from './logic'

type Permission = { requestPermission?: () => Promise<string> }
const api = () => (typeof DeviceOrientationEvent === 'undefined' ? undefined : (DeviceOrientationEvent as unknown as Permission))
const motion = () => (typeof DeviceMotionEvent === 'undefined' ? undefined : (DeviceMotionEvent as unknown as Permission))
const RAD = Math.PI / 180

/** In degrees. `pitch`: top edge up. `roll`: right edge down. `turn`: where the phone points, clockwise, from an unknown north. */
const pose = { pitch: 0, roll: 0, turn: 0, on: false, as: null as Pose | null }
/** The phone really reports how it is held (it answers within a second, or never). */
export const sensed = () => pose.on

function read(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return // a laptop answers once, with nothing
  const a = (e.alpha ?? 0) * RAD, b = e.beta * RAD, g = e.gamma * RAD
  pose.pitch = Math.atan2(Math.sin(b), Math.cos(b) * Math.cos(g)) / RAD
  pose.roll = Math.asin(Math.cos(b) * Math.sin(g)) / RAD
  pose.as = facing(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)) ?? pose.as // where the sky is
  // Its top edge when flat plus its back when upright, so the direction holds however it is held.
  const x = -Math.sin(a) * Math.cos(b) - Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g)
  const y = Math.cos(a) * Math.cos(b) - Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g)
  pose.turn = wrap(Math.atan2(x, y) / RAD)
  pose.on = true
}

/** Which way up it is held, the last clear answer. */
export const holding = () => pose.as

/** Listens for as long as a game that needs it is up. */
export function listen() {
  addEventListener('deviceorientation', read)
  return () => removeEventListener('deviceorientation', read)
}

let asked = false
/** iOS wants a permission, given inside a tap. */
export const locked = () => !asked && !pose.on && !!api()?.requestPermission
export function unlock() {
  if (!locked()) return
  asked = true
  motion()?.requestPermission?.().catch(() => {}) // same tap, same question
  api()!.requestPermission!().catch(() => (asked = false))
}

const held = new Set<string>()
if (typeof window !== 'undefined') {
  addEventListener('keydown', (e) => held.add(e.code))
  addEventListener('keyup', (e) => held.delete(e.code))
  addEventListener('blur', () => held.clear())
}
const axis = (minus: string[], plus: string[]) => +plus.some((k) => held.has(k)) - +minus.some((k) => held.has(k))
/** Arrows, ZQSD or WASD. y is up. */
const keys = () => ({ x: axis(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']), y: axis(['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW']) })

/** Tilt at which the push is at its strongest, in degrees. Lower = more nervous. */
const FULL = 20
/** Leaning the phone, or dragging a finger anywhere on `node`. -1..1 each way, y down the screen. */
export function leaning(node: HTMLElement) {
  let zero: { pitch: number; roll: number } | null = null
  let from: { id: number; x: number; y: number } | null = null
  const drag = { x: 0, y: 0 }
  const lean = { x: 0, y: 0 }
  node.addEventListener('pointerdown', (e) => {
    from = { id: e.pointerId, x: e.clientX, y: e.clientY }
    node.setPointerCapture(e.pointerId)
  })
  node.addEventListener('pointermove', (e) => from?.id === e.pointerId && ((drag.x = (e.clientX - from.x) / 70), (drag.y = (e.clientY - from.y) / 70)))
  for (const k of ['pointerup', 'pointercancel']) node.addEventListener(k, () => ((from = null), (drag.x = drag.y = 0)))
  return {
    lean,
    /** Once a frame. */
    read(dt: number) {
      let { x, y } = drag
      if (sensed()) {
        zero ??= { pitch: pose.pitch, roll: pose.roll } // however you hold it when the game starts is flat
        const dx = pose.roll - zero.roll, dy = pose.pitch - zero.pitch
        const s = ((screen.orientation?.angle ?? 0) * Math.PI) / 180 // turned sideways: the screen's axes, not the phone's
        x = (dx * Math.cos(s) + dy * Math.sin(s)) / FULL
        y = (dy * Math.cos(s) - dx * Math.sin(s)) / FULL
      } else {
        const k = keys()
        if (k.x || k.y) (x = k.x), (y = -k.y)
      }
      const d = Math.max(1, Math.hypot(x, y))
      const ease = Math.min(1, dt * 14)
      lean.x += (x / d - lean.x) * ease
      lean.y += (y / d - lean.y) * ease
    },
  }
}

/** Turning the phone flat on the table, or dragging around the middle of `node`. `at` is in degrees, clockwise.
 *  `grip`: the finger puts the needle where it touches, instead of turning it from there. */
export function turning(node: HTMLElement, grip = false) {
  const t = { at: 0 }
  let last: number | null = null
  let finger: number | null = null
  const angle = (e: PointerEvent) => {
    const r = node.getBoundingClientRect()
    return Math.atan2(e.clientX - r.x - r.width / 2, -(e.clientY - r.y - r.height / 2)) / RAD
  }
  const by = (d: number) => (t.at += wrap(d + 180) - 180)
  node.addEventListener('pointerdown', (e) => {
    finger = angle(e)
    node.setPointerCapture(e.pointerId)
    if (grip && !sensed()) t.at = finger
  })
  node.addEventListener('pointermove', (e) => {
    if (finger === null || (grip && sensed())) return
    const a = angle(e)
    by(a - finger)
    finger = a
  })
  for (const k of ['pointerup', 'pointercancel']) node.addEventListener(k, () => (finger = null))
  return {
    t,
    read(dt: number) {
      if (sensed()) {
        if (last !== null) by(pose.turn - last)
        last = pose.turn
      }
      t.at += keys().x * dt * 90
    },
  }
}

/** Counts shakes for as long as it listens. `on()` once the phone has shown it can feel them. */
export function shaking(hit: () => void) {
  let on = false, armed = true, last = 0
  const feel = (e: DeviceMotionEvent) => {
    const a = e.acceleration?.x != null ? e.acceleration : null
    const g = e.accelerationIncludingGravity
    if (!a && g?.x == null) return // a laptop
    on = true
    const f = a ? Math.hypot(a.x!, a.y!, a.z!) : Math.abs(Math.hypot(g!.x!, g!.y!, g!.z!) - 9.8)
    if (f < 7) armed = true
    // One per swing: a phone shaken hard gives about eight a second.
    if (f > 15 && armed && e.timeStamp - last > 110) (armed = false), (last = e.timeStamp), hit()
  }
  addEventListener('devicemotion', feel)
  return { on: () => on, stop: () => removeEventListener('devicemotion', feel) }
}

/** How far the phone turns to cross the screen, in degrees. Lower = more nervous. */
const ACROSS = 46, DOWN = 28
/** Pointing the phone at the TV, or `node` as a trackpad. `at` is on the screen, 0..1 from its top left corner.
 *  Where it points when it starts is the middle; past an edge, the edge follows, so it never gets lost. */
export function pointing(node: HTMLElement) {
  const at = { x: 0.5, y: 0.5 }
  let last: { pitch: number; turn: number } | null = null
  let from: { id: number; x: number; y: number } | null = null
  const by = (x: number, y: number) => ((at.x = Math.min(1, Math.max(0, at.x + x))), (at.y = Math.min(1, Math.max(0, at.y + y))))
  node.addEventListener('pointerdown', (e) => ((from = { id: e.pointerId, x: e.clientX, y: e.clientY }), node.setPointerCapture(e.pointerId)))
  node.addEventListener('pointermove', (e) => {
    if (from?.id !== e.pointerId) return
    if (!sensed()) by(((e.clientX - from.x) / node.clientWidth) * 1.4, ((e.clientY - from.y) / node.clientHeight) * 1.4)
    from = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  for (const k of ['pointerup', 'pointercancel']) node.addEventListener(k, () => (from = null))
  return {
    at,
    centre: () => (at.x = at.y = 0.5),
    read(dt: number) {
      if (sensed()) {
        if (last) by((wrap(pose.turn - last.turn + 180) - 180) / ACROSS, (last.pitch - pose.pitch) / DOWN)
        last = { pitch: pose.pitch, turn: pose.turn }
      } else {
        const k = keys()
        by(k.x * dt * 0.7, -k.y * dt * 0.9)
      }
    },
  }
}
