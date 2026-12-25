// Solo gli strumenti pubblici usano questa cache. Il kill-switch della vecchia PWA resta nella directory superiore.
const cacheName = 'pumplog-strumenti-v5'
const files = [
  'calcolo-massimale/', 'timer-recupero/', 'offline.js', '../style.css', '../prova.js', '../statistiche.js',
  '../assets/guide/massimale-percentuali.webp',
  '../assets/archivo.woff2', '../assets/icon.png', '../assets/icon-96.png',
  '../assets/favicon-16.png', '../assets/favicon-32.png', '../assets/apple-touch-icon.png'
].map(path => new URL(path, self.registration.scope).href)

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const vecchie = (await caches.keys()).filter(name => name.startsWith('pumplog-strumenti-') && name !== cacheName)
    await Promise.all(vecchie.map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    url.search = ''
    url.pathname = url.pathname.replace(/\/index\.html$/, '/')
  }
  const key = url.href
  if (!files.includes(key)) return
  event.respondWith((async () => {
    try {
      const response = await fetch(request)
      if (response.ok && request.url === key) {
        try {
          const cache = await caches.open(cacheName)
          await cache.put(key, response.clone())
        } catch { /* La risposta di rete resta utilizzabile se lo spazio offline è esaurito. */ }
      }
      return response
    } catch (error) {
      const saved = await caches.match(key, { cacheName })
      if (saved) return saved
      throw error
    }
  })())
})
