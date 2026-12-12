import { expect } from '@playwright/test'
import { test } from './fixtures'

for (const width of [320, 1440]) {
  test(`offers the shared account menu across routes at ${width}px`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
    await page.setViewportSize({ width, height: 820 })
    for (const route of ['/', '/relax', '/sounds', '/journal', '/insights', '/settings', '/privacy']) {
      await page.goto(route)
      const trigger = page.getByRole('button', { name: 'Sign in / Register', exact: true })
      await expect(trigger).toBeVisible()
      const tools = page.locator('.top-bar-tools')
      expect(await tools.evaluate(element => element.getBoundingClientRect().right)).toBeLessThanOrEqual(width)
      await trigger.click()
      const panel = page.getByRole('dialog', { name: 'Account & cloud sync' })
      await expect(panel).toBeVisible()
      await expect(panel.getByText('Guest mode', { exact: true })).toBeVisible()
      await expect(panel.getByText(/cloud sync needs setup/i)).toBeVisible()
      await panel.getByRole('button', { name: 'Continue as a guest', exact: true }).click()
      await expect(panel).not.toBeVisible()
      await expect(trigger).toBeFocused()
    }
    await page.getByRole('button', { name: 'Sign in / Register', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Account & cloud sync' })).not.toBeVisible()
  })
}

test('keeps two 44px controls and dismisses settings by keyboard and backdrop', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 820 })
    await page.goto('/')
    const tools = page.locator('.top-bar-tools')
    const controls = tools.getByRole('button')
    await expect(controls).toHaveCount(2)
    for (const control of await controls.all()) {
      expect((await control.boundingBox())?.width).toBeGreaterThanOrEqual(44)
    }
    const trigger = tools.getByRole('button', { name: 'Settings', exact: true })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Settings', exact: true })
    await expect(dialog.getByRole('combobox', { name: 'Language' })).toBeVisible()
    await expect(dialog.getByRole('combobox', { name: 'Color theme' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await trigger.click()
    await page.mouse.click(3, 3)
    await expect(dialog).toBeHidden()
  }
})
