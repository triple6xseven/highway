// scripts/offline.mjs prepends VERSION and ASSETS after Vite emits the files.
const scope = self.registration.scope
const prefix = 'highway:' + scope + ':'
const cacheName = prefix + VERSION
const files = new Map(ASSETS.map(([path, integrity]) => [new URL(path, scope).href, integrity]))
const home = new URL('index.html', scope).href

function requestFor(url, signal) {
  return new Request(url, { cache: 'reload', integrity: files.get(url), signal })
}

async function repairCandidate() {
  const cache = await caches.open(cacheName)
  const missingFiles = async () => {
    const present = new Set((await cache.keys()).map(request => request.url))
    return [...files.keys()].filter(url => !present.has(url))
  }
  const missing = await missingFiles()
  if (!missing.length) return
  // An installed worker might have lost a member since install. Keep the
  // currently usable release if offline or if the host serves mixed bytes.
  // Bound repair within the menu's 12 s update acknowledgement window.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    await cache.addAll(missing.map(url => requestFor(url, controller.signal)))
    if ((await missingFiles()).length) throw new Error('Incomplete replacement cache')
  } finally { clearTimeout(timer) }
}

self.addEventListener('install', event => {
  // An incomplete or mixed deployment fails the whole transaction. Leave the
  // current worker in control until every tab running that version closes.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll(Array.from(files.keys(), url => requestFor(url)))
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
      const otherWindows = async () => {
        const tabs = await self.clients.matchAll({type:'window', includeUncontrolled:true})
        return tabs.some(tab => tab.id !== source.id && tab.url.startsWith(scope))
      }
      if (await otherWindows()) return reply.postMessage('other-windows')
      await repairCandidate()
      if (await otherWindows()) return reply.postMessage('other-windows')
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
