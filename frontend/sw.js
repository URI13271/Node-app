const CACHE = 'majunggil-app-v1'
const SHELL = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/pages/home.js',
  '/js/api.js',
  '/js/mock.js',
  '/js/util.js',
  '/js/pwa.js',
  '/manifest.webmanifest',
  '/majunggil.svg',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('majunggil-') && key !== CACHE).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone())).catch(() => {})
      return response
    }).catch(async () => await caches.match(request, { ignoreSearch: true }) || await caches.match('/index.html')))
    return
  }

  event.respondWith(caches.match(request).then((cached) => {
    const refresh = fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone())).catch(() => {})
      return response
    })
    if (cached) {
      refresh.catch(() => {})
      return cached
    }
    return refresh
  }))
})
