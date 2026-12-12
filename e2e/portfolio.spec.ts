import { readFile } from 'node:fs/promises'
import { expect, type Page } from '@playwright/test'
import { headerSettings, mixerDialog, openMixer, openTimer, selectLanguage, test } from './fixtures'

const date = new Date('2026-11-03T22:00:00Z')

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('luna.language')) localStorage.setItem('luna.language', 'en')
  })
})

function navigate(page: Page, label: string) {
  const navigation = label === 'Settings' || label === 'Privacy' ? 'Preferences' : 'Main navigation'
  return page.getByRole('navigation', { name: navigation, exact: true })
    .getByRole('link', { name: label, exact: true }).click()
}

function rating(page: Page, name: string, value: number) {
  return page.getByRole('group', { name, exact: true })
    .getByRole('radio', { name: String(value), exact: true })
}

async function exportBackup(page: Page) {
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click()
  const download = await downloadEvent
  return readFile(await download.path())
}

function nativePlayback(page: Page) {
  return expect.poll(() => page.evaluate(() => {
    const analyser = Reflect.get(window, 'lunaAudioAnalyser') as AnalyserNode | undefined
    if (!analyser) return false
    const samples = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(samples)
    return samples.some(sample => Math.abs(sample) > 0.001)
  }))
}

test('mixes and favorites soundscapes with real Web Audio', async ({ page }) => {
  // Tap the actual native output without replacing playback or synthesis.
  await page.addInitScript(() => {
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, source: AudioNode, argumentsList) {
        if (argumentsList[0] === source.context.destination) {
          const analyser = source.context.createAnalyser()
          Reflect.apply(connect, source, [analyser])
          Reflect.set(window, 'lunaAudioAnalyser', analyser)
        }
        return Reflect.apply(connect, source, argumentsList)
      },
    })
  })
  await page.goto('/')
  await page.getByRole('link', { name: /^Explore Sounds/ }).click()
  await expect(page).toHaveURL(/\/sounds$/)
  const mixer = mixerDialog(page)
  const library = page.getByRole('region', { name: 'Sound library', exact: true })
  const addTrack = (name: string) => library.getByRole('button', { name: `Add ${name} to mixer`, exact: true })
  const removeTrack = (name: string) => library.getByRole('button', { name: `Remove ${name} from mixer`, exact: true })
  await addTrack('Light Rain on Leaves').click()
  await addTrack('Ocean Waves').click()
  await openMixer(page)
  await expect(mixer.getByRole('slider', { name: 'Light Rain on Leaves volume', exact: true })).toBeVisible()
  await expect(mixer.getByRole('slider', { name: 'Ocean Waves volume', exact: true })).toBeVisible()
  await nativePlayback(page).toBe(true)

  const rainVolume = mixer.getByRole('slider', { name: 'Light Rain on Leaves volume', exact: true })
  const wavesVolume = mixer.getByRole('slider', { name: 'Ocean Waves volume', exact: true })
  const previousRain = Number(await rainVolume.inputValue())
  const previousWaves = await wavesVolume.inputValue()
  await rainVolume.press('ArrowLeft')
  const changedRain = await rainVolume.inputValue()
  expect(Number(changedRain)).toBeLessThan(previousRain)
  await expect(wavesVolume).toHaveValue(previousWaves)
  await mixer.getByRole('button', { name: 'Mute Light Rain on Leaves', exact: true }).click()
  await mixer.getByRole('button', { name: 'Unmute Light Rain on Leaves', exact: true }).click()
  await expect(rainVolume).toHaveValue(changedRain)

  await page.keyboard.press('Escape')
  await selectLanguage(page, 'es')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page).toHaveURL(/\/sounds$/)
  await selectLanguage(page, 'en')
  await openMixer(page)
  await expect(rainVolume).toHaveValue(changedRain)

  await mixer.getByRole('button', { name: 'Pause Light Rain on Leaves', exact: true }).click()
  await expect(mixer.getByRole('button', { name: 'Play Light Rain on Leaves', exact: true })).toBeVisible()
  await mixer.getByRole('button', { name: 'Play Light Rain on Leaves', exact: true }).click()

  await mixer.getByRole('button', { name: 'Pause all', exact: true }).click()
  await nativePlayback(page).toBe(false)
  await mixer.getByRole('button', { name: 'Play all', exact: true }).click()
  await nativePlayback(page).toBe(true)

  await page.keyboard.press('Escape')
  const windowRain = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/audio/window-rain.e9a26e7944464564.mp3')
  await library.getByRole('button', { name: 'Preview Gentle Window Rain', exact: true }).click()
  expect((await windowRain).status()).toBe(200)
  await expect(page.getByRole('complementary', { name: 'Global player' }).getByText('Previewing')).toBeVisible()
  await nativePlayback(page).toBe(true)
  await expect(addTrack('Gentle Window Rain')).toBeVisible()
  await library.getByRole('button', { name: 'Stop preview of Gentle Window Rain', exact: true }).click()
  await nativePlayback(page).toBe(false)
  await removeTrack('Ocean Waves').click()
  await addTrack('Ocean Waves').click()
  await openMixer(page)
  await expect(mixer.getByRole('slider', { name: 'Gentle Window Rain volume', exact: true })).toHaveCount(0)
  const playAll = mixer.getByRole('button', { name: 'Play all', exact: true })
  if (await playAll.count()) await playAll.click()
  await expect(mixer.getByRole('button', { name: 'Pause Ocean Waves', exact: true })).toBeVisible()
  await mixer.getByRole('button', { name: 'Remove Ocean Waves', exact: true }).click()
  await expect(wavesVolume).toHaveCount(0)
  await expect(rainVolume).toBeVisible()

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Add Light Rain on Leaves to favorites', exact: true }).click()
  await page.getByRole('button', { name: 'Favorites', exact: true }).click()
  const favorite = page.getByRole('button', { name: 'Remove Light Rain on Leaves from favorites', exact: true })
  await expect(favorite).toBeVisible()
  await expect(addTrack('Ocean Waves')).toHaveCount(0)
  await page.reload()
  await expect(favorite).toBeVisible()
})

test('saves, edits, replays and deletes a mix and restores a timer after reload', async ({ page }) => {
  await page.goto('/sounds')
  const mixer = mixerDialog(page)
  await page.getByRole('button', { name: 'Add Light Rain on Leaves to mixer', exact: true }).click()
  await page.getByRole('button', { name: 'Add Ocean Waves to mixer', exact: true }).click()
  await page.getByRole('button', { name: 'Save current mix', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Mix name', { exact: true }).fill('Evening study')
  await dialog.getByRole('button', { name: 'Save mix', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Play Evening study', exact: true })).toBeVisible()

  const timer = await openTimer(page)
  await timer.getByRole('combobox', { name: 'Timer duration', exact: true }).selectOption('15')
  await timer.getByRole('button', { name: 'Start timer', exact: true }).click()
  await timer.getByRole('button', { name: 'Pause timer', exact: true }).click()
  await page.reload()
  await openTimer(page)
  await timer.getByRole('button', { name: 'Resume timer', exact: true }).click()
  await expect(timer.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await navigate(page, 'Journal')
  await expect(page.getByRole('complementary', { name: 'Global player', exact: true })).toBeVisible()
  await navigate(page, 'Sounds')
  await openTimer(page)
  await timer.getByRole('button', { name: 'Cancel timer', exact: true }).click()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Edit Evening study', exact: true }).click()
  await dialog.getByLabel('Mix name', { exact: true }).fill('Rain & waves')
  await dialog.getByRole('button', { name: 'Save mix', exact: true }).click()
  await page.getByRole('button', { name: 'Play Rain & waves', exact: true }).click()
  await openMixer(page)
  await expect(mixer.getByRole('slider', { name: 'Light Rain on Leaves volume', exact: true })).toBeVisible()
  await expect(mixer.getByRole('slider', { name: 'Ocean Waves volume', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Delete Rain & waves', exact: true }).click()
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Play Rain & waves', exact: true })).toHaveCount(0)
})

test('completes a session, edits a reflection and restores personal data from a backup', async ({ page }) => {
  await page.clock.install({ time: date })
  await page.goto('/')
  await page.getByRole('link', { name: 'Start Relaxing', exact: true }).click()
  await expect(page).toHaveURL(/\/relax$/)
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await page.getByRole('button', { name: 'Breathing only', exact: true }).click()
  await page.getByRole('button', { name: 'Start session', exact: true }).click()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.clock.fastForward(65_000)
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'How are you feeling now?', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.clock.fastForward(61_000)
  await expect(page.getByRole('heading', { name: 'How are you feeling now?', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'More relaxed', exact: true }).click()
  await page.getByRole('button', { name: 'Save feedback', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'How are you feeling now?', exact: true })).toHaveCount(0)

  await navigate(page, 'Journal')
  await rating(page, 'Sleep quality', 4).check()
  await rating(page, 'Daily focus', 3).check()
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Edit reflection', exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Edit reflection', exact: true }).click()
  await expect(rating(page, 'Sleep quality', 4)).toBeChecked()
  await expect(rating(page, 'Daily focus', 3)).toBeChecked()
  await rating(page, 'Daily focus', 5).check()
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Edit reflection', exact: true })).toBeVisible()

  await navigate(page, 'Insights')
  await expect(page).toHaveURL(/\/insights$/)
  await expect(page.getByText('Average focus', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sleep quality and focus', exact: true })).toBeVisible()

  await navigate(page, 'Privacy')
  const original = await exportBackup(page)
  const backup = JSON.parse(original.toString('utf8'))
  expect(backup.sessions).toHaveLength(1)
  expect(backup.sessions[0]).toMatchObject({
    completed: true,
    durationSeconds: 60,
    feedback: 4,
    mode: 'breathing',
    reflectionDate: '2026-11-04',
  })
  expect(backup.dailyReflections).toHaveLength(1)
  expect(backup.dailyReflections[0]).toMatchObject({
    date: '2026-11-03',
    focus: 5,
    sleepQuality: 4,
  })

  await page.getByRole('button', { name: 'Delete personal data', exact: true }).click()
  await page.getByRole('button', { name: 'Delete permanently', exact: true }).click()
  await expect(page.getByText('Personal records and preferences were deleted from this browser.')).toBeVisible()
  const empty = JSON.parse((await exportBackup(page)).toString('utf8'))
  expect(empty.sessions).toEqual([])
  expect(empty.dailyReflections).toEqual([])

  await page.getByLabel('Select JSON backup', { exact: true }).setInputFiles({
    name: 'luna-backup.json',
    mimeType: 'application/json',
    buffer: original,
  })
  await page.getByRole('button', { name: 'Import backup', exact: true }).click()
  await expect(page.getByText('Imported • Sessions 1 · Reflections 1 · Mixes 0', { exact: true })).toBeVisible()
  const imported = JSON.parse((await exportBackup(page)).toString('utf8'))
  expect(imported.sessions).toEqual(backup.sessions)
  expect(imported.dailyReflections).toEqual(backup.dailyReflections)
})

test('keeps demo data out of personal insights and exports', async ({ page }) => {
  await page.clock.setFixedTime(date)
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Experience Demo', exact: true }).click()
  await expect(page.getByText('DEMO MODE', { exact: true })).toBeVisible()

  await expect(page).toHaveURL(/\/insights$/)
  await expect(page.getByText('Average focus', { exact: true })).toBeVisible()
  await expect(page.locator('.recharts-wrapper').first()).toBeVisible()
  await page.getByRole('button', { name: 'Exit Demo', exact: true }).click()
  await expect(page.getByText('DEMO MODE', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Your first check-in starts the trend.', { exact: true })).toBeVisible()

  await navigate(page, 'Privacy')
  const exported = JSON.parse((await exportBackup(page)).toString('utf8'))
  expect(exported.sessions).toEqual([])
  expect(exported.dailyReflections).toEqual([])
})

test('clearing personal data also resets the mixer and timer in another tab', async ({ page, context }) => {
  await page.goto('/privacy')
  const other = await context.newPage()
  await other.goto('/sounds')
  await other.getByRole('button', { name: 'Add Light Rain on Leaves to mixer', exact: true }).click()
  const mixer = await openMixer(other)
  await expect(mixer.getByText('Playing', { exact: true })).toBeVisible()
  await other.keyboard.press('Escape')
  const timer = await openTimer(other)
  await timer.getByRole('button', { name: 'Start timer', exact: true }).click()
  await expect(timer.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Delete personal data', exact: true }).click()
  await page.getByRole('button', { name: 'Delete permanently', exact: true }).click()
  await expect(other.getByRole('complementary', { name: 'Global player', exact: true })).toHaveCount(0)
  await expect(mixer.getByRole('slider', { name: 'Light Rain on Leaves volume', exact: true })).toHaveCount(0)
  await expect(timer.getByRole('button', { name: 'Start timer', exact: true })).toBeVisible()
  const backup = JSON.parse((await exportBackup(page)).toString('utf8'))
  expect(backup.settings.audio.recentMixes).toEqual([])
})

test('delivers at most one silent reminder per day across open tabs', async ({ context, page }) => {
  await page.clock.install({ time: date })
  await page.goto('/')
  await navigate(page, 'Settings')
  const enable = page.getByRole('switch', { name: 'Enable reminders', exact: true })
  const silent = page.getByRole('switch', { name: 'Silent mode', exact: true })
  await expect(enable).not.toBeChecked()
  await page.getByLabel('Reminder time', { exact: true }).fill('22:01')
  await silent.click()
  await expect(silent).toBeChecked()
  await enable.click()
  await expect(enable).toBeChecked()

  const otherTab = await context.newPage()
  await otherTab.clock.install({ time: date })
  await otherTab.goto('/settings')
  await expect(otherTab.getByRole('switch', { name: 'Enable reminders' })).toBeChecked()

  const getReminder = (tab: Page) => tab.getByRole('region', { name: 'Wind-down reminder', exact: true })
    .filter({ has: tab.getByRole('button', { name: 'Dismiss reminder', exact: true }) })
  await Promise.all([page, otherTab].map(tab => tab.clock.fastForward(120_000)))
  const visibleReminders = async () => {
    const shown = await Promise.all([page, otherTab].map(tab => getReminder(tab).isVisible()))
    return shown.filter(Boolean).length
  }
  await expect.poll(visibleReminders).toBe(1)

  const notifiedTab = await getReminder(page).isVisible() ? page : otherTab
  await getReminder(notifiedTab).getByRole('button', { name: 'Dismiss reminder' }).click()
  await Promise.all([page, otherTab].map(tab => tab.clock.fastForward(30_000)))
  await expect(getReminder(page)).toHaveCount(0)
  await expect(getReminder(otherTab)).toHaveCount(0)
})

test.describe('mobile navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('works across primary routes without horizontal overflow', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Mobile navigation' })
    await expect(nav).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden()
    expect(await page.evaluate(() => window.innerWidth)).toBe(390)
    const navBox = await nav.boundingBox()
    expect((navBox?.y ?? 0) + (navBox?.height ?? 0)).toBeGreaterThan(820)

    for (const [label, path] of [
      ['Relax', '/relax'],
      ['Sounds', '/sounds'],
      ['Journal', '/journal'],
      ['Insights', '/insights'],
      ['Home', '/'],
    ]) {
      await nav.getByRole('link', { name: label, exact: true }).click()
      await expect(page).toHaveURL(new URL(path, page.url()).href)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }

    await headerSettings(page).click()
    await page.getByRole('dialog').getByRole('link', { name: 'Preferences', exact: true }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await page.getByRole('link', { name: 'Manage your data', exact: true }).click()
    await expect(page).toHaveURL(/\/privacy$/)
  })
})
