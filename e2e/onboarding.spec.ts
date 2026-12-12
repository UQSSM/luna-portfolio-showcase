import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test'
import { EXPERIENCE_STORAGE_KEY } from '../src/data/experience'

function experienceFor(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), EXPERIENCE_STORAGE_KEY)
}

test('offers all three choices on a small first screen, translates them, and remembers direct use', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  const welcome = page.getByRole('heading', { name: '欢迎来到 Luna', exact: true })
  await expect(welcome).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(page.getByRole('button', { name: '体验演示模式', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '直接开始使用', exact: true })).toBeVisible()
  await expect.poll(() => page.locator('.welcome__art').evaluate((art: HTMLImageElement) => art.naturalWidth)).toBeGreaterThan(0)

  const language = page.locator('.language-switch select')
  await language.selectOption('en')
  await expect(page.getByRole('heading', { name: 'Welcome to Luna', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore Demo Mode', exact: true })).toBeInViewport()
  await page.getByRole('button', { name: 'Sign in or create an account', exact: true }).click()
  await expect(page.getByText(/cloud sync needs setup/i)).toBeVisible()
  await page.getByRole('button', { name: 'Back to welcome', exact: true }).click()
  const personal = page.getByRole('button', { name: 'Start Using Luna', exact: true })
  await expect(personal).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await personal.focus()
  await page.keyboard.press('Enter')

  await expect(page.getByRole('link', { name: 'Start Relaxing', exact: true })).toBeVisible()
  await expect(page.getByRole('main')).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByRole('button', { name: /demo/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Add a check-in', exact: true })).toBeVisible()
  expect(await experienceFor(page)).toEqual({ choice: 'personal', mode: 'personal' })

  await page.reload()
  await expect(page.getByRole('link', { name: 'Start Relaxing', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Welcome to Luna', exact: true })).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('restores Demo after a real browser restart and keeps the first choice when exiting', async ({ baseURL }, testInfo) => {
  const profile = await mkdtemp(join(tmpdir(), 'luna-onboarding-'))
  const launch = () => chromium.launchPersistentContext(profile, {
    ...testInfo.project.use.launchOptions,
    baseURL,
  })
  let context: BrowserContext | undefined

  try {
    context = await launch()
    let page = context.pages()[0] ?? await context.newPage()
    await page.goto('/')
    await page.locator('.language-switch select').selectOption('en')
    await page.getByRole('button', { name: 'Explore Demo Mode', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect(await experienceFor(page)).toBeNull()
    await dialog.getByRole('button', { name: 'Start demo', exact: true }).click()
    await expect(page).toHaveURL(/\/insights$/)
    await expect(page.getByText('DEMO MODE', { exact: true })).toBeVisible()
    await expect(page.locator('.recharts-wrapper').first()).toBeVisible()
    expect(await experienceFor(page)).toEqual({ choice: 'demo', mode: 'demo' })

    await page.reload()
    await expect(page.getByText('DEMO MODE', { exact: true })).toBeVisible()
    await context.close()
    context = await launch()
    page = context.pages()[0] ?? await context.newPage()
    await page.goto('/insights')
    await expect(page.getByText('DEMO MODE', { exact: true })).toBeVisible()
    await expect(page.locator('.recharts-wrapper').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Welcome to Luna', exact: true })).toHaveCount(0)

    await page.goto('/settings')
    await page.getByRole('button', { name: 'Return to personal data', exact: true }).click()
    await expect(page.getByText('DEMO MODE', { exact: true })).toHaveCount(0)
    expect(await experienceFor(page)).toEqual({ choice: 'demo', mode: 'personal' })
    await page.reload()
    await expect(page.getByRole('button', { name: 'Experience Demo', exact: true })).toBeVisible()
    await page.goto('/insights')
    await expect(page.getByText('Your first check-in starts the trend.', { exact: true })).toBeVisible()
  } finally {
    try {
      await context?.close()
    } finally {
      await rm(profile, { recursive: true, force: true })
    }
  }
})

test('recovers an invalid choice while preserving a direct route', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '{broken'), EXPERIENCE_STORAGE_KEY)
  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: '欢迎来到 Luna', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '直接开始使用', exact: true }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible()
  expect(await experienceFor(page)).toEqual({ choice: 'personal', mode: 'personal' })
})

test('reopens a legacy personal store when its welcome choice is absent', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
  await page.goto('/journal')
  await page.getByRole('button', { name: 'Start Using Luna', exact: true }).click()
  await page.getByRole('group', { name: 'Sleep quality', exact: true }).getByRole('radio', { name: '4', exact: true }).check()
  await page.getByRole('group', { name: 'Daily focus', exact: true }).getByRole('radio', { name: '3', exact: true }).check()
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Edit reflection', exact: true })).toBeVisible()
  await page.evaluate(key => localStorage.removeItem(key), EXPERIENCE_STORAGE_KEY)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Edit reflection', exact: true })).toBeVisible()
  await expect(page.locator('.welcome')).toHaveCount(0)
  await expect.poll(() => experienceFor(page)).toEqual({ choice: 'personal', mode: 'personal' })
})
