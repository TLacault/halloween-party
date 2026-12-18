import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { phoneRelay } from './relay.ts'

// Spotify goes through Brain Web's loopback proxy (it holds the token), see the spotify-control skill.
const brain = `http://localhost:${process.env.BRAIN_PORT ?? 3000}`

export default defineConfig({
  plugins: [svelte(), phoneRelay()],
  server: {
    port: 5173,
    proxy: { '/spotify': { target: brain, rewrite: () => '/api/spotify/proxy' } },
  },
  build: { rollupOptions: { input: { main: 'index.html', phone: 'phone.html' } } },
  worker: { format: 'es' },
})
