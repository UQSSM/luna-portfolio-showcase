import { expect, type Page } from '@playwright/test'
import { headerSettings, test } from './fixtures'

const routes = ['/', '/relax', '/sounds', '/journal', '/insights', '/settings', '/privacy']
const widths = [320, 375, 390, 430, 768, 1024, 1440]

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
})

function globalTheme(page: Page) {
  return page.getByRole('dialog', { name: 'Settings', exact: true }).getByRole('combobox', { name: 'Color theme', exact: true })
}

function paint(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector('main')!
    const card = main.querySelector('.surface')!
    return {
      text: getComputedStyle(main).color,
      surface: getComputedStyle(card).backgroundColor,
    }
  })
}

test('syncs theme controls, paints the saved theme before hydration, and tracks OS changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/settings')
  const html = page.locator('html')
  const header = globalTheme(page)
  const settings = page.getByRole('main').getByRole('combobox', { name: 'Color theme', exact: true })
  await expect(settings).toBeVisible()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  const darkPaint = await paint(page)

  await headerSettings(page).click()
  await header.selectOption('light')
  await page.keyboard.press('Escape')
  await expect(settings).toHaveValue('light')
  await expect(html).toHaveAttribute('data-theme', 'light')
  await expect.poll(async () => (await paint(page)).text).not.toBe(darkPaint.text)
  await expect.poll(async () => (await paint(page)).surface).not.toBe(darkPaint.surface)

  const appEntry = /\/src\/main\.tsx(?:\?.*)?$/
  let mainRequested = false
  let release = () => {}
  const pausedMain = new Promise<void>((resolve) => { release = resolve })
  await page.route(appEntry, async (route) => {
    mainRequested = true
    await pausedMain
    await route.continue()
  }, { times: 1 })
  try {
    await page.reload({ waitUntil: 'commit' })
    await expect.poll(() => mainRequested).toBe(true)
    await expect(header).toHaveCount(0)
    await expect(html).toHaveAttribute('data-theme', 'light')
  } finally {
    release()
  }
  await headerSettings(page).click()
  await expect(header).toHaveValue('light')
  await page.keyboard.press('Escape')
  await expect(settings).toHaveValue('light')

  await settings.selectOption('system')
  await headerSettings(page).click()
  await expect(header).toHaveValue('system')
  await page.keyboard.press('Escape')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html).toHaveAttribute('data-theme', 'dark')

  await headerSettings(page).click()
  await header.selectOption('dark')
  await page.keyboard.press('Escape')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(settings).toHaveValue('dark')
  await expect(html).toHaveAttribute('data-theme', 'dark')
})

for (const width of widths) {
  test(`fits all seven routes in light mode at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await page.goto('/')
    await headerSettings(page).click()
    await globalTheme(page).selectOption('light')
    await page.keyboard.press('Escape')

    for (const route of routes) {
      if (route !== '/') await page.goto(route)
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
        message: `Horizontal overflow at ${width}px on ${route}`,
      }).toBeLessThanOrEqual(0)
    }
  })
}
