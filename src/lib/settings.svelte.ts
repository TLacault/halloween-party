// Everything the host can tweak from the Escape menu. Persisted per browser.
export type Lang = 'fr' | 'en'
export type Gfx = 'low' | 'medium' | 'high'
export type Theme = 'disco' | 'xmas' | 'halloween'

const KEY = 'midnight-crypt-settings'
const THEMES: Theme[] = ['disco', 'xmas', 'halloween']
const defaults = {
  lang: 'fr' as Lang,
  theme: 'disco' as Theme, // fixed for the page's life: changing it reloads (see theme.ts)
  master: 0.8,
  sfx: 0.8,
  ambient: 0.6,
  tutorial: true, // the guided tour before the first round
  moods: true, // events switch the Spotify playlist
  gfx: 'medium' as Gfx,
  edition: 2,
  fps: 30, // 0 = uncapped. 30 is plenty for a board game and keeps laptops cool
}

function load() {
  try {
    const s = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    // Settings from before the New Year update: everyone starts on the new theme once.
    if (s.edition !== 2 || !THEMES.includes(s.theme)) Object.assign(s, { edition: 2, theme: 'disco' })
    return s as typeof defaults
  } catch {
    // Private tabs may block storage: play with the defaults.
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
