// Service worker: permite jugar sin conexión. La compilación completa la versión y la lista de archivos.
const CAJA = 'pyf-__VERSION__'
const ARCHIVOS = ['__ARCHIVOS__']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CAJA).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('pyf-') && k !== CAJA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// La página se pide a la red para recibir versiones nuevas; si no responde pronto, se usa la guardada.
async function pagina(pedido) {
  const guardada = await caches.match('./')
  if (!guardada) return fetch(pedido)
  const red = fetch(pedido).then((r) => (r.ok ? r : guardada))
  const espera = new Promise((listo) => setTimeout(() => listo(guardada), 2500))
  return Promise.race([red, espera]).catch(() => guardada)
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') return e.respondWith(pagina(e.request))
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((r) => r ?? fetch(e.request)))
})
