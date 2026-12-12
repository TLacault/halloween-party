// Everything the host can tweak from the Escape menu. Persisted per browser.
export type Lang = 'fr' | 'en'
export type Gfx = 'low' | 'medium' | 'high'
export type Theme = 'xmas' | 'halloween'

const KEY = 'midnight-crypt-settings'
const defaults = {
  lang: 'fr' as Lang,
  theme: 'xmas' as Theme, // fixed for the page's life: changing it reloads (see theme.ts)
  master: 0.8,
  sfx: 0.8,
  ambient: 0.6,
  voice: 0.8,
  voiceOn: true,
  voiceFx: false, // the creepy sub-octave double; off = clear voice
  readCards: true, // the narrator reads every card and the action to do
  moods: true, // events switch the Spotify playlist
  gfx: 'medium' as Gfx,
  fps: 30, // 0 = uncapped. 30 is plenty for a board game and keeps laptops cool
}

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { ...defaults }
  }
}

export const settings = $state(load())
export const menu = $state({ open: false })

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {}
}

/** A string in both languages: [english, french]. */
export type Tx = string | readonly [string, string]
/** The theme's vocabulary (theme.ts), applied to every displayed string. Christmas is the source language. */
let skin = (s: string) => s
export const setSkin = (f: (s: string) => string) => (skin = f)
export const tr = (t: Tx) => skin(typeof t === 'string' ? t : t[settings.lang === 'fr' ? 1 : 0])
export const tx = (en: string, fr: string) => skin(settings.lang === 'fr' ? fr : en)
