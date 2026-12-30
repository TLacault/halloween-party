import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { phoneRelay } from './relay.ts'

// PHONE_URL: see relay.ts.
const tunnel = process.env.PHONE_URL ? [new URL(process.env.PHONE_URL).hostname] : []

export default defineConfig({
  plugins: [svelte(), phoneRelay()],
  server: {
    port: 5173,
    allowedHosts: tunnel,
  },
  preview: { port: 5173, allowedHosts: tunnel }, // `pnpm party`; same port as dev, so the save and settings are the same
  build: { target: ['es2020', 'safari15', 'chrome90', 'firefox90'], rollupOptions: { input: { main: 'index.html', phone: 'phone.html', admin: 'admin.html' } } },
})
