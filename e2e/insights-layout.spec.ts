import { expect } from '@playwright/test'
import { EXPERIENCE_STORAGE_KEY } from '../src/data/experience'
import { selectLanguage, test } from './fixtures'

test('keeps four metrics and the primary chart visible before scrolling', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ choice: 'demo', mode: 'demo' }))
  }, EXPERIENCE_STORAGE_KEY)
  await page.goto('/insights')
  await selectLanguage(page, 'en')

  const range = page.getByRole('group', { name: 'Date range' })
  const metrics = page.locator('.insights-metrics')
  const scores = page.getByRole('region', { name: 'Sleep quality and focus' })
  const plot = scores.locator('.insights-chart .recharts-wrapper')
  await expect(range.getByRole('button', { name: '14 days' })).toHaveAttribute('aria-pressed', 'true')
  await expect(metrics.locator('dt')).toHaveCount(4)
  await expect(plot).toBeVisible()

  for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width <= 430 ? 760 : 860 })
    const readLayout = () => page.evaluate(() => {
      const grid = document.querySelector<HTMLElement>('.insights-metrics')!
      const chart = document.querySelector<HTMLElement>('#score-trend')!.closest('section')!
        .querySelector<HTMLElement>('.recharts-wrapper')!.getBoundingClientRect()
      const controls = document.querySelector<HTMLElement>('.insights-range')!.getBoundingClientRect()
      const streak = document.querySelector<HTMLElement>('.insights-streak')!.getBoundingClientRect()
      const mobileNavigation = document.querySelector<HTMLElement>('.mobile-nav')!.getBoundingClientRect()
      return {
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        streakBesideRange: streak.top < controls.bottom && streak.bottom > controls.top,
        visibleChartHeight: Math.min(chart.bottom, mobileNavigation.height ? mobileNavigation.top : innerHeight) - chart.top,
      }
    })
    await expect.poll(async () => (await readLayout()).overflow, { message: `${width}px` }).toBe(0)
    const layout = await readLayout()
    expect(layout.columns, `${width}px`).toBe(width >= 1024 ? 4 : 2)
    expect(layout.overflow, `${width}px`).toBe(0)
    expect(layout.streakBesideRange, `${width}px`).toBe(true)
    expect(layout.visibleChartHeight, `${width}px`).toBeGreaterThanOrEqual(100)
  }

  await scores.getByText('View check-in scores', { exact: true }).click()
  const rows = scores.getByRole('table').locator('tbody tr')
  await expect(rows).toHaveCount(14)
  await range.getByRole('button', { name: '7 days' }).click()
  await expect(rows).toHaveCount(7)
  await range.getByRole('button', { name: '30 days' }).click()
  await expect(rows).toHaveCount(14)
  await expect(metrics.getByText('of 30 days', { exact: true })).toBeVisible()
  await expect(page.locator('.insights-streak')).toContainText('14 days')
})

test('saves a sleep-only reflection and displays independent chart values', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
  await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'))
  await page.goto('/journal')
  const save = page.getByRole('button', { name: 'Save reflection', exact: true })
  await expect(save).toBeDisabled()
  await page.locator('input[name="sleep-quality"][value="4"]').check()
  await save.click()
  await expect(page.getByRole('button', { name: 'Edit reflection', exact: true })).toBeVisible()

  await page.goto('/insights')
  const trend = page.getByRole('region', { name: 'Sleep quality and focus' })
  const sleepPoint = trend.locator('.recharts-line-dots circle')
  await expect(sleepPoint).toHaveCount(1)
  await expect(trend.locator('.recharts-line-dots polygon')).toHaveCount(0)
  await sleepPoint.hover()
  await expect(trend.locator('.insights-tooltip')).toContainText('Sleep quality · 4')
  await expect(trend.locator('.insights-tooltip')).toContainText('Focus · Not recorded')
})
