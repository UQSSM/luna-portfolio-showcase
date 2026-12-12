import { expect, type BrowserContext, type Page, type Route } from '@playwright/test'
import { headerSettings, test } from './fixtures'

const minute = 60_000
const meteoEndpoints = /^https:\/\/(?:api|geocoding-api)\.open-meteo\.com\//
const reverseEndpoint = 'https://api.bigdatacloud.net/data/reverse-geocode-client?*'

test.use({ timezoneId: 'America/Los_Angeles' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
})

function background(page: Page) {
  return page.locator('section.home-hero')
}

function weatherCard(page: Page) {
  return page.getByRole('region', { name: 'Local weather', exact: true })
}

function weatherChip(page: Page) {
  return background(page).locator('.home-weather__trigger')
}

function denyLocation(page: Page) {
  return page.addInitScript(() => {
    Object.defineProperty(navigator.geolocation, 'getCurrentPosition', {
      value: (_success: PositionCallback, failure?: PositionErrorCallback) => {
        const requests = Number(document.documentElement.dataset.geolocationRequests ?? '0') + 1
        document.documentElement.dataset.geolocationRequests = String(requests)
        failure?.({ code: 1, message: 'Location denied by test', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 })
      },
    })
  })
}

function deviceTime(page: Page) {
  return page.locator('.home-date')
}

function showHome(page: Page) {
  return page.getByRole('navigation', { name: 'Main navigation', exact: true })
    .getByRole('link', { name: 'Home', exact: true }).click()
}

async function blockWeather(context: BrowserContext) {
  const calls: string[] = []
  const record = (route: Route) => {
    calls.push(route.request().url())
    return route.abort()
  }
  await context.route(meteoEndpoints, record)
  await context.route(reverseEndpoint, record)
  return calls
}

function seconds(instant: string) {
  return Date.parse(instant) / 1000
}

function hasLoadedHero(page: Page) {
  return background(page).locator('img.home-hero__art').evaluate((image: HTMLImageElement) =>
    image.complete && image.naturalWidth > 0)
}

test('uses browser-local daylight by default, independently of the color theme', async ({ context, page }) => {
  const calls = await blockWeather(context)
  // 13:30 in Los Angeles while UTC has already reached 20:30.
  await page.clock.install({ time: new Date('2026-10-14T20:30:00Z') })
  await page.goto('/')
  const hero = background(page)
  await expect(hero).toHaveAttribute('data-daylight', 'day')
  await expect(hero).toHaveAttribute('data-source', 'time')
  await expect(hero).not.toHaveAttribute('data-condition', /.+/)
  await expect(weatherChip(page)).toHaveAccessibleName('Get local weather')
  await expect(weatherChip(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(weatherCard(page)).toHaveCount(0)
  await expect(deviceTime(page).getByText('Wednesday, October 14', { exact: true })).toBeVisible()
  await expect(deviceTime(page).getByText('1:30 PM', { exact: true })).toBeVisible()
  await expect(deviceTime(page).getByText('America/Los_Angeles', { exact: true })).toBeVisible()
  const art = hero.locator('img.home-hero__art')
  const daytimeArt = await art.getAttribute('src')
  await expect.poll(() => hasLoadedHero(page)).toBe(true)
  await headerSettings(page).click()
  await page.getByRole('combobox', { name: 'Color theme', exact: true }).selectOption('light')
  await page.keyboard.press('Escape')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(hero).toHaveAttribute('data-daylight', 'day')

  await page.clock.fastForward(8 * 60 * minute)
  await expect(hero).toHaveAttribute('data-daylight', 'night')
  await expect(hero).toHaveAttribute('data-source', 'time')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(deviceTime(page).getByText('9:30 PM', { exact: true })).toBeVisible()
  await expect(art).not.toHaveAttribute('src', daytimeArt!)
  await expect.poll(() => hasLoadedHero(page)).toBe(true)
  expect(calls).toEqual([])
})

test('uses selected-city forecast and sunrise/sunset, then cached and time fallbacks', async ({ context, page }) => {
  const cityRequests: URL[] = []
  const forecastRequests: URL[] = []
  let forecastUnavailable = false
  await context.route(meteoEndpoints, (route) => {
    const url = new URL(route.request().url())
    const headers = { 'access-control-allow-origin': '*' }
    if (url.pathname === '/v1/search') {
      cityRequests.push(url)
      return route.fulfill({
        headers,
        json: { results: [{ id: 1850147, name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', latitude: 35.6895, longitude: 139.69171, timezone: 'Asia/Tokyo' }] },
      })
    }
    forecastRequests.push(url)
    if (forecastUnavailable) return route.abort()
    return route.fulfill({
      headers,
      json: {
        timezone: 'Asia/Tokyo',
        current: { time: seconds('2026-10-14T07:45:00Z'), weather_code: 61, is_day: 1, temperature_2m: 22 },
        daily: {
          time: [seconds('2026-10-13T15:00:00Z'), seconds('2026-10-14T15:00:00Z')],
          sunrise: [seconds('2026-10-13T20:46:00Z'), seconds('2026-10-14T20:47:00Z')],
          sunset: [seconds('2026-10-14T08:03:00Z'), seconds('2026-10-15T08:02:00Z')],
        },
      },
    })
  })

  // Midnight in the app's browser timezone and afternoon in the selected city.
  await denyLocation(page)
  await page.clock.install({ time: new Date('2026-10-14T07:45:00Z') })
  await page.goto('/')
  const card = weatherCard(page)
  const chip = weatherChip(page)
  await chip.click()
  await card.getByRole('button', { name: 'Choose a city', exact: true }).click()
  await card.getByRole('searchbox', { name: 'City', exact: true }).fill('Tokyo')
  await card.getByRole('button', { name: 'Search cities', exact: true }).click()
  const city = card.getByRole('button', { name: 'Use Tokyo, Japan', exact: true })
  await expect(city).toBeVisible()
  expect(cityRequests.map((request) => request.searchParams.get('name'))).toEqual(['Tokyo'])
  expect(forecastRequests).toHaveLength(0)
  await city.click()
  const hero = background(page)
  await expect(hero).toHaveAttribute('data-source', 'live')
  await expect(hero).toHaveAttribute('data-condition', 'rain')
  await expect(hero).toHaveAttribute('data-daylight', 'day')
  await expect(chip).toHaveAccessibleName('Rain · Tokyo, Japan')
  await expect(card.getByText(/^Live weather · /)).toBeVisible()
  await expect(card.getByText('Tokyo, Japan', { exact: true })).toBeVisible()
  await expect(deviceTime(page).getByText('America/Los_Angeles', { exact: true })).toBeVisible()
  await expect(deviceTime(page).getByText('12:45 AM', { exact: true })).toBeVisible()
  await expect(card.getByText('Rain · 22°C', { exact: true })).toBeVisible()
  expect(forecastRequests).toHaveLength(1)
  expect(Object.fromEntries(forecastRequests[0].searchParams)).toMatchObject({
    latitude: '35.69', longitude: '139.69', timezone: 'auto',
    current: 'weather_code,is_day,temperature_2m', daily: 'sunrise,sunset', timeformat: 'unixtime', temperature_unit: 'celsius',
  })
  await card.getByRole('button', { name: 'Refresh weather', exact: true }).click()
  await expect.poll(() => forecastRequests.length).toBe(2)
  await expect(card.getByText(/^Live weather · /)).toBeVisible()

  forecastUnavailable = true
  await page.reload()
  await expect(hero).toHaveAttribute('data-source', 'cached')
  await expect(hero).toHaveAttribute('data-condition', 'rain')
  await chip.click()
  await expect(card.getByText(/^Cached weather · /)).toBeVisible()
  expect(forecastRequests).toHaveLength(2)

  await page.clock.fastForward(25 * minute)
  await expect(hero).toHaveAttribute('data-daylight', 'night')
  await expect(hero).toHaveAttribute('data-source', 'cached')
  expect(forecastRequests).toHaveLength(2)

  await page.clock.fastForward(6 * minute)
  await expect.poll(() => forecastRequests.length).toBeGreaterThan(2)
  await expect(hero).toHaveAttribute('data-source', 'cached')
  await expect(hero).toHaveAttribute('data-condition', 'rain')

  await page.clock.fastForward(3 * 60 * minute)
  await expect(hero).toHaveAttribute('data-source', 'time')
  await expect(hero).toHaveAttribute('data-daylight', 'night')
  await expect(hero).not.toHaveAttribute('data-condition', /.+/)
  await expect(chip).toHaveAccessibleName('Tokyo, Japan')
  await expect(deviceTime(page).getByText('4:16 AM', { exact: true })).toBeVisible()
})

test('requests device location only when asked and stays usable after denial or opt-out', async ({ context, page }) => {
  const calls = await blockWeather(context)
  await denyLocation(page)
  await page.goto('/')
  const card = weatherCard(page)
  const mode = page.getByRole('combobox', { name: 'Home background', exact: true })
  const location = weatherChip(page)
  await expect(page.locator('html')).not.toHaveAttribute('data-geolocation-requests', /.+/)
  await location.click()
  await expect(page.locator('html')).toHaveAttribute('data-geolocation-requests', '1')
  await expect(card.getByText('Location access was denied. You can choose a city instead.', { exact: true })).toBeVisible()
  await expect(card.getByText(/permissions in your browser/)).toBeVisible()
  await card.getByRole('button', { name: 'Choose a city', exact: true }).click()
  const search = card.getByRole('searchbox', { name: 'City', exact: true })
  await expect(search).toBeEnabled()
  await search.press('Escape')
  await expect(location).toBeFocused()
  await expect(location).toHaveAttribute('aria-expanded', 'false')
  const hero = background(page)
  await expect(hero).toHaveAttribute('data-source', 'time')

  await page.getByRole('navigation', { name: 'Preferences', exact: true })
    .getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(mode).toHaveValue('time')
  await mode.selectOption('off')
  await showHome(page)
  await expect(hero).toHaveAttribute('data-source', 'default')
  await page.reload()
  await expect(hero).toHaveAttribute('data-source', 'default')
  expect(calls).toEqual([])
})

test('uses only coarse device coordinates for weather and forgets them on request', async ({ context, page }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -33.8688, longitude: 151.2093, accuracy: 5 })
  const requests: URL[] = []
  const reverseRequests: URL[] = []
  await context.route(reverseEndpoint, (route) => {
    reverseRequests.push(new URL(route.request().url()))
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { city: 'Sydney', locality: 'Surry Hills', countryName: 'Australia', countryCode: 'AU' },
    })
  })
  await context.route(meteoEndpoints, (route) => {
    requests.push(new URL(route.request().url()))
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        timezone: 'Australia/Sydney',
        current: { time: seconds('2026-10-14T02:00:00Z'), weather_code: 3, is_day: 1, temperature_2m: 19 },
      },
    })
  })
  await page.clock.install({ time: new Date('2026-10-14T02:00:00Z') })
  await page.goto('/')
  const card = weatherCard(page)
  const mode = page.getByRole('combobox', { name: 'Home background', exact: true })
  expect(requests).toHaveLength(0)
  expect(reverseRequests).toHaveLength(0)
  const chip = weatherChip(page)
  await chip.click()
  const hero = background(page)
  await expect(hero).toHaveAttribute('data-source', 'live')
  await expect(hero).toHaveAttribute('data-condition', 'overcast')
  await expect(chip).toHaveAccessibleName('Overcast · Sydney, Australia')
  await expect(card.getByText('Sydney, Australia', { exact: true })).toBeVisible()
  await expect(deviceTime(page).getByText('America/Los_Angeles', { exact: true })).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(reverseRequests).toHaveLength(1)
  expect(Object.fromEntries(requests[0].searchParams)).toMatchObject({ latitude: '-33.87', longitude: '151.21' })
  expect(Object.fromEntries(reverseRequests[0].searchParams)).toEqual({ latitude: '-33.87', longitude: '151.21', localityLanguage: 'en' })

  await page.reload()
  await expect(chip).toHaveAccessibleName('Overcast · Sydney, Australia')
  await expect(card).toHaveCount(0)
  expect(reverseRequests).toHaveLength(1)

  await page.getByRole('navigation', { name: 'Preferences', exact: true })
    .getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Forget location', exact: true }).click()
  await expect(mode).toHaveValue('time')
  await showHome(page)
  await page.reload()
  await expect(hero).toHaveAttribute('data-source', 'time')
  expect(requests).toHaveLength(1)
  expect(reverseRequests).toHaveLength(1)
})
