// One game, several skins. The rules, cards and code are written for Christmas; a theme swaps the
// words and icons of every displayed string, the card decks that don't translate (content.halloween.ts),
// and the scene's props and colours. The theme is fixed for the page's life: changing it reloads.
import { settings, persist, setSkin, type Theme } from './settings.svelte'
import { TILE_INFO, useMap } from './rules'
import { HALLOWEEN, NEWYEAR, skinFor } from './skins'

export const THEME: Theme = settings.theme
export const HW = THEME === 'halloween'
export const DISCO = THEME === 'disco'
useMap(DISCO ? 'disco' : 'classic')

export function setTheme(t: Theme) {
  if (t === THEME) return
  settings.theme = t
  persist()
  location.reload()
}

export const THEMES: { id: Theme; icon: string; name: [string, string] }[] = [
  { id: 'disco', icon: '🪩', name: ['New Year 80s', 'Nouvel An 80'] },
  { id: 'xmas', icon: '🎄', name: ['Christmas', 'Noël'] },
  { id: 'halloween', icon: '🎃', name: ['Halloween', 'Halloween'] },
]

/** Icons the UI shows directly (not through a translated string). */
export const I = DISCO
  ? { gift: '🎁', star: '⭐', ride: '🚗', coal: '💣', shield: '🕶️', back: '🪩' }
  : HW
  ? { gift: '🍬', star: '🎃', ride: '⚰️', coal: '🪨', shield: '🧄', back: '💀' }
  : { gift: '🎁', star: '⭐', ride: '🛷', coal: '🪨', shield: '🧦', back: '🎄' }

if (HW || DISCO) {
  const skin = skinFor(HW ? HALLOWEEN : NEWYEAR)
  setSkin(skin)
  for (const t of Object.values(TILE_INFO)) t.icon = skin(t.icon)
  document.documentElement.dataset.theme = THEME
}
document.title = DISCO ? 'La Dernière Danse' : HW ? 'La Crypte de Minuit' : 'Le Traîneau de Minuit'
