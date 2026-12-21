// scripts/offline.mjs prepends the exact packaged manifest and legacy input.
const scope = self.registration.scope
const prefix = 'highway:' + scope + ':'
const cacheName = prefix + VERSION
// Keep release metadata out of the byte-verified asset caches.
const stateCache = 'highway-release-state:' + scope
const stateURL = new URL('.offline-owner/', scope).href
const files = new Map(ASSETS.map(([path, integrity]) => [new URL(path, scope).href, integrity]))
const home = new URL('index.html', scope).href
const inventory = [...files.keys()]
const buildName = name => typeof name === 'string' && name.startsWith(prefix) && /^[a-f0-9]{20}$/.test(name.slice(prefix.length))
const stamp = name => name.slice(prefix.length)
const encoder = new TextEncoder()
let serving, navigation = Promise.resolve()
const pendingFallback = new Map()
const clientSettleMs = 3000
let anonymousUntil = 0
const pinKey = id => 'pin/' + VERSION + '/' + id

function requestFor(url, signal, cache = 'reload') {
  return new Request(url, { cache, integrity: files.get(url), signal })
}

async function metadata(key) {
  try { return await (await caches.match(stateURL + key, { cacheName: stateCache }))?.json() }
  catch { return null }
}

async function remember(key, value) {
  await (await caches.open(stateCache)).put(stateURL + key, new Response(JSON.stringify(value)))
}

async function contents(name) {
  if (!buildName(name) || !(await caches.has(name))) return null
  return new Set((await (await caches.open(name)).keys()).map(request => request.url))
}

function complete(present, urls) {
  return present && urls.includes(home) && urls.every(url =>
    typeof url === 'string' && url.startsWith(scope) && present.has(url))
}

async function repairCandidate() {
  const cache = await caches.open(cacheName)
  const missingFiles = async () => {
    const present = new Set((await cache.keys()).map(request => request.url))
    return inventory.filter(url => !present.has(url))
  }
  const missing = await missingFiles()
  if (!missing.length) return
  // Bound repair within the menu's 12 s update acknowledgement window.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    await cache.addAll(missing.map(url => requestFor(url, controller.signal)))
    if ((await missingFiles()).length) throw Error('Incomplete replacement cache')
  } finally { clearTimeout(timer) }
}

// A pre-latch release has no stored inventory. The old release id attests
// the whole original manifest, not just its HTML. Reconstruct the manifest
// from Cache Storage once and verify it using the frozen legacy producer.
async function legacyInventory(name, present) {
  if (!present?.has(home)) return null
  const items = []
  for (const url of present) {
    if (!url.startsWith(scope)) return null
    const path = url.slice(scope.length)
    const raw = decodeURIComponent(path)
    if (raw.split('/').map(encodeURIComponent).join('/') !== path) return null
    items.push({ url, path, raw })
  }
  items.sort((a, b) => a.raw < b.raw ? -1 : a.raw > b.raw ? 1 : 0)
  const manifest = []
  for (const { url, path } of items) {
    const hit = await caches.match(url, { cacheName: name })
    if (!hit?.ok) return null
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', await hit.arrayBuffer()))
    manifest.push([path, 'sha256-' + btoa(String.fromCharCode(...bytes))])
  }
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(LEGACY_WORKER + JSON.stringify(manifest))))
  const id = [...bytes.slice(0, 10)].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return id === stamp(name) ? [...present] : null
}

async function verifiedInventory(name) {
  const present = await contents(name)
  const saved = await metadata('inventory/' + stamp(name))
  if (Array.isArray(saved?.urls)) return complete(present, saved.urls) ? saved.urls : null
  const urls = await legacyInventory(name, present)
  if (urls) await remember('inventory/' + stamp(name), { urls, predecessors: [] }).catch(() => {})
  return urls
}

async function predecessors() {
  const record = await metadata('inventory/' + VERSION)
  return Array.isArray(record?.predecessors) ? record.predecessors.filter(name => buildName(name) && name !== cacheName) : []
}

async function previousComplete() {
  const head = await metadata('head')
  const candidates = (await predecessors()).reverse()
  if (candidates.includes(head)) candidates.unshift(head)
  for (const name of [...new Set(candidates)].slice(0, 4)) {
    try { if (await verifiedInventory(name)) return name }
    catch { /* An unreadable or unverifiable candidate is not a fallback. */ }
  }
  return null
}

async function selectRelease(current, retained = null) {
  const state = { current, retained }
  // Latch by controller version so an old in-flight worker cannot adopt the
  // new version's cache. The head only helps a later activation find us.
  await remember('serving/' + VERSION, state)
  serving = Promise.resolve(state)
  if (current) await remember('head', current).catch(() => {})
  return state
}

function servingRelease() {
  return serving ??= (async () => {
    const stored = await metadata('serving/' + VERSION)
    const valid = name => name === null || name === cacheName || buildName(name)
    if (stored && valid(stored.current) && valid(stored.retained)) return stored
    // If metadata disappeared, prefer keeping an older complete release
    // rather than changing the code beneath a possibly live fallback tab.
    const previous = await previousComplete()
    return { current: previous ?? (complete(await contents(cacheName), inventory) ? cacheName : null), retained: null }
  })()
}

async function retireExcept(retained) {
  // A different Worker may already have populated a waiting release. Only
  // retire caches known to have preceded this install, never newer ones.
  if (self.registration.installing || self.registration.waiting) return
  const retired = (await predecessors()).filter(name => name !== retained)
  await Promise.all(retired.map(name => caches.delete(name)))
  const metadataCache = await caches.open(stateCache)
  for (const name of retired) {
    const id = stamp(name)
    await metadataCache.delete(stateURL + 'inventory/' + id)
    await metadataCache.delete(stateURL + 'serving/' + id)
    for (const request of await metadataCache.keys())
      if (request.url.startsWith(stateURL + 'pin/' + id + '/')) await metadataCache.delete(request)
  }
}

self.addEventListener('install', event => {
  // A mixed deployment must not leave a waiting worker.
  event.waitUntil((async () => {
    const names = await caches.keys()
    const predecessors = names.filter(name => buildName(name) && name !== cacheName)
    const existed = names.includes(cacheName)
    const cache = await caches.open(cacheName)
    try {
      // An install can outlive the last game window. Don't ask the browser
      // to download and stage every asset body at once on a phone. A new
      // candidate isn't served until install succeeds. A same-key rollback
      // may already be serving, so its replacement must stay atomic.
      if (existed) await cache.addAll(inventory.map(url => requestFor(url)))
      else {
        const batchSize = 4
        let optional = Boolean(self.registration.active && predecessors.length)
        async function away() {
          const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
          // Older implementations without visibilityState are not known to be
          // hidden. A visible second window can still need this update.
          return !tabs.some(tab => tab.url.startsWith(scope) && tab.visibilityState !== 'hidden')
        }
        async function defer() {
          if (!optional) return false
          try {
            if (!await away()) return false
            const head = await metadata('head')
            const saved = predecessors.includes(head) && await metadata('inventory/' + stamp(head))
            // Never interrupt a first install, an unverified legacy release,
            // or replacement of an evicted offline copy. No background scan
            // of asset bodies: check the known serving release's keys only.
            optional = Boolean(Array.isArray(saved?.urls) && complete(await contents(head), saved.urls))
            return optional && await away()
          } catch { optional = false; return false }
        }
        for (let i = 0; i < inventory.length; i += batchSize) {
          // A clean foreground registration can retry the same candidate.
          // Finish the in-flight batch but queue no more speculative bodies.
          if (i && await defer()) throw Error('Offline update deferred until foreground')
          const batch = inventory.slice(i, i + batchSize)
          try {
            // Each response is still checked against THIS release's SRI by
            // Fetch. Reuse an HTTP-cached body even when its HTTP freshness
            // lifetime or Pages ETag expired. No predecessor cache is trusted.
            await cache.addAll(batch.map(url => requestFor(url, undefined, url === home ? 'reload' : 'force-cache')))
          } catch (error) {
            // A stable URL may contain a previous version in the HTTP cache.
            // Replace the entire failed (atomic) batch with fresh SRI requests
            // once; never retry the whole install or stage unchecked bytes.
            if (await defer()) throw error
            await cache.addAll(batch.map(url => requestFor(url)))
          }
        }
      }
      await remember('inventory/' + VERSION, { urls: inventory, predecessors })
    } catch (error) {
      // Discard all staged batches on a failed new install. Never delete an
      // existing same-key release on a failed atomic reinstall.
      if (!existed) await caches.delete(cacheName).catch(() => {})
      throw error
    }
  })())
})

async function otherWindows(except) {
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return tabs.some(tab => tab.id !== except && tab.url.startsWith(scope))
}

// A manual update keeps its existing two-window guard. Natural activation
// does not take this path, so it must independently confirm completeness.
self.addEventListener('message', event => {
  if (event.data?.type !== 'highway.activate-update' || !event.ports?.[0]) return
  const source = event.source, reply = event.ports[0]
  if (source?.type !== 'window' || !source.url.startsWith(scope)) return
  event.waitUntil((async () => {
    try {
      if (await otherWindows(source.id)) return reply.postMessage('other-windows')
      await repairCandidate()
      if (await otherWindows(source.id)) return reply.postMessage('other-windows')
      await self.skipWaiting()
    } catch { reply.postMessage('failed') }
    finally { reply.close() }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try { await repairCandidate() }
    catch {
      // The browser can retire the previous worker without a menu click.
      // Failing activation would not restore it. Serve its whole good cache
      // without changing a player's bundle or discarding their offline copy.
      const previous = await previousComplete()
      serving = Promise.resolve({ current: previous, retained: null })
      try {
        await selectRelease(previous)
        if (previous) await retireExcept(previous)
      } catch { /* Preserve caches if metadata storage is unavailable. */ }
      return
    }
    try {
      await selectRelease(cacheName)
      await retireExcept(null)
    } catch {
      // The new cache is complete. If committing metadata or cleaning up
      // fails, keep every remaining cache rather than selecting a partial one.
      serving ??= Promise.resolve({ current: cacheName, retained: null })
    }
  })())
})

async function roomToRecover(event) {
  // A reserved navigation may not yet be an enumerable WindowClient. Give
  // it time to settle, with persistent per-client pins as a second guard.
  // Never leave an abandoned/cancelled or anonymous reservation blocking
  // future clean relaunches for the life of this worker.
  const now = Date.now()
  for (const [id, until] of pendingFallback)
    if (until <= now) pendingFallback.delete(id)
  return now >= anonymousUntil && !pendingFallback.size && !await otherWindows(event.resultingClientId)
}

async function navigationRelease(event) {
  let state = await servingRelease()
  if (state.current !== cacheName && await roomToRecover(event)) {
    try {
      await repairCandidate()
      // A game page may have opened during the repair. Preserve that page's
      // bundle and only promote on a clean navigation with no older windows.
      if (await roomToRecover(event)) {
        const previous = state.current
        state = await selectRelease(cacheName, previous)
        // Keep the verified predecessor for an in-flight pinned client.
        // Leave cleanup to activation, not recovery: a rollback could have
        // installed a waiting Worker using an earlier content-addressed cache.
      }
    } catch { /* Keep serving the previous release, not this partial one. */ }
  }
  const name = state.current
  if (name === cacheName) return serveOwn(home)
  if (!(name && await verifiedInventory(name))) {
    return new Response('Offline release incomplete. Reconnect and open Highway again to repair it.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    })
  }
  const client = event.resultingClientId
  const until = Date.now() + clientSettleMs
  if (client) {
    pendingFallback.set(client, until)
    await remember(pinKey(client), name).catch(() => { anonymousUntil = until })
  } else anonymousUntil = until
  return await caches.match(home, { cacheName: name }) ?? Response.error()
}

async function serveOwn(key) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(key)
  if (hit) return hit
  // Recover an evicted entry only if it still matches this release.
  const response = await fetch(requestFor(key))
  if (response.ok) await cache.put(key, response.clone()).catch(() => {})
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  const key = url.href === scope ? home : url.href
  if (request.mode === 'navigate') {
    if (key !== home) return
    const response = navigation.then(() => navigationRelease(event))
    navigation = response.catch(() => {})
    event.respondWith(response)
    return
  }

  event.respondWith((async () => {
    const state = await servingRelease()
    const { clientId } = event
    pendingFallback.delete(clientId)
    const pinned = state.retained && clientId && await metadata(pinKey(clientId))
    const name = state.retained && pinned === state.retained ? pinned : state.current
    if (name === cacheName) return files.has(key) ? serveOwn(key) : fetch(request)
    // The fallback HTML references old hashed modules. Consult that cache,
    // including URLs unknown to this manifest, and never mix network bytes
    // or assets from the incomplete candidate into the fallback release.
    return (name ? await caches.match(key, { cacheName: name }) : null) ?? Response.error()
  })())
})
