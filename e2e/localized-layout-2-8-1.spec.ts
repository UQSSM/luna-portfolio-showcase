import { expect, test, type Page } from '@playwright/test'
import { selectLanguage } from './fixtures'

const languages = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW', 'es', 'fr', 'de']
const widths = [320, 375, 390, 430, 768, 1024, 1440]
const routes = ['/', '/relax', '/sounds', '/journal', '/insights', '/settings', '/privacy']

async function expectFitted(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  const horizontalOverflow = await page.locator(
    'main h1, .home-weather__trigger span, .home-hero h2, .sound-card h3, .welcome__actions .button, .account-card h2',
  ).evaluateAll(elements => elements.flatMap(element =>
    element.clientWidth && element.scrollWidth > element.clientWidth + 1 ? [element.textContent] : []))
  expect(horizontalOverflow).toEqual([])
}

for (const theme of ['dark', 'light']) {
  for (const width of widths) {
    test(`${theme} layout at ${width}px across all eight languages`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.setViewportSize({ width, height: 840 })
      await page.addInitScript(value => localStorage.setItem('luna.theme', value), theme)
      await page.goto('/')
      await expect(page.locator('.welcome h1')).toBeVisible()
      for (const language of languages) {
        await selectLanguage(page, language)
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        await expect(page.locator('.welcome__actions button')).toHaveCount(3)
        await expectFitted(page, width)
      }
      await page.locator('.welcome__actions button').first().click()
      for (const language of languages) {
        await selectLanguage(page, language)
        await expect(page.locator('.welcome__account .account-card')).toBeVisible()
        await expectFitted(page, width)
      }
      await page.locator('.welcome__account > button').last().click()
      const heights: number[] = []
      for (const route of routes) {
        await page.goto(route)
        await expect(page.locator('main h1').first()).toBeVisible()
        for (const language of languages) {
          await selectLanguage(page, language)
          await expectFitted(page, width)
          if (route === '/sounds') {
            const row = await page.locator('.sounds-hero__row').evaluate(element => {
              const title = element.querySelector('h1')!.getBoundingClientRect()
              const button = element.querySelector('a')!.getBoundingClientRect()
              return { sameLine: Math.abs(title.top + title.height / 2 - (button.top + button.height / 2)) < 2,
                fits: title.right <= button.left && button.right <= element.getBoundingClientRect().right + 1 }
            })
            expect(row).toEqual({ sameLine: true, fits: true })
          }
          if (route !== '/') continue
          const layout = await page.locator('.home-hero').evaluate(hero => {
            const weather = hero.querySelector('.home-weather__trigger')!.getBoundingClientRect()
            const content = hero.querySelector('.home-hero__content')!.getBoundingClientRect()
            return { height: hero.getBoundingClientRect().height, weatherBottom: weather.bottom, contentTop: content.top }
          })
          expect(layout.weatherBottom).toBeLessThanOrEqual(layout.contentTop)
          heights.push(layout.height)
        }
      }
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(24)
    })
  }
}
