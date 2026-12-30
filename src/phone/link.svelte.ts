// The phone's line to the game: one websocket, reopened whenever it drops (screen lock, Wi-Fi blip).
// The phone keeps a stable id, so the game recognises it when it comes back.
import type { FromPhone, ToPhone, View } from '../lib/protocol'
import { settings } from '../lib/settings.svelte'

declare global {
  interface Window {
    /** The plain-HTML first screen (phone.html). */
    boot: { linked: boolean; loaded?: boolean; done: () => void; oops: (why: string) => void }
  }
}

// Storage throws when cookies are blocked and forgets in some private tabs. The tab's own name survives a reload anyway.
const memory = (): Record<string, string> => {
  try {
    return JSON.parse(window.name || '{}') ?? {}
  } catch {
    return {}
  }
}
const load = (k: string): string | null => {
  try {
    const v = localStorage.getItem(k)
    if (v) return v
  } catch {}
  return memory()[k] ?? null
}
const save = (k: string, v: string) => {
  window.name = JSON.stringify({ ...memory(), [k]: v })
  try {
    localStorage.setItem(k, v)
  } catch {}
}

/** /admin.html is this same page, for whoever runs the evening. */
export const ADMIN = location.pathname.endsWith('/admin.html')

// ?as=2 gives a tab its own identity, to play several "phones" from one browser while testing.
const slot = new URLSearchParams(location.search).get('as') ?? ''
const ID = `midnight-phone-id${slot}`
const PROFILE = `midnight-phone-profile${slot}`

// crypto.randomUUID only exists on https, and phones reach the game over plain http.
let id = load(ID) ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
save(ID, id)

export const link = $state({ view: null as View | null, portraits: {} as Record<string, string>, connected: false, elsewhere: false })

export type Profile = { name: string; avatar: string; color: string }
export const profile = (): Profile | null => {
  try {
    return JSON.parse(load(PROFILE) ?? 'null')
  } catch {
    return null
  }
}
export const saveProfile = (p: Profile) => save(PROFILE, JSON.stringify(p))

let gotView: (v: View) => void
export const firstView = new Promise<View>((r) => (gotView = r))

let ws: WebSocket | null = null
let retry = 0
let tries = 0
let lastAnswer: Extract<FromPhone, { t: 'answer' }> | null = null

export function send(msg: FromPhone) {
  if (msg.t === 'answer') lastAnswer = msg
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg))
}

function connect() {
  clearTimeout(retry)
  const old = ws
  const me = (ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?id=${encodeURIComponent(id)}${ADMIN ? '&admin=1' : ''}`))
  old?.close()
  let fresh = true
  // iOS can leave a socket "connecting" for a minute while it asks for the local network permission.
  const stuck = setTimeout(() => me.close(), 7000)
  me.onopen = () => {
    clearTimeout(stuck)
    if (ws !== me) return
    tries = 0
    link.connected = true
    link.elsewhere = false
  }
  me.onmessage = (e) => {
    if (ws !== me) return
    const m = JSON.parse(e.data) as ToPhone
    if (m.t === 'portraits') link.portraits = m.map
    else if (m.t === 'view') {
      // The host switched theme: the first view after a reload sets it, so this happens once per switch.
      if (link.view && m.view.theme !== settings.theme) return location.reload()
      settings.lang = m.view.lang
      link.view = m.view
      gotView(m.view)
      // The line was down when the answer left: the game is still asking, so say it again.
      if (fresh && lastAnswer && m.view.prompt?.id === lastAnswer.q) send(lastAnswer)
      fresh = false
    }
  }
  me.onclose = (e) => {
    clearTimeout(stuck)
    if (ws !== me) return
    link.connected = false
    if (e.code === 4001) return (link.elsewhere = true), undefined
    retry = setTimeout(connect, Math.min(5000, 400 * 2 ** tries++)) as unknown as number
  }
}

/** Back here: this tab plays again, not the other one. */
export const takeBack = () => connect()

/** Continue as a player whose phone is gone. */
export function become(player: string) {
  save(ID, (id = player))
  connect()
}

export function startLink() {
  connect()
  // Back from a locked screen or the app switcher: iOS may have killed the socket without telling, so take a new one.
  let left = 0
  const back = () => {
    if (link.elsewhere) return
    if (ws?.readyState !== 1 || Date.now() - left > 3000) (tries = 0), connect()
    left = Date.now()
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? (left = Date.now()) : back()))
  addEventListener('pageshow', (e) => e.persisted && back())
  addEventListener('online', back)
}

export const buzz = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p)
  } catch {}
}
