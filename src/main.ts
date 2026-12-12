import { mount } from 'svelte'
import { HW } from './lib/theme' // first: sets the vocabulary before anything renders
import { applyHalloween } from './lib/content.halloween'
import App from './App.svelte'
import './app.css'

if (HW) applyHalloween()
mount(App, { target: document.getElementById('app')! })
