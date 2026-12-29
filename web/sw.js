// Service worker: lets the game work offline. The build fills in the version and the list of files.
const CACHE = 'pyf-__VERSION__'
const FILES = ['__FILES__']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pyf-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// The page is requested from the network to get new versions; if it does not answer soon, the saved one is used.
async function page(request) {
  const saved = await caches.match('./')
  if (!saved) return fetch(request)
  const network = fetch(request).then((r) => (r.ok ? r : saved))
  const wait = new Promise((done) => setTimeout(() => done(saved), 2500))
  return Promise.race([network, wait]).catch(() => saved)
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request))
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((r) => r ?? fetch(e.request)))
})
