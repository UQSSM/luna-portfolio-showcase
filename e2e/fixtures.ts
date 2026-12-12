import { test as base, type Page } from '@playwright/test'
import { EXPERIENCE_STORAGE_KEY } from '../src/data/experience'

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript((key) => {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify({ choice: 'personal', mode: 'personal' }))
      }
    }, EXPERIENCE_STORAGE_KEY)
    await use(page)
  },
})

export function headerSettings(page: Page) {
  return page.locator('.top-bar-tools > button').first()
}

export async function selectLanguage(page: Page, language: string) {
  const controls = page.locator('.language-switch select')
  if (await headerSettings(page).count()) {
    await headerSettings(page).click()
    await controls.selectOption(language)
    await page.keyboard.press('Escape')
  } else {
    await controls.selectOption(language)
  }
}

export function mixerDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Sound mixer', exact: true })
}

export async function openMixer(page: Page) {
  await page.getByRole('button', { name: 'Open mixer', exact: true }).click()
  return mixerDialog(page)
}

export async function openTimer(page: Page) {
  await page.locator('.mini-player__timer').click()
  return mixerDialog(page).getByRole('region', { name: 'Sleep timer', exact: true })
}
