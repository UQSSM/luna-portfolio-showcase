// Vite adds the release id and the shell asset list when it emits this worker.
const scope = new URL(self.registration.scope)
const prefix = `luna-precache:${scope.href}:`
const cacheName = `${prefix}${LUNA_RELEASE.version}`
const shell = scope.href
const assets = new Set(LUNA_RELEASE.assets.filter((path) => path !== 'index.html').map((path) => new URL(path, scope).href))
const audioCacheName = `luna-audio:${scope.href}:v1`
const retiredRecording = new URL('audio/whistling-gusts.cab4f9ef2c6be312.mp3', scope)
const recordingPath = /^audio\/[a-z0-9-]+[.-][a-f0-9]{12,64}\.mp3$/
const maxRecordingBytes = 16 * 1024 * 1024
const maxAudioBytes = 64 * 1024 * 1024
const maxCachedRecordings = 16
let audioWrites = Promise.resolve()

async function installRelease() {
  const cache = await caches.open(cacheName)
  try {
    // Static hosts may redirect index.html to the scope root. Cache the canonical URL directly.
    await cache.addAll([
      new Request(shell, { cache: 'reload', redirect: 'error' }),
      ...[...assets].map((url) => new Request(url, { cache: 'reload' })),
    ])
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(installRelease())
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'LUNA_ACTIVATE_UPDATE') {
    event.waitUntil(self.skipWaiting())
  }
})

async function previousReleases() {
  const names = (await caches.keys()).filter((name) => name.startsWith(prefix))
  const current = names.indexOf(cacheName)
  return current > 0 ? names.slice(0, current) : []
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const previous = await previousReleases()
    await Promise.all(previous.slice(0, -1).map((name) => caches.delete(name)))
    if (await caches.has(audioCacheName)) {
      const audio = await caches.open(audioCacheName)
      await audio.delete(retiredRecording.href, { ignoreVary: true })
    }
    await self.clients.claim()
  })())
})

async function serveRelease(url, request) {
  const cached = await caches.match(url, { cacheName })
  return cached ?? fetch(request)
}

async function serveNavigation(request) {
  const cached = await caches.match(shell, { cacheName }).catch(() => undefined)
  const contentType = cached?.headers.get('Content-Type') ?? ''
  if (cached?.status === 200 && !cached.redirected && /^text\/html(?:\s*;|$)/i.test(contentType)) return cached
  return fetch(request)
}

async function servePriorAsset(request) {
  const previous = (await previousReleases()).at(-1)
  const cached = previous && await caches.match(request, { cacheName: previous })
  return cached || fetch(request)
}

function recordingBytes(response) {
  const bytes = Number(response?.headers.get('Content-Length'))
  return Number.isSafeInteger(bytes) && bytes > 0 ? bytes : 0
}

function storeAudio(cache, url, response, bytes) {
  // Serializing writes keeps overlapping fetches within the same storage budget.
  audioWrites = audioWrites.then(async () => {
    if (await cache.match(url, { ignoreVary: true })) {
      void response.body?.cancel().catch(() => {})
      return
    }
    const entries = await cache.keys()
    const sizes = await Promise.all(entries.map(async (entry) =>
      recordingBytes(await cache.match(entry, { ignoreVary: true })) || maxAudioBytes))
    let total = sizes.reduce((sum, size) => sum + size, bytes)

    // Cache keys preserve insertion order. Make room by dropping the oldest downloads.
    for (const [index, entry] of entries.entries()) {
      if (entries.length - index < maxCachedRecordings && total <= maxAudioBytes) break
      await cache.delete(entry, { ignoreVary: true })
      total -= sizes[index]
    }
    await cache.put(url, response)
  }).catch(() => {
    // Quota or Cache Storage failures leave online playback working.
    void response.body?.cancel().catch(() => {})
  })
  return audioWrites
}

async function readAudio(url, request) {
  const cache = await caches.open(audioCacheName).catch(() => null)
  const cached = await cache?.match(url, { ignoreVary: true }).catch(() => null)
  if (cached) return { response: cached }

  let response
  try {
    response = await fetch(request)
  } catch {
    return { response: new Response(null, { status: 503 }) }
  }
  const type = response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  const acceptableType = type?.startsWith('audio/') || type === 'application/octet-stream'
  if (response.status === 200 && !acceptableType) {
    // A hosting fallback can send index.html for a missing recording.
    return { response: new Response(null, { status: 404 }) }
  }
  const bytes = recordingBytes(response)
  const encoding = response.headers.get('Content-Encoding')
  const cacheable = cache && response.status === 200 && !response.redirected
    && !response.headers.has('Content-Range') && bytes > 0 && bytes <= maxRecordingBytes
    && (!encoding || encoding.toLowerCase() === 'identity')
    && !/\bno-store\b/i.test(response.headers.get('Cache-Control') ?? '')
  const saved = cacheable ? storeAudio(cache, url, response.clone(), bytes) : undefined
  return { response, saved }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return

  if (url.pathname === retiredRecording.pathname) {
    event.respondWith(new Response(null, { status: 404 }))
    return
  }

  if (recordingPath.test(url.pathname.slice(scope.pathname.length))) {
    if (url.search || request.headers.has('Range')) return
    const audio = readAudio(url.href, request)
    event.respondWith(audio.then(({ response }) => response))
    event.waitUntil(audio.then(({ saved }) => saved))
  } else if (assets.has(url.href)) {
    event.respondWith(serveRelease(url.href, request))
  } else if (url.pathname.startsWith(new URL('assets/', scope).pathname)) {
    // Other tabs can still navigate until they choose to reload a new release.
    event.respondWith(servePriorAsset(request))
  } else if (request.mode === 'navigate') {
    event.respondWith(serveNavigation(request))
  }
})
