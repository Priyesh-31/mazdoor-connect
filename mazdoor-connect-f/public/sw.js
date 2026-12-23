const CACHE = 'mazdoor-connect-__VERSION__'
const APP_SHELL = '__PRECACHE__'
const ASSETS = Array.isArray(APP_SHELL) ? APP_SHELL : []
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('mazdoor-connect-') && key !== CACHE).map(key => caches.delete(key)))))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/')) return
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html'))))
  } else if (ASSETS.includes(url.pathname)) {
    // These are public build assets only. Preview/CDN Vary: Origin headers must
    // not make module requests miss entries installed without an Origin header.
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.pathname, { ignoreVary: true })) || fetch(event.request)))
  }
})

