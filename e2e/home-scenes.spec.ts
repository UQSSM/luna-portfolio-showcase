import { expect } from '@playwright/test'
import { test } from './fixtures'
import { WEATHER_FORECAST_KEY, WEATHER_PREFERENCES_KEY } from '../src/weather/model'

const cases = [
  ['04:42', 0, 'day-clear', 'hero-day.webp'],
  ['04:42', 3, 'day-clouds', 'hero-cloud.webp'],
  ['04:42', 61, 'day-rain', 'hero-rain.webp'],
  ['09:23', 0, 'evening-clear', 'hero-day.webp'],
  ['09:23', 2, 'evening-clouds', 'hero-cloud.webp'],
  ['09:23', 61, 'evening-rain', 'hero-rain.webp'],
  ['15:48', 0, 'night-clear', 'hero.webp'],
  ['15:48', 61, 'night-rain', 'sounds-rain.webp'],
] as const

test('renders eight local-time weather scenes and keeps a selected theme', async ({ context, page }) => {
  await page.addInitScript(({ preferences, forecast }) => {
    localStorage.setItem('luna.language', 'en')
    localStorage.setItem('luna.theme', 'light')
    localStorage.removeItem(forecast)
    localStorage.setItem(preferences, JSON.stringify({
      mode: 'weather',
      location: { type: 'city', id: 1796236, name: 'Shanghai', countryCode: 'CN', latitude: 31.23, longitude: 121.47, timezone: 'Asia/Shanghai' },
    }))
  }, { preferences: WEATHER_PREFERENCES_KEY, forecast: WEATHER_FORECAST_KEY })

  const seconds = (stamp: string) => Date.parse(stamp) / 1000
  let weather = { time: 0, weather_code: 0, is_day: 1, temperature_2m: 12 }
  await context.route('https://api.open-meteo.com/v1/forecast?*', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: {
      timezone: 'Asia/Shanghai', current: weather,
      daily: {
        time: [seconds('2026-12-09T16:00:00Z')],
        sunrise: [seconds('2026-12-09T22:41:00Z')],
        sunset: [seconds('2026-12-10T08:53:00Z')],
      },
    },
  }))

  const hero = page.locator('.home-hero')
  for (const [time, code, scene] of cases) {
    await test.step(scene, async () => {
      const stamp = `2026-12-10T${time}:00Z`
      weather = { ...weather, time: seconds(stamp), weather_code: code, is_day: time < '08:53' ? 1 : 0 }
      await page.clock.setFixedTime(new Date(stamp))
      await page.goto('/')
      await expect(hero).toHaveAttribute('data-source', 'live')
      await expect(hero).toHaveAttribute('data-scene', scene)
      const image = hero.locator('img.home-hero__art')
      await expect(hero).toHaveAttribute('data-city', 'shanghai')
      await expect(image).toHaveAttribute('src', '/cities/shanghai.webp')
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    })
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settle into the quiet night')
})

test('falls back to nature for an unrecognized city and a failed city image', async ({ context, page }) => {
  await context.route('https://api.open-meteo.com/v1/forecast?*', route => route.abort())
  await page.route('**/cities/shanghai.webp', route => route.abort())
  await page.goto('/')
  const scene = page.locator('.home-hero')
  for (const name of ['Unknown City', '上海市']) {
    await page.evaluate(({ key, name }) => localStorage.setItem(key, JSON.stringify({
      mode: 'weather', location: { type: 'city', id: 1, name, countryCode: 'CN', latitude: 31.23, longitude: 121.47 },
    })), { key: WEATHER_PREFERENCES_KEY, name })
    await page.reload()
    await expect(scene.locator('img')).toHaveAttribute('src', /\/art\//)
    await expect(scene).not.toHaveAttribute('data-city', /.+/)
  }
})
