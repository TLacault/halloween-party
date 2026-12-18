import { mount } from 'svelte'
import '../lib/theme' // first: the theme's vocabulary and colours, as the game last told this phone
import Phone from './Phone.svelte'
import '../app.css'
import './phone.css'

mount(Phone, { target: document.getElementById('app')! })
