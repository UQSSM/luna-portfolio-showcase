import { expect } from '@playwright/test'
import { headerSettings, selectLanguage, test } from './fixtures'

const paths = ['/', '/relax', '/sounds', '/journal', '/insights', '/settings', '/privacy']
const widths = [320, 375, 390, 430, 768, 1024, 1440]

test('defaults to Chinese, switches without navigation and persists the selected language', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(page.getByRole('link', { name: '开始放松', exact: true })).toBeVisible()

  await page.evaluate(() => Reflect.set(window, 'lunaLanguageProbe', true))
  await selectLanguage(page, 'en')
  await expect(page.getByRole('link', { name: 'Start Relaxing', exact: true })).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(window, 'lunaLanguageProbe'))).toBe(true)
  await expect(page).toHaveURL(/\/$/)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  for (const locale of ['ja', 'ko', 'zh-TW', 'es', 'fr', 'de', 'zh-CN']) {
    await selectLanguage(page, locale)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.locator('.home-date')).not.toBeEmpty()
  }
})

test('updates page content, document titles, dates and chart labels as language changes', async ({ page }) => {
  await page.goto('/')
  const chineseDate = await page.locator('.home-date').innerText()
  await selectLanguage(page, 'en')
  await expect(page.locator('.home-date')).not.toHaveText(chineseDate)
  for (const path of paths) {
    await page.goto(path)
    const heading = page.locator('main h1').first()
    await expect(heading).toBeVisible()
    const englishTitle = await page.title()
    const englishHeading = await heading.innerText()
    await selectLanguage(page, 'zh-CN')
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(heading).not.toHaveText(englishHeading)
    await expect(page).not.toHaveTitle(englishTitle)
    expect(new URL(page.url()).pathname).toBe(path)
    await selectLanguage(page, 'en')
  }

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Experience Demo', exact: true }).click()
  await expect(page.locator('.recharts-wrapper').first()).toBeVisible()
  const chartText = page.locator('.recharts-cartesian-axis-tick-value')
  await expect(chartText.first()).toBeVisible()
  const englishTicks = await chartText.allTextContents()
  await selectLanguage(page, 'zh-CN')
  await expect.poll(() => chartText.allTextContents()).not.toEqual(englishTicks)
})

for (const width of widths) {
  test(`fits all Luna pages at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    for (const path of paths) {
      await page.goto(path)
      await expect(page.locator('main h1').first()).toBeVisible()
      const { inner, documentWidth } = await page.evaluate(() => ({
        inner: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
      }))
      expect(documentWidth, `${width}px ${path}`).toBeLessThanOrEqual(inner)
    }
    await expect(headerSettings(page)).toBeVisible()
  })
}
