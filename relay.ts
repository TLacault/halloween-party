// The phone relay: a dumb post office inside the Vite server. The game (the "host" tab on the
// laptop) is the only brain; phones send it what they tap and it sends each phone what to show.
// Phones connect to /ws?id=<their id>, the host to /ws with no id.
import type { Plugin } from 'vite'
import type { Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { WebSocketServer, type WebSocket } from 'ws'

/** The address phones on the same Wi-Fi can reach. Home networks first, docker/VPN bridges last. */
function lanIp() {
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address)
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 3 : 2)
  return ips.sort((a, b) => rank(a) - rank(b))[0] ?? 'localhost'
}

function attach(http: Server | null, use: (path: string, fn: (req: any, res: any) => void) => void) {
  use('/api/lan', (_req, res) => {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ ip: lanIp() }))
  })
  if (!http) return
  const wss = new WebSocketServer({ noServer: true })
  let host: WebSocket | null = null
  const phones = new Map<string, WebSocket>()
  const toHost = (o: object) => host?.readyState === 1 && host.send(JSON.stringify(o))

  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://x')
    if (url.pathname !== '/ws') return // Vite's own HMR socket
    wss.handleUpgrade(req, socket, head, (ws) => {
      const id = url.searchParams.get('id')?.slice(0, 64)
      if (!id) {
        // One game per server: a second screen can't take over a running game (it waits and retries).
        if (host?.readyState === 1) return ws.close(4000, 'busy')
        host = ws
        for (const pid of phones.keys()) toHost({ from: pid, t: 'hello' })
        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(String(raw))
            const to = msg.to === '*' ? [...phones.values()] : [phones.get(msg.to)]
            for (const p of to) if (p?.readyState === 1) p.send(String(raw))
          } catch {}
        })
        return
      }
      phones.get(id)?.close()
      phones.set(id, ws)
      toHost({ from: id, t: 'hello' })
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
