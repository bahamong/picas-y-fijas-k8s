// Relevo Nostr mínimo (NIP-01) para probar el modo en vivo sin salir a internet.
import { WebSocketServer } from 'ws'

const servidor = new WebSocketServer({ port: Number(process.argv[2] ?? 4180) })
const abiertas = new Map()

const encaja = (filtro, ev) =>
  Object.entries(filtro).every(([k, v]) => {
    if (k === 'kinds') return v.includes(ev.kind)
    if (k === 'authors') return v.includes(ev.pubkey)
    if (k === 'since') return ev.created_at >= v
    if (k[0] === '#') return ev.tags.some(([t, x]) => t === k.slice(1) && v.includes(x))
    return true
  })

servidor.on('connection', (s) => {
  abiertas.set(s, new Map())
  s.on('close', () => abiertas.delete(s))
  s.on('message', (m) => {
    const [tipo, a, ...resto] = JSON.parse(m)
    if (tipo === 'REQ') {
      abiertas.get(s).set(a, resto)
      s.send(JSON.stringify(['EOSE', a]))
    } else if (tipo === 'CLOSE') abiertas.get(s).delete(a)
    else if (tipo === 'EVENT') {
      s.send(JSON.stringify(['OK', a.id, true, '']))
      for (const [otro, subs] of abiertas)
        for (const [id, filtros] of subs) if (filtros.some((f) => encaja(f, a))) otro.send(JSON.stringify(['EVENT', id, a]))
    }
  })
})
