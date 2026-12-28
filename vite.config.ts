import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { phoneRelay } from './relay.ts'

// Spotify goes through Brain Web's loopback proxy (it holds the token), see the spotify-control skill.
const brain = `http://localhost:${process.env.BRAIN_PORT ?? 3000}`

// PHONE_URL: see relay.ts.
const tunnel = process.env.PHONE_URL ? [new URL(process.env.PHONE_URL).hostname] : []

export default defineConfig({
  plugins: [svelte(), phoneRelay()],
  server: {
    port: 5173,
    allowedHosts: tunnel,
    proxy: { '/spotify': { target: brain, rewrite: () => '/api/spotify/proxy' } },
  },
  preview: { port: 5173, allowedHosts: tunnel }, // `pnpm party`; same port as dev, so the save and settings are the same
  build: { target: ['es2020', 'safari15', 'chrome90', 'firefox90'], rollupOptions: { input: { main: 'index.html', phone: 'phone.html' } } },
})
