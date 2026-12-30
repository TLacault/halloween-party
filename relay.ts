// The phone relay: a dumb post office inside the Vite server. The game (the "host" tab on the
// laptop) is the only brain; phones send it what they tap and it sends each phone what to show.
// Phones connect to /ws?id=<their id> (&admin=1 from /admin.html), the host to /ws with no id.
import type { Plugin } from 'vite'
import type { Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { WebSocketServer, type WebSocket } from 'ws'

/** The addresses phones on the same Wi-Fi can reach, best first. Docker bridges and VPNs come last, whatever their range. */
function lanIps() {
  const rank = ([name, ip]: [string, string]) =>
    (/^(docker|br-|veth|virbr|vmnet|vbox|tailscale|tun|tap|wg|zt|utun)/i.test(name) ? 10 : 0) + (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 3 : 2)
  return Object.entries(networkInterfaces())
    .flatMap(([name, list]) => (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i): [string, string] => [name, i.address]))
    .sort((a, b) => rank(a) - rank(b))
    .map(([, ip]) => ip)
}

const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]+/g, ' ')

function attach(http: Server | null, use: (path: string, fn: (req: any, res: any) => void) => void) {
  // `url`: set PHONE_URL=https://… when phones come in through a tunnel (another network, or a phone that refuses plain http).
  use('/api/lan', (_req, res) => {
    const ips = lanIps()
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ ip: ips[0] ?? 'localhost', ips, url: process.env.PHONE_URL }))
  })
  // A phone that can't start says why (phone.html): printed here, in the terminal of the game.
  use('/api/oops', (req, res) => {
    let body = ''
    req.on('data', (c: Buffer) => body.length < 2000 && (body += c))
    req.on('end', () => {
      console.log(`\n[phone ${clean(req.socket.remoteAddress ?? '?')}] ${clean(body).slice(0, 2000)}`)
      res.statusCode = 204
      res.end()
    })
  })
  if (!http) return
  const wss = new WebSocketServer({ noServer: true })
  let host: WebSocket | null = null
  const phones = new Map<string, WebSocket>()
  const admins = new Set<string>() // phones on /admin.html
  const toHost = (o: object) => host?.readyState === 1 && host.send(JSON.stringify(o))

  // A locked phone vanishes without a word: drop the silent ones so the game knows they are gone.
  const alive = new WeakSet<WebSocket>()
  setInterval(() => {
    for (const ws of wss.clients) alive.delete(ws) ? ws.ping() : ws.terminate()
  }, 10000).unref()
  wss.on('connection', (ws) => (alive.add(ws), ws.on('pong', () => alive.add(ws)), ws.on('error', () => {})))

  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://x')
    if (url.pathname !== '/ws') return // Vite's own HMR socket
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req)
      const id = url.searchParams.get('id')?.slice(0, 64)
      const admin = url.searchParams.has('admin')
      if (!id) {
        // One game per server: a second screen can't take over a running game (it waits and retries).
        if (host?.readyState === 1) return ws.close(4000, 'busy')
        host = ws
        for (const pid of phones.keys()) toHost({ from: pid, t: 'hello', admin: admins.has(pid) })
        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(String(raw))
            const to = msg.to === '*' ? [...phones.values()] : [phones.get(msg.to)]
            for (const p of to) if (p?.readyState === 1) p.send(String(raw))
          } catch {}
        })
        return
      }
      phones.get(id)?.close(4001, 'elsewhere') // the same player on a newer page: the old one must not fight back
      phones.set(id, ws)
      admin ? admins.add(id) : admins.delete(id)
      toHost({ from: id, t: 'hello', admin })
      ws.on('message', (raw) => {
        try {
          toHost({ ...JSON.parse(String(raw)), from: id })
        } catch {}
      })
      ws.on('close', () => {
        if (phones.get(id) !== ws) return
        phones.delete(id)
        toHost({ from: id, t: 'bye' })
      })
    })
  })
}

export const phoneRelay = (): Plugin => ({
  name: 'phone-relay',
  configureServer: (s) => attach(s.httpServer as Server | null, (p, fn) => s.middlewares.use(p, fn)),
  configurePreviewServer: (s) => attach(s.httpServer as Server, (p, fn) => s.middlewares.use(p, fn)),
})
