import { mount } from 'svelte'
import { DISCO, HW } from './lib/theme' // first: sets the vocabulary before anything renders
import { applyHalloween } from './lib/content.halloween'
import { applyDisco } from './lib/content.disco'
import App from './App.svelte'
import './app.css'

if (HW) applyHalloween()
else if (DISCO) applyDisco()
mount(App, { target: document.getElementById('app')! })
