import { expect, type Page } from '@playwright/test'
import { test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
})

function mixerOverlay(page: Page) {
  return page.getByRole('dialog', { name: 'Sound mixer', exact: true })
}

function globalPlayer(page: Page) {
  return page.getByRole('complementary', { name: 'Global player', exact: true })
}

function openTab(page: Page, name: string) {
  return mixerOverlay(page).getByRole('tab', { name, exact: true }).click()
}

async function addOceanWaves(page: Page) {
  await page.goto('/sounds')
  await page.getByRole('button', { name: 'Add Ocean Waves to mixer', exact: true }).click()
  await expect(globalPlayer(page).getByText('Playing 1 of 1', { exact: true })).toBeVisible()
}

test('adds and manages a mix in the global overlay without leaving another route', async ({ page }) => {
  await addOceanWaves(page)
  const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true })
  await nav.getByRole('link', { name: 'Journal', exact: true }).click()
  await expect(page).toHaveURL(/\/journal$/)
  const player = globalPlayer(page)
  const mixer = mixerOverlay(page)
  const openMixer = player.getByRole('button', { name: 'Open mixer', exact: true })
  await expect(player.getByText('Playing 1 of 1', { exact: true })).toBeVisible()
  await openMixer.click()
  await expect(mixer).toBeVisible()
  await expect(page).toHaveURL(/\/journal$/)

  await openTab(page, 'Add sounds')
  const search = mixer.getByRole('searchbox', { name: 'Search sounds', exact: true })
  const filters = mixer.getByRole('group', { name: 'Filter soundscapes', exact: true })
  const rainCategory = mixer.getByRole('article', { name: 'Light Rain on Leaves', exact: true }).locator('.sound-card__category')
  const category = filters.getByRole('button', { name: (await rainCategory.innerText()).trim(), exact: true })
  await category.click()
  await expect(category).toHaveAttribute('aria-pressed', 'true')
  await search.fill('on leaves')
  await expect(mixer.getByRole('article', { name: 'Ocean Waves', exact: true })).toHaveCount(0)
  await mixer.getByRole('button', { name: 'Add Light Rain on Leaves to mixer', exact: true }).click()
  await expect(mixer.getByRole('button', { name: 'Remove Light Rain on Leaves from mixer', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/journal$/)

  await openTab(page, 'Tracks')
  const rainVolume = mixer.getByRole('slider', { name: 'Light Rain on Leaves volume', exact: true })
  await expect(rainVolume).toBeVisible()
  await rainVolume.press('ArrowLeft')
  const chosenVolume = await rainVolume.inputValue()
  await mixer.getByRole('button', { name: 'Pause Light Rain on Leaves', exact: true }).click()
  await mixer.getByRole('button', { name: 'Play Light Rain on Leaves', exact: true }).click()
  await openTab(page, 'Sound mixes')
  const saved = mixer.getByRole('region', { name: 'My mixes', exact: true })
  await saved.getByRole('button', { name: 'Save current mix', exact: true }).click()
  const saveDialog = page.getByRole('dialog', { name: 'Save current mix', exact: true })
  await saveDialog.getByLabel('Mix name', { exact: true }).fill('Library haven')
  await saveDialog.getByRole('button', { name: 'Save mix', exact: true }).click()

  await saved.getByRole('button', { name: 'Add Library haven to favorite mixes', exact: true }).click()
  await expect(saved.getByRole('button', { name: 'Remove Library haven from favorite mixes', exact: true })).toBeVisible()
  await saved.getByRole('button', { name: 'Edit Library haven', exact: true }).click()
  const editDialog = page.getByRole('dialog', { name: 'Edit mix', exact: true })
  await editDialog.getByLabel('Mix name', { exact: true }).fill('Library rain')
  await editDialog.getByRole('button', { name: 'Save mix', exact: true }).click()
  await expect(saved.getByRole('button', { name: 'Remove Library rain from favorite mixes', exact: true })).toBeVisible()
  await saved.getByLabel('View tracks for Library rain', { exact: true }).click()
  await expect(saved.getByText('Light Rain on Leaves', { exact: false })).toBeVisible()

  await openTab(page, 'Tracks')
  await mixer.getByRole('button', { name: 'Remove Light Rain on Leaves', exact: true }).click()
  await expect(rainVolume).toHaveCount(0)
  await openTab(page, 'Sound mixes')
  await saved.getByRole('button', { name: 'Play Library rain', exact: true }).click()
  await openTab(page, 'Tracks')
  await expect(rainVolume).toHaveValue(chosenVolume)

  await openTab(page, 'Sound mixes')
  await saved.getByRole('button', { name: 'Delete Library rain', exact: true }).click()
  await page.getByRole('dialog', { name: 'Delete this mix?', exact: true })
    .getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(saved.getByRole('button', { name: 'Play Library rain', exact: true })).toHaveCount(0)
  await expect(page).toHaveURL(/\/journal$/)

  await page.keyboard.press('Escape')
  await expect(mixer).toBeHidden()
  await expect(openMixer).toBeFocused()
  await expect(player.getByText('Playing 2 of 2', { exact: true })).toBeVisible()
  await player.getByRole('button', { name: 'Sleep timer', exact: true }).click()
  await expect(mixer.getByRole('tab', { name: 'Sleep timer', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(/\/journal$/)
})

test('previews full Relax recipes, then merges or replaces the current mix by choice', async ({ page }) => {
  test.setTimeout(90_000)
  await addOceanWaves(page)
  await page.getByRole('navigation', { name: 'Main navigation', exact: true })
    .getByRole('link', { name: 'Relax', exact: true }).click()
  await page.getByRole('button', { name: 'Recommended mixes', exact: true }).click()
  const forest = page.getByRole('article', { name: 'Forest Escape', exact: true })
  for (const name of ['Strong Wind', 'Morning Forest Birds', 'Mountain Stream']) {
    await expect(forest).toContainText(name)
  }
  await forest.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(globalPlayer(page).getByText('Previewing', { exact: true })).toBeVisible()
  await expect(globalPlayer(page).getByText('Playing 1 of 1', { exact: true })).toHaveCount(0)
  await forest.getByRole('button', { name: 'Stop preview', exact: true }).click()
  await expect(globalPlayer(page).getByText('Playing 0 of 1', { exact: true })).toBeVisible()
  await forest.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('button', { name: 'Add to current mix', exact: true }).click()
  await expect(globalPlayer(page).getByText('Playing 3 of 4', { exact: true })).toBeVisible()

  const mixer = mixerOverlay(page)
  const edit = page.getByRole('button', { name: 'Edit current mix', exact: true })
  await edit.click()
  for (const name of ['Ocean Waves', 'Strong Wind', 'Morning Forest Birds', 'Mountain Stream']) {
    await expect(mixer.getByRole('slider', { name: `${name} volume`, exact: true })).toBeVisible()
  }
  await mixer.getByRole('button', { name: 'Play Ocean Waves', exact: true }).click()
  await mixer.getByRole('button', { name: 'Close mixer', exact: true }).click()
  await expect(globalPlayer(page).getByText('Playing 4 of 4', { exact: true })).toBeVisible()

  const deepSleep = page.getByRole('article', { name: 'Deep Sleep', exact: true })
  await deepSleep.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('button', { name: 'Replace current mix', exact: true }).click()
  await expect(globalPlayer(page).getByText('Playing 2 of 2', { exact: true })).toBeVisible()
  await edit.click()
  const brownVolume = mixer.getByRole('slider', { name: 'Brown Noise volume', exact: true })
  await expect(brownVolume).toBeVisible()
  await brownVolume.press('ArrowLeft')
  const editedVolume = await brownVolume.inputValue()
  await expect(mixer.getByRole('slider', { name: 'Light Rain on Leaves volume', exact: true })).toBeVisible()
  await expect(mixer.getByRole('slider', { name: 'Ocean Waves volume', exact: true })).toHaveCount(0)
  await mixer.getByRole('button', { name: 'Close mixer', exact: true }).click()

  await page.getByRole('button', { name: 'Start session', exact: true }).click()
  await expect(page.getByRole('main').getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await expect(globalPlayer(page).getByText('Playing 2 of 2', { exact: true })).toBeVisible()
  await globalPlayer(page).getByRole('button', { name: 'Open mixer', exact: true }).click()
  await expect(brownVolume).toHaveValue(editedVolume)
  await expect(mixer.getByRole('button', { name: 'Remove Brown Noise', exact: true })).toBeDisabled()
  await mixer.getByRole('tab', { name: 'Add sounds', exact: true }).click()
  await expect(mixer.getByRole('region', { name: 'Sound library', exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(mixer.getByRole('button', { name: 'Remove Brown Noise from mixer', exact: true })).toBeDisabled()
  await expect(page).toHaveURL(/\/relax$/)
})

test.describe('global mixer on mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('keeps bottom navigation clear and dismisses the sheet with a downward touch drag', async ({ context, page }) => {
    await addOceanWaves(page)
    const navigation = page.getByRole('navigation', { name: 'Mobile navigation', exact: true })
    await navigation.getByRole('link', { name: 'Home', exact: true }).tap()
    await expect(page).toHaveURL(/\/$/)
    const player = globalPlayer(page)
    const playerBox = await player.boundingBox()
    const navBox = await navigation.boundingBox()
    expect(playerBox).not.toBeNull()
    expect(navBox).not.toBeNull()
    expect(playerBox!.y + playerBox!.height).toBeLessThanOrEqual(navBox!.y + 1)

    const mixer = mixerOverlay(page)
    await player.getByRole('button', { name: 'Open mixer', exact: true }).tap()
    await expect(mixer).toBeVisible()
    await expect(page).toHaveURL(/\/$/)
    const grip = await mixer.locator('.mixer-overlay__grip').boundingBox()
    expect(grip).not.toBeNull()

    const x = grip!.x + grip!.width / 2
    const y = grip!.y + grip!.height / 2
    const client = await context.newCDPSession(page)
    try {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 60 }] })
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 130 }] })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } finally {
      await client.detach()
    }
    await expect(mixer).toBeHidden()
    await expect(player.getByText('Playing 1 of 1', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('Relax mobile entry', () => {
  test.use({ isMobile: true, hasTouch: true })

  for (const { width, height } of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
    test(`starts a Relax session from the top half of the ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/relax')
      const start = page.getByRole('button', { name: 'Start session', exact: true })
      await expect(start).toBeVisible()
      await expect.poll(() => start.evaluate((button) => {
        const { left, top, width, height, bottom } = button.getBoundingClientRect()
        const point = document.elementFromPoint(left + width / 2, top + height / 2)
        return top >= 0 && bottom <= window.innerHeight / 2 && Boolean(point && button.contains(point))
      })).toBe(true)
      await start.tap()
      await expect(page.getByRole('main').getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
    })
  }
})
