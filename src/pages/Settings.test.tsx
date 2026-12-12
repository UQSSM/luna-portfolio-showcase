import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { DEFAULT_SETTINGS, LunaDataProvider, newId } from '../data'
import { LunaDatabase } from '../data/database'
import { I18nProvider } from '../i18n'
import { PwaProvider } from '../pwa'
import Settings from './Settings'

it('defaults to 30 seconds and persists each other fade duration across remounts', async () => {
  const db = new LunaDatabase(`luna-settings-test-${newId()}`)
  await db.settings.put({ ...DEFAULT_SETTINGS, favorites: ['gentle-rain'] })
  const user = userEvent.setup({ delay: null })
  function mount() {
    return render(
      <MemoryRouter>
        <I18nProvider initialLanguage="en">
          <LunaDataProvider db={db}>
            <PwaProvider><Settings /></PwaProvider>
          </LunaDataProvider>
        </I18nProvider>
      </MemoryRouter>,
    )
  }
  const option = (seconds: number) => within(screen.getByRole('group', { name: 'Fade-out duration' }))
    .getByRole('radio', { name: `${seconds} seconds` })
  const databaseWait = { timeout: 5_000 }
  let app = mount()

  try {
    await waitFor(() => expect(option(30)).toBeEnabled(), databaseWait)
    expect(option(30)).toBeChecked()

    for (const seconds of [15, 60]) {
      await user.click(option(seconds))
      await waitFor(async () => {
        const stored = await db.settings.get('preferences')
        expect(stored?.audio.fadeSeconds).toBe(seconds)
        expect(stored?.favorites).toEqual(['gentle-rain'])
      }, databaseWait)

      app.unmount()
      app = mount()
      await waitFor(() => expect(option(seconds)).toBeChecked(), databaseWait)
    }
  } finally {
    app.unmount()
    await db.delete()
  }
}, 15_000)
