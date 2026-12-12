import { expect } from '@playwright/test'
import { DEFAULT_SETTINGS, type Backup } from '../src/data/models'
import { test } from './fixtures'

test('shows three recent mixes and fits all five featured mixes without horizontal scrolling', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
  const exportedAt = '2026-12-01T09:42:00.000Z'
  const backup: Backup = {
    version: 3,
    exportedAt,
    sessions: [],
    dailyReflections: [],
    soundMixes: [],
    settings: {
      ...DEFAULT_SETTINGS,
      audio: {
        ...DEFAULT_SETTINGS.audio,
        recentMixes: ['Window study', 'Repeated study', 'Shore reading', 'Wind down', 'Older mix'].map((name, index) => ({
          name,
          usedAt: new Date(Date.parse(exportedAt) - index * 60_000).toISOString(),
          tracks: [{ id: ['ocean-waves', 'ocean-waves', 'gentle-rain', 'brown-noise', 'pink-noise'][index], volume: .65 - index / 10, muted: false }],
        })).reverse(),
      },
    },
  }
  await page.goto('/privacy')
  await page.getByLabel('Select JSON backup', { exact: true }).setInputFiles({
    name: 'luna-test-recents.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Import backup', exact: true }).click()
  await expect(page.getByText('Imported • Sessions 0 · Reflections 0 · Mixes 0', { exact: true })).toBeVisible()

  await page.goto('/')
  const featured = page.getByRole('region', { name: 'Recommended mixes', exact: true }).locator('.home-mixes__grid')
  const recent = page.getByRole('region', { name: 'Recently played mixes', exact: true })
  const recentButtons = recent.getByRole('button')
  const chip = page.locator('.home-weather__trigger')
  await expect(featured.getByRole('button')).toHaveCount(5)
  await expect(recentButtons).toHaveCount(3)
  await expect(recentButtons.nth(0)).toHaveAccessibleName('Play Window study')
  await expect(recentButtons.nth(2)).toHaveAccessibleName('Play Wind down')
  await expect(recent.getByRole('button', { name: 'Play Older mix' })).toHaveCount(0)

  const rowCount = (elements: HTMLElement[]) => new Set(elements.map((element) => Math.round(element.getBoundingClientRect().top))).size
  const widths = [320, 360, 375, 390, 400, 412, 430, 768, 1024, 1440, 1920]
  const fits = (element: HTMLElement) => element.scrollWidth <= element.clientWidth
  for (const width of widths) {
    await test.step('Home at ' + width + ' px', async () => {
      await page.setViewportSize({ width, height: 840 })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      expect(await featured.getByRole('button').evaluateAll(rowCount)).toBe(width <= 900 ? 2 : 1)
      expect(await recentButtons.evaluateAll(rowCount)).toBe(1)
      expect(await featured.evaluate(fits)).toBe(true)
      expect((await chip.boundingBox())?.height).toBeLessThanOrEqual(44)
    })
  }
  await page.goto('/sounds')
  const curated = page.locator('.sound-presets')
  const soundsRecent = page.getByRole('region', { name: 'Recently played', exact: true })
  const soundItems = soundsRecent.locator('.sound-saved-list > li')
  await expect(soundItems).toHaveCount(3)
  await expect(soundItems.nth(0)).toContainText('Window study')
  await expect(soundItems.nth(2)).toContainText('Wind down')
  await expect(curated.locator(':scope > li')).toHaveCount(5)
  for (const width of widths) {
    await page.setViewportSize({ width, height: 840 })
    expect(await soundItems.evaluateAll(rowCount)).toBe(1)
    expect(await curated.locator(':scope > li').evaluateAll(rowCount)).toBe(width <= 900 ? 2 : 1)
    expect(await curated.evaluate(fits)).toBe(true)
    expect(await soundsRecent.locator('ul').first().evaluate(fits)).toBe(true)
  }
})
