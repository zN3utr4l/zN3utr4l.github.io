const cacheName = 'carburo-strumenti-v2'
const root = new URL('../', self.location.href)
const files = [
  'strumenti/', 'strumenti/costo-carburante-viaggio/', 'strumenti/convertitore-consumi/', 'strumenti/confronto-carburanti/',
  'strumenti/calcoli.js', 'assets/numeri.js', 'style.css', 'assets/inter.woff2', 'assets/fredoka.woff2', 'assets/carburo.png'
].map(path => new URL(path, root).href)
const medie = new URL('prezzi/medie.json', root).href
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  await cache.addAll(files)
  try { await cache.add(medie) } catch { /* Il prezzo può essere inserito a mano. */ }
  await self.skipWaiting()
})()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith('carburo-strumenti-') && name !== cacheName) await caches.delete(name)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  url.search = ''
  url.hash = ''
  if (event.request.method !== 'GET' || (!files.includes(url.href) && url.href !== medie)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    try {
      const response = await fetch(event.request)
      if (response.ok) await cache.put(url.href, response.clone())
      return response
    } catch (error) {
      const saved = await cache.match(url.href)
      if (saved) return saved
      throw error
    }
  })())
})
