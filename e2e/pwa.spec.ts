import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { build, preview, type PreviewServer } from 'vite'
import { openMixer, test } from './fixtures'

test.describe.configure({ mode: 'default', timeout: 90_000 })

let directory: string | undefined
let server: PreviewServer | undefined
let origin: string
let initialWorker: string
let stagedWorker: string | undefined

const audioFixtures = new Map<string, { body: Buffer; type: string; status: number }>()

function mockRecording(name: string, body = Buffer.from(name), type = 'audio/mpeg', status = 200) {
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 16)
  const path = `/audio/${name}.${hash}.mp3`
  audioFixtures.set(path, { body, type, status })
  return path
}

test.beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'luna-pwa-'))
  const inheritedUrl = process.env.VITE_DEXIE_CLOUD_DATABASE_URL
  process.env.VITE_DEXIE_CLOUD_DATABASE_URL = 'https://inherited-cloud.example.test'
  try {
    await build({ mode: 'portfolio-demo', build: { outDir: directory, emptyOutDir: true }, logLevel: 'error' })
  } finally {
    if (inheritedUrl === undefined) delete process.env.VITE_DEXIE_CLOUD_DATABASE_URL
    else process.env.VITE_DEXIE_CLOUD_DATABASE_URL = inheritedUrl
  }
  initialWorker = await readFile(join(directory, 'sw.js'), 'utf8')
  server = await preview({
    build: { outDir: directory },
    preview: { host: '127.0.0.1', port: 0, strictPort: true },
    logLevel: 'error',
    plugins: [{
      name: 'luna-pwa-test-release',
      configurePreviewServer({ middlewares }) {
        middlewares.use((request, response, next) => {
          const path = request.url?.split('?')[0]
          const fixture = path && audioFixtures.get(path)
          if (fixture) {
            response.statusCode = fixture.status
            response.setHeader('Content-Type', fixture.type)
            response.setHeader('Content-Length', fixture.body.length)
            response.end(fixture.body)
          } else if (path === '/sw.js' && stagedWorker) {
            response.setHeader('Content-Type', 'application/javascript')
            response.setHeader('Cache-Control', 'no-cache')
            response.end(stagedWorker)
          } else if (path === '/index.html') {
            // Cloudflare Pages redirects directory index files to the canonical URL.
            response.writeHead(308, { Location: '/' }).end()
          } else {
            if (path === '/' || path === '/journal') response.setHeader('X-Luna-Test-Path', path)
            next()
          }
        })
      },
    }],
  })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('The PWA preview has no HTTP port.')
  origin = `http://127.0.0.1:${address.port}`
})

test.afterEach(() => { stagedWorker = undefined })

test.afterAll(async () => {
  try {
    await server?.close()
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true })
  }
})

async function open(page: Page, route: string) {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
  await page.goto(`${origin}${route}`)
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
}

function cachesFor(page: Page) {
  return page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('luna-precache:')))
}

function cachedRecordings(page: Page) {
  return page.evaluate(async () => {
    const name = (await caches.keys()).find((key) => key.startsWith('luna-audio:'))
    if (!name) return []
    const cache = await caches.open(name)
    return (await cache.keys()).map((request) => new URL(request.url).pathname)
  })
}

function fetchAudioStatus(page: Page, path: string) {
  return page.evaluate(async (path) => {
    const response = await fetch(path)
    return { bytes: (await response.arrayBuffer()).byteLength, status: response.status }
  }, path)
}

test('keeps accounts disabled in the portfolio build even with an inherited database URL', async ({ page }) => {
  const cloudRequests: string[] = []
  await page.route('https://inherited-cloud.example.test/**', async route => {
    cloudRequests.push(route.request().url())
    await route.abort()
  })
  await open(page, '/')
  await page.getByRole('button', { name: 'Sign in / Register', exact: true }).click()
  const account = page.getByRole('dialog', { name: 'Account & cloud sync' })
  await expect(account.getByText('Guest mode', { exact: true })).toBeVisible()
  await expect(account.getByText(/cloud sync needs setup/i)).toBeVisible()
  await expect(account.getByRole('textbox', { name: /email/i })).toHaveCount(0)
  expect(cloudRequests).toEqual([])
})

test('starts under Pages-style redirects and serves ten consecutive reloads on each route', async ({ page }) => {
  const redirect = await page.request.get(origin + '/index.html', { maxRedirects: 0 })
  expect(redirect.status()).toBe(308)
  expect(redirect.headers().location).toBe('/')
  await open(page, '/')

  for (const route of ['/', '/journal']) {
    await page.goto(origin + route)
    for (let reload = 0; reload < 10; reload++) {
      const response = await page.reload()
      expect(response?.status()).toBe(200)
      expect(response?.fromServiceWorker()).toBe(true)
      // The document came from the canonical shell even on the Journal route.
      expect(await response?.headerValue('x-luna-test-path')).toBe('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
  }
})

test('returns cached static files when opened directly', async ({ page, context }) => {
  await open(page, '/')
  const stylesheet = await page.locator('link[rel="stylesheet"][href^="/assets/"]').first().getAttribute('href')
  if (!stylesheet) throw new Error('The production entry has no stylesheet.')

  await context.setOffline(true)
  for (const [path, contentType] of [[stylesheet, 'text/css'], ['/art/hero.webp', 'image/webp']]) {
    const response = await page.goto(origin + path)
    expect(response?.status()).toBe(200)
    expect(response?.fromServiceWorker()).toBe(true)
    expect(await response?.headerValue('content-type')).toContain(contentType)
  }
})

test('falls back to the original network URL for missing or unusable cached shells', async ({ page }) => {
  await open(page, '/')
  const [name] = await cachesFor(page)

  for (const condition of ['missing', 'non-200', 'non-html', 'redirected']) {
    await test.step(condition, async () => {
      await page.evaluate(async ({ name, condition }) => {
        const cache = await caches.open(name)
        if (condition === 'missing') {
          await cache.delete('/')
          return
        }
        const response = condition === 'redirected'
          ? await fetch('/index.html')
          : new Response('Invalid shell', {
            status: condition === 'non-200' ? 500 : 200,
            headers: { 'Content-Type': condition === 'non-html' ? 'application/json' : 'text/html' },
          })
        if (condition === 'redirected' && !response.redirected) throw new Error('The fixture did not follow a redirect.')
        await cache.put('/', response)
      }, { name, condition })
      const response = await page.goto(origin + '/journal')
      expect(response?.status()).toBe(200)
      expect(await response?.headerValue('x-luna-test-path')).toBe('/journal')
      await expect(page.getByRole('heading', { level: 1, name: 'Sleep journal', exact: true })).toBeVisible()
    })
  }
})

test('recovers a browser with the legacy redirected shell after the repaired worker activates', async ({ page, context }) => {
  const legacyVersion = 'legacy-redirected-shell'
  const legacyStylesheet = '/assets/legacy-worker-fixture.css'
  stagedWorker = initialWorker.split('\n', 1)[0].replace(/"version":"[^"]+"/, '"version":"' + legacyVersion + '"') + '\n' + [
    "const shell = new URL('index.html', self.registration.scope).href",
    "const cacheName = 'luna-precache:' + self.registration.scope + ':' + LUNA_RELEASE.version",
    "self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.add(shell))))",
    "self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))",
    "self.addEventListener('fetch', event => {",
    "  if (event.request.mode === 'navigate') event.respondWith(caches.match(shell, { cacheName }))",
    "})",
  ].join('\n')
  await open(page, '/')
  const [legacy] = await cachesFor(page)
  expect(legacy.endsWith(legacyVersion)).toBe(true)
  const redirected = await page.evaluate(async ({ name, path }) => {
    const cache = await caches.open(name)
    await cache.put(path, new Response('body { color: black }', { headers: { 'Content-Type': 'text/css' } }))
    return (await cache.match('/index.html'))?.redirected
  }, { name: legacy, path: legacyStylesheet })
  expect(redirected).toBe(true)

  const failingTab = await context.newPage()
  await expect(failingTab.goto(origin + '/journal')).rejects.toThrow('net::ERR_FAILED')
  await failingTab.close()

  stagedWorker = undefined
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update().then(() => undefined))
  const update = page.getByRole('button', { name: 'Update and reload', exact: true })
  await expect(update).toBeVisible()
  await Promise.all([page.waitForNavigation(), update.click()])
  const response = await page.goto(origin + '/journal')
  expect(response?.status()).toBe(200)
  expect(await response?.headerValue('x-luna-test-path')).toBe('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await cachesFor(page)).toEqual([legacy, expect.not.stringContaining(legacyVersion)])

  await context.setOffline(true)
  const previousAsset = await page.goto(origin + legacyStylesheet)
  expect(previousAsset?.status()).toBe(200)
  expect(await previousAsset?.headerValue('content-type')).toContain('text/css')
})

test('offers browser installation and uses cached assets and local records offline', async ({ page, context }) => {
  await open(page, '/settings')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
  const manifest = await (await page.request.get(`${origin}/manifest.webmanifest`)).json()
  expect(manifest).toMatchObject({ name: 'Luna 2.9.2', scope: './', start_url: './', display: 'standalone' })
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
  ]))

  // The native OS dialog is unavailable headlessly, so supply the browser event contract.
  const install = page.getByRole('button', { name: 'Install Luna', exact: true })
  await expect(page.getByRole('heading', { name: 'Install Luna', exact: true })).toBeVisible()
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      async prompt() {
        document.documentElement.dataset.installPromptInvoked = 'true'
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    })
    window.dispatchEvent(event)
  })
  await install.click()
  await expect(page.locator('html')).toHaveAttribute('data-install-prompt-invoked', 'true')
  await expect(page.getByRole('heading', { name: 'Install Luna', exact: true })).toHaveCount(0)

  await page.goto(`${origin}/journal`)
  await page.getByRole('group', { name: 'Sleep quality', exact: true }).getByRole('radio', { name: '4', exact: true }).check()
  await page.getByRole('group', { name: 'Daily focus', exact: true }).getByRole('radio', { name: '5', exact: true }).check()
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Edit reflection', exact: true })).toBeVisible()

  await page.goto(`${origin}/sounds`)
  const { recordings }: { recordings: { id: string; status: string; file?: string }[] } =
    JSON.parse(await readFile(new URL('../audio-manifest.json', import.meta.url), 'utf8'))
  const rain = recordings.find(({ id }) => id === 'gentle-rain')
  if (rain?.status !== 'ready' || !rain.file) throw new Error('The verified rain recording must be packaged.')
  expect(await cachedRecordings(page)).toEqual([])
  await page.getByRole('button', { name: 'Add Light Rain on Leaves to mixer', exact: true }).click()
  await expect((await openMixer(page)).getByText('Playing', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => cachedRecordings(page)).toEqual([`/${rain.file}`])
  await page.getByRole('button', { name: 'Save current mix', exact: true }).click()
  const mixDialog = page.getByRole('dialog')
  await mixDialog.getByLabel('Mix name', { exact: true }).fill('Offline rain')
  await mixDialog.getByRole('button', { name: 'Save mix', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Play Offline rain', exact: true })).toBeVisible()

  const firstRelease = await cachesFor(page)
  expect(firstRelease).toHaveLength(1)
  const cachedFiles = await page.evaluate(async (cacheName) => {
    const cache = await caches.open(cacheName)
    return (await cache.keys()).map((request) => new URL(request.url).pathname)
  }, firstRelease[0])
  expect(cachedFiles).toEqual(expect.arrayContaining([
    '/', '/manifest.webmanifest', '/art/hero.webp', '/icons/luna-512.png', '/cities/shanghai.webp',
    expect.stringMatching(/\.woff2$/), expect.stringMatching(/\.css$/), expect.stringMatching(/\.js$/),
  ]))
  expect(cachedFiles).not.toContain('/index.html')
  expect(cachedFiles.filter((path: string) => path.endsWith('.json'))).toEqual([])
  expect(cachedFiles.filter((path: string) => path.startsWith('/audio/'))).toEqual([])

  await page.evaluate(() => localStorage.setItem('luna.weather.preferences.v1', JSON.stringify({
    mode: 'weather',
    location: { type: 'city', id: 1796236, name: 'Shanghai', countryCode: 'CN', latitude: 31.23, longitude: 121.47, timezone: 'Asia/Shanghai' },
  })))
  await context.setOffline(true)
  for (const route of ['/', '/relax', '/sounds', '/journal', '/insights', '/settings', '/privacy']) {
    await page.goto(`${origin}${route}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    if (route === '/') {
      const city = page.locator('.home-hero img')
      await expect(city).toHaveAttribute('src', '/cities/shanghai.webp')
      await expect.poll(() => city.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    }
  }
  await page.goto(`${origin}/sounds`)
  await page.getByRole('button', { name: 'Play Offline rain', exact: true }).click()
  await expect((await openMixer(page)).getByText('Playing', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.goto(`${origin}/journal`)
  await page.getByRole('button', { name: 'Edit reflection', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Sleep quality', exact: true }).getByRole('radio', { name: '4', exact: true })).toBeChecked()
  await expect(page.getByRole('group', { name: 'Daily focus', exact: true }).getByRole('radio', { name: '5', exact: true })).toBeChecked()
})

test('stores only complete recordings and evicts the oldest by count', async ({ page, context }) => {
  const recorded = Array.from({ length: 18 }, (_, index) => mockRecording(`cache-test-${index}`))
  const missing = mockRecording('html-fallback', Buffer.from('<!doctype html>'), 'text/html')
  const partial = mockRecording('partial', Buffer.from('Incomplete recording'), 'audio/mpeg', 206)
  await open(page, '/sounds')

  expect(await fetchAudioStatus(page, missing)).toEqual({ bytes: 0, status: 404 })
  expect(await fetchAudioStatus(page, partial)).toEqual({ bytes: 20, status: 206 })
  expect(await cachedRecordings(page)).toEqual([])
  for (const path of recorded.slice(0, 17)) {
    expect(await fetchAudioStatus(page, path)).toMatchObject({ status: 200 })
  }
  await expect.poll(() => cachedRecordings(page)).toEqual(recorded.slice(1, 17))

  await context.setOffline(true)
  expect(await fetchAudioStatus(page, recorded[16])).toEqual({ bytes: 13, status: 200 })
  expect(await fetchAudioStatus(page, recorded[0])).toEqual({ bytes: 0, status: 503 })
  expect(await fetchAudioStatus(page, recorded[17])).toEqual({ bytes: 0, status: 503 })
})

test('respects the complete recording storage budget', async ({ page }) => {
  const assetLimit = 16 * 1024 * 1024
  const bytes = Buffer.alloc(assetLimit)
  const recorded = Array.from({ length: 5 }, (_, index) => mockRecording(`large-recording-${index}`, bytes))
  await open(page, '/sounds')

  for (const path of recorded) {
    expect(await fetchAudioStatus(page, path)).toEqual({ bytes: assetLimit, status: 200 })
  }
  await expect.poll(() => cachedRecordings(page)).toEqual(recorded.slice(1))
})

test('waits for consent to activate an update and preserves other open tabs', async ({ page, context }) => {
  const recording = mockRecording('update-recording')
  await open(page, '/journal')
  await page.getByRole('group', { name: 'Sleep quality', exact: true }).getByRole('radio', { name: '4', exact: true }).check()
  const other = await context.newPage()
  await open(other, '/settings')
  await other.evaluate(() => { document.body.dataset.draft = 'preserve' })
  expect(await fetchAudioStatus(page, recording)).toEqual({ bytes: 16, status: 200 })
  await expect.poll(() => cachedRecordings(page)).toEqual([recording])
  const retired = '/audio/whistling-gusts.cab4f9ef2c6be312.mp3'
  await page.evaluate(async (path) => {
    const name = (await caches.keys()).find(key => key.startsWith('luna-audio:'))!
    const cache = await caches.open(name)
    await cache.put(path, new Response('cached previous release'))
  }, retired)
  expect(await cachedRecordings(page)).toEqual([recording, retired])

  const current = await cachesFor(page)
  expect(current).toHaveLength(1)
  const originalVersion = initialWorker.match(/"version":"([0-9a-f]{20})"/)?.[1]
  expect(originalVersion).toBeTruthy()
  const nextVersion = createHash('sha256').update(`${originalVersion}:test-update`).digest('hex').slice(0, 20)
  stagedWorker = initialWorker.replace(`"version":"${originalVersion}"`, `"version":"${nextVersion}"`)
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update().then(() => undefined))

  const notice = page.getByRole('heading', { name: 'A Luna update is ready', exact: true })
  await expect(notice).toBeVisible()
  const updateButton = page.getByRole('button', { name: 'Update and reload', exact: true })
  await expect(updateButton).toBeDisabled()
  await expect(page.getByText('Save or cancel your journal changes before updating.')).toBeVisible()
  await page.getByRole('group', { name: 'Daily focus', exact: true }).getByRole('radio', { name: '5', exact: true }).check()
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click()
  await expect(updateButton).toBeEnabled()
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state)).toBe('installed')
  await expect.poll(() => cachesFor(page)).toEqual([current[0], current[0].replace(originalVersion!, nextVersion)])

  await Promise.all([
    page.waitForEvent('framenavigated', { predicate: (frame) => frame === page.mainFrame() }),
    page.getByRole('button', { name: 'Update and reload', exact: true }).click(),
  ])
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(notice).toHaveCount(0)
  await expect(other.locator('body')).toHaveAttribute('data-draft', 'preserve')
  await expect(other.getByRole('heading', { name: 'A Luna update is ready', exact: true })).toBeVisible()
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting)).toBeNull()
  await context.setOffline(true)
  expect(await fetchAudioStatus(page, recording)).toEqual({ bytes: 16, status: 200 })
  expect(await cachedRecordings(page)).toEqual([recording])
  expect(await fetchAudioStatus(page, retired)).toEqual({ bytes: 0, status: 404 })
})

test('clears only offline recordings and exports personal data from Settings', async ({ page, context }) => {
  const recording = mockRecording('cache-settings-recording')
  await open(page, '/')
  expect((await fetchAudioStatus(page, recording)).status).toBe(200)
  await expect.poll(() => cachedRecordings(page)).toEqual([recording])
  const shell = await cachesFor(page)
  await page.goto(origin + '/settings')
  await expect(page.getByText('Recordings available offline: 1')).toBeVisible()
  await page.getByRole('button', { name: 'Clear cached audio' }).click()
  await expect(page.getByText('Recordings available offline: 0')).toBeVisible()
  expect(await cachedRecordings(page)).toEqual([])
  expect(await cachesFor(page)).toEqual(shell)
  await context.setOffline(true)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const download = await downloadPromise
  const path = await download.path()
  expect(JSON.parse(await readFile(path!, 'utf8'))).toMatchObject({
    version: 3, settings: { favorites: [], audio: { recentMixes: [] } },
    preferences: { language: 'en' }, dailyReflections: [], soundMixes: [],
  })
})
