// The phone's line to the game: one websocket, reopened whenever it drops (screen lock, Wi-Fi blip).
// The phone keeps a stable id, so the game recognises it when it comes back.
import type { FromPhone, ToPhone, View } from '../lib/protocol'
import { settings, persist } from '../lib/settings.svelte'

// ?as=2 gives a tab its own identity, to play several "phones" from one browser while testing.
const slot = new URLSearchParams(location.search).get('as') ?? ''
const ID = `midnight-phone-id${slot}`
const PROFILE = `midnight-phone-profile${slot}`

// crypto.randomUUID only exists on https, and phones reach the game over plain http.
export const id: string =
  localStorage.getItem(ID) ?? (localStorage.setItem(ID, Math.random().toString(36).slice(2) + Date.now().toString(36)), localStorage.getItem(ID)!)

export const link = $state({ view: null as View | null, portraits: {} as Record<string, string>, connected: false })

export type Profile = { name: string; avatar: string; color: string }
export const profile = (): Profile | null => {
  try {
    return JSON.parse(localStorage.getItem(PROFILE) ?? 'null')
  } catch {
    return null
  }
}
export const saveProfile = (p: Profile) => localStorage.setItem(PROFILE, JSON.stringify(p))

let ws: WebSocket | null = null
let retry = 0

export function send(msg: FromPhone) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg))
}

function connect() {
  clearTimeout(retry)
  if (ws && ws.readyState <= 1) return
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?id=${encodeURIComponent(id)}`)
  ws.onopen = () => (link.connected = true)
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data) as ToPhone
    if (m.t === 'portraits') link.portraits = m.map
    else if (m.t === 'view') {
      // The theme is fixed for a page's life (see theme.ts): follow the game's, once.
      if (m.view.theme !== settings.theme) {
        settings.theme = m.view.theme
        persist()
        return location.reload()
      }
      settings.lang = m.view.lang
      link.view = m.view
    }
  }
  ws.onclose = () => {
    link.connected = false
    retry = setTimeout(connect, 800) as unknown as number
  }
}

export function startLink() {
  connect()
  // Back from a locked screen: reconnect right away instead of waiting for the retry.
  document.addEventListener('visibilitychange', () => !document.hidden && connect())
}

export const buzz = (p: number | number[]) => navigator.vibrate?.(p)
