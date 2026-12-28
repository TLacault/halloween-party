import { mount } from 'svelte'
import '../app.css'
import './phone.css'
import { settings } from '../lib/settings.svelte'
import { firstView, startLink } from './link.svelte'

// The theme is fixed for a page's life (see theme.ts) and the game decides it: ask first, then load the rest.
// No reload and nothing to remember, so a phone that blocks storage gets the right theme too.
window.boot.loaded = true
startLink()
firstView.then(async (v) => {
  window.boot.linked = true
  settings.theme = v.theme
  settings.lang = v.lang
  await import('../lib/theme')
  const { default: Phone } = await import('./Phone.svelte')
  mount(Phone, { target: document.getElementById('app')! })
  window.boot.done()
})
