// Minimal Nostr relay (NIP-01) to test live mode without going out to the internet.
import { WebSocketServer } from 'ws'

const server = new WebSocketServer({ port: Number(process.argv[2] ?? 4180) })
const clients = new Map()

const matches = (filter, event) =>
  Object.entries(filter).every(([k, v]) => {
    if (k === 'kinds') return v.includes(event.kind)
    if (k === 'authors') return v.includes(event.pubkey)
    if (k === 'since') return event.created_at >= v
    if (k[0] === '#') return event.tags.some(([t, x]) => t === k.slice(1) && v.includes(x))
    return true
  })

server.on('connection', (socket) => {
  clients.set(socket, new Map())
  socket.on('close', () => clients.delete(socket))
  socket.on('message', (m) => {
    const [type, a, ...rest] = JSON.parse(m)
    if (type === 'REQ') {
      clients.get(socket).set(a, rest)
      socket.send(JSON.stringify(['EOSE', a]))
    } else if (type === 'CLOSE') clients.get(socket).delete(a)
    else if (type === 'EVENT') {
      socket.send(JSON.stringify(['OK', a.id, true, '']))
      for (const [client, subscriptions] of clients)
        for (const [id, filters] of subscriptions) if (filters.some((f) => matches(f, a))) client.send(JSON.stringify(['EVENT', id, a]))
    }
  })
})
