const scope = self.registration.scope
const prefix = 'solitaire:' + scope + ':'
const cacheName = prefix + '__BUILD__'
const assets = new Set(__FILES__.map(file => new URL(file, scope).href))

self.addEventListener('install', event => {
  // One atomic cache fill. An incomplete download leaves the previous version active.
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    // Ask the server for changes, but do not download the same files twice.
    Array.from(assets, url => new Request(url, { cache: 'no-cache' }))
  )))
})

self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName)
    await Promise.all(old.map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  url.search = ''
  const resource = request.mode === 'navigate' ? scope : url.href
  if (!assets.has(resource)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(resource) ?? fetch(request)
  })())
})
