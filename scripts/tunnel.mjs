// `pnpm party:https`: the party behind a free Cloudflare quick tunnel. The QR code becomes an https address, which phones
// need for their motion sensors (tilt, compass, safe), and it works from any network. No tunnel, no problem: normal Wi-Fi party.
import { spawn } from 'node:child_process'
import { preview } from 'vite'

const PORT = +(process.env.PORT ?? 5173)
const WAIT = +(process.env.TUNNEL_WAIT ?? 25) * 1000
const cf = spawn('cloudflared', ['tunnel', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] })
let log = ''
const url = await new Promise((done) => {
  cf.on('error', (e) => done(e.code === 'ENOENT' ? 'missing' : null))
  cf.on('close', () => done(null))
  setTimeout(done, WAIT, null)
  const read = (c) => {
    log = (log + c).slice(-4000)
    // Its own API address shows up in the error messages.
    const found = log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com(?=\s)/)
    if (found) done(found[0])
  }
  cf.stdout.on('data', read)
  cf.stderr.on('data', read) // always read, or its pipe fills up and it stalls
})
if (url === 'missing') {
  console.error('cloudflared is not installed: run `sudo pacman -S cloudflared`, or play over the Wi-Fi with `pnpm party`.')
  process.exit(1)
}

for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit())
process.on('exit', () => cf.kill())
if (url) {
  process.env.PHONE_URL = url
  cf.on('exit', () => console.error('\nThe tunnel is gone: phones on https are cut off. Restart `pnpm party:https`, the game is saved.'))
} else {
  cf.kill()
  console.error(`No tunnel, so this is a normal Wi-Fi party (tilt games fall back to touch). cloudflared said:\n${log.trim().split('\n').slice(-3).join('\n')}`)
}
const server = await preview({ preview: { port: PORT, host: '0.0.0.0', strictPort: true } })
server.printUrls()
console.log(`\n  TV: http://localhost:${PORT}\n  Phones: ${url ?? 'the QR code on the TV (same Wi-Fi)'}\n`)
