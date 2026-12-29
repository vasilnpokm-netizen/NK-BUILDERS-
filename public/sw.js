// NK BUILDERS service worker.
// Keeps a copy of the app shell so the app opens without a network.
// Firestore data is kept by Firestore itself; this worker never caches API calls.

const CACHE = 'nk-builders-v4'
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/brand/nk-primary-color.png',
  '/icons/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
]

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return cache.add(url).catch(function () { /* one missing file must not stop the install */ })
      }))
    })
  )
  // The new worker waits until the page asks for it (the "Update available" prompt).
})

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE }).map(function (k) { return caches.delete(k) }))
    }).then(function () { return self.clients.claim() })
  )
})

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', function (event) {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Never touch the Firestore or Auth endpoints.
  if (url.pathname.indexOf('/google.firestore') >= 0 || url.pathname.indexOf('/identitytoolkit') >= 0) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        const copy = response.clone()
        caches.open(CACHE).then(function (cache) { cache.put('/index.html', copy) })
        return response
      }).catch(function () {
        return caches.match('/index.html').then(function (hit) { return hit || caches.match('/') })
      })
    )
    return
  }

  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit
      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE).then(function (cache) { cache.put(request, copy) })
        }
        return response
      }).catch(function () { return hit })
    })
  )
})
