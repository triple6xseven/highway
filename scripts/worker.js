// scripts/offline.mjs prepends VERSION and ASSETS after Vite emits the files.
const scope = self.registration.scope
const prefix = 'highway:' + scope + ':'
const cacheName = prefix + VERSION
const files = new Map(ASSETS.map(([path, integrity]) => [new URL(path, scope).href, integrity]))
const home = new URL('index.html', scope).href

function requestFor(url) {
  return new Request(url, { cache: 'reload', integrity: files.get(url) })
}

self.addEventListener('install', event => {
  // An incomplete or mixed deployment fails the whole transaction. Leave the
  // current worker in control until every tab running that version closes.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll(Array.from(files.keys(), requestFor))
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
  })())
})

// Keep every other open Highway session on its own assets. Closing other
// game windows is required before opting in; never take over just on install.
self.addEventListener('message', event => {
  if (event.data?.type !== 'highway.activate-update' || !event.ports?.[0]) return
  const source = event.source, reply = event.ports[0]
  if (source?.type !== 'window' || !source.url.startsWith(scope)) return
  event.waitUntil((async () => {
    try {
      const tabs = await self.clients.matchAll({type:'window', includeUncontrolled:true})
      if (tabs.some(tab => tab.id !== source.id && tab.url.startsWith(scope))) {
        reply.postMessage('other-windows')
        return
      }
      await self.skipWaiting()
    } catch { reply.postMessage('failed') }
    finally { reply.close() }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    const old = names.filter(name => name.startsWith(prefix) && name !== cacheName)
    await Promise.all(old.map(name => caches.delete(name)))
  })())
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  url.hash = ''
  const key = url.href === scope ? home : url.href
  if (!files.has(key)) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const hit = await cache.match(key)
    if (hit) return hit
    // Recover an evicted entry only if it still matches this release.
    const response = await fetch(requestFor(key))
    if (response.ok) await cache.put(key, response.clone()).catch(() => {})
    return response
  })())
})
