import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { WEATHER_PREFERENCES_KEY } from '../src/weather/model'
import { selectLanguage, test } from './fixtures'

const brisbane = { type: 'city', id: 2174003, name: 'Brisbane', admin1: 'State of Queensland',
  countryCode: 'AU', nameLanguage: 'en', latitude: -27.47, longitude: 153.02 }
const cors = { 'access-control-allow-origin': '*' }
const claim = (value: unknown) => [{ mainsnak: { datavalue: { value } } }]

test('localizes a verified city and reuses its attributed image offline', async ({ context, page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript(({ key, city }) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem('luna.language', 'en')
      localStorage.setItem(key, JSON.stringify({ mode: 'weather', location: city }))
    }
    if (sessionStorage.getItem('test-offline')) Object.defineProperty(navigator, 'onLine', { get: () => false })
  }, { key: WEATHER_PREFERENCES_KEY, city: brisbane })
  await context.route('https://api.open-meteo.com/**', route => route.abort())
  const localization: URL[] = []
  await context.route('https://geocoding-api.open-meteo.com/v1/get?*', route => {
    localization.push(new URL(route.request().url()))
    return route.fulfill({ headers: cors, json: { ...brisbane, name: '布里斯班', country_code: 'AU' } })
  })
  let lookups = 0
  await context.route('https://www.wikidata.org/w/api.php?*', route => {
    lookups++
    const url = new URL(route.request().url())
    if (url.searchParams.get('action') === 'wbsearchentities') {
      expect(url.searchParams.get('search')).toBe('Brisbane')
      return route.fulfill({ headers: cors, json: { search: [{ id: 'Q34932' }, { id: 'Q1944072' }] } })
    }
    const ids = url.searchParams.get('ids')
    return route.fulfill({ headers: cors, json: { entities: ids?.includes('Q34932') ? {
      Q34932: { claims: { P1566: claim('2174003'), P17: claim({ id: 'Q408' }), P18: claim('Brisbane.jpg') } },
      Q1944072: { labels: { en: { value: 'Brisbane' } }, claims: { P17: claim({ id: 'Q30' }), P18: claim('Other.jpg') } },
    } : { Q408: { claims: { P297: claim('AU') } }, Q30: { claims: { P297: claim('US') } } } } })
  })
  await context.route('https://commons.wikimedia.org/w/api.php?*', route => {
    expect(new URL(route.request().url()).searchParams.get('titles')).toBe('File:Brisbane.jpg')
    return route.fulfill({ headers: cors, json: { query: { pages: [{ imageinfo: [{
      thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/brisbane.jpg?utm_source=commons.wikimedia.org',
      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Brisbane.jpg',
      width: 1600, height: 1200,
      extmetadata: { CommonsMetadataExtension: { value: 1.2 }, Artist: { value: '<a>Photographer</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' },
        LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0/' } },
    }] }] } } })
  })
  let downloads = 0
  const image = await readFile('public/art/hero-day.webp')
  await context.route('https://thumb.wikimedia.org/**', route => {
    downloads++
    expect(new URL(route.request().url()).search).toBe('')
    return route.fulfill({ headers: cors, contentType: 'image/webp', body: image })
  })

  await page.goto('/')
  const hero = page.locator('.home-hero')
  const art = hero.locator('img.home-hero__art')
  const chip = hero.locator('.home-weather__trigger')
  await expect(hero).toHaveAttribute('data-city', 'dynamic')
  await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(chip).toContainText('Brisbane, Australia')
  await expect(chip).not.toContainText('Queensland')
  const height = (await hero.boundingBox())!.height
  await chip.click()
  await expect(hero.getByText('Brisbane, Queensland, Australia', { exact: true })).toBeVisible()
  await expect(hero.getByText('Photographer', { exact: false })).toBeVisible()
  await expect(hero.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible()
  expect((await hero.boundingBox())!.height).toBe(height)
  await page.keyboard.press('Escape')
  await selectLanguage(page, 'zh-CN')
  await expect(chip).toContainText('布里斯班，澳大利亚')
  expect(localization.some(url => url.searchParams.get('id') === '2174003' && url.searchParams.get('language') === 'zh')).toBe(true)
  await chip.click()
  await expect(hero.getByText('布里斯班，昆士兰州，澳大利亚', { exact: true })).toBeVisible()
  expect(lookups).toBe(3)
  expect(downloads).toBe(1)

  await page.evaluate(() => sessionStorage.setItem('test-offline', '1'))
  await page.reload()
  await expect(chip).toContainText('布里斯班，澳大利亚')
  await expect(hero).toHaveAttribute('data-city', 'dynamic')
  await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  expect(lookups).toBe(3)
  expect(downloads).toBe(1)
})

test('keeps the natural background when a city photo lookup fails', async ({ context, page }) => {
  await page.addInitScript(({ key, city }) => {
    localStorage.setItem('luna.language', 'en')
    localStorage.setItem(key, JSON.stringify({ mode: 'weather', location: city }))
  }, { key: WEATHER_PREFERENCES_KEY, city: brisbane })
  await context.route('https://api.open-meteo.com/**', route => route.abort())
  const failed = page.waitForResponse(response => response.url().startsWith('https://www.wikidata.org/') && response.status() === 503)
  await context.route('https://www.wikidata.org/**', route => route.fulfill({ status: 503, headers: cors }))
  await page.goto('/')
  await failed
  const hero = page.locator('.home-hero')
  await expect(hero).not.toHaveAttribute('data-city', 'dynamic')
  await expect.poll(() => hero.locator('img.home-hero__art').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(hero.locator('.home-weather__trigger')).toContainText('Brisbane, Australia')
})

test.describe('touch viewport', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 815 } })

  test('truncates a long city name and opens weather details without resizing the page', async ({ context, page }) => {
    const name = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch'
    await page.addInitScript(({ key, name }) => {
      localStorage.setItem('luna.language', 'en')
      localStorage.setItem(key, JSON.stringify({ mode: 'weather', location: {
        type: 'city', id: 2644080, name, countryCode: 'GB', nameLanguage: 'en',
        admin1: 'Wales', latitude: 53.22, longitude: -4.2,
      } }))
    }, { key: WEATHER_PREFERENCES_KEY, name })
    await context.route('https://www.wikidata.org/**', route => route.abort())
    await context.route('https://api.open-meteo.com/**', route => route.fulfill({
      headers: cors, json: { timezone: 'Europe/London',
        current: { time: Math.floor(Date.now() / 1000), weather_code: 45, is_day: 1, temperature_2m: 7 } },
    }))
    await page.goto('/')
    const hero = page.locator('.home-hero')
    const chip = hero.locator('.home-weather__trigger')
    await expect(hero).toHaveAttribute('data-source', 'live')
    await expect(chip).toHaveAccessibleName(`Fog · ${name}, United Kingdom`)
    const measure = () => chip.evaluate(button => {
      const hero = button.closest('.home-hero')!.getBoundingClientRect()
      const label = button.querySelector('.home-weather__place')!
      return { width: document.documentElement.scrollWidth, height: hero.height,
        widthRatio: button.getBoundingClientRect().width / hero.width,
        ellipsis: label.scrollWidth > label.clientWidth && getComputedStyle(label).textOverflow === 'ellipsis' }
    })
    const collapsed = await measure()
    expect(collapsed).toMatchObject({ width: 320, ellipsis: true })
    expect(collapsed.widthRatio).toBeLessThanOrEqual(.75)
    await chip.tap()
    await expect(hero.getByText(`${name}, Wales, United Kingdom`, { exact: true })).toBeVisible()
    expect(await measure()).toEqual(collapsed)
  })
})
