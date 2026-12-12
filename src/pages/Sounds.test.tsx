import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AudioProvider } from '../audio'
import { MiniPlayer } from '../components/MiniPlayer'
import { MixerOverlayProvider } from '../components/MixerOverlay'
import { DEFAULT_SETTINGS, LunaDataProvider } from '../data'
import { LunaDatabase } from '../data/database'
import { I18nProvider } from '../i18n'
import { Sounds } from './Sounds'

function displaySounds(db: LunaDatabase) {
  return render(
    <I18nProvider initialLanguage="en">
      <MemoryRouter>
        <LunaDataProvider db={db}>
          <AudioProvider><MixerOverlayProvider><Sounds /><MiniPlayer /></MixerOverlayProvider></AudioProvider>
        </LunaDataProvider>
      </MemoryRouter>
    </I18nProvider>,
  )
}

async function showMixer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Open mixer' }))
  return within(screen.getByRole('dialog', { name: 'Sound mixer' }))
}

describe('Sounds', () => {
  it('filters the sound library and persists favorites across remounts', async () => {
    const db = new LunaDatabase('sounds-favorites-test')
    const user = userEvent.setup({ delay: null })
    const view = displaySounds(db)

    try {
      const library = within(screen.getByRole('region', { name: 'Sound library' }))
      const search = library.getByRole('searchbox', { name: 'Search sounds' })
      expect(library.getAllByRole('article')).toHaveLength(18)
      await user.click(library.getByRole('button', { name: /^Indoor$/ }))
      expect(library.getAllByRole('article')).toHaveLength(3)
      await user.type(search, 'window')
      expect(library.getAllByRole('article')).toHaveLength(1)
      expect(library.getByRole('article', { name: 'Gentle Window Rain' })).toBeInTheDocument()
      await user.clear(search)
      await user.click(library.getByRole('button', { name: /^Atmosphere$/ }))
      expect(library.getAllByRole('article')).toHaveLength(3)
      expect(library.queryByRole('article', { name: 'Ocean Waves' })).not.toBeInTheDocument()
      await user.type(search, 'piano')
      expect(library.getAllByRole('article')).toHaveLength(1)
      await user.clear(search)
      const piano = library.getByRole('article', { name: 'Soft Piano' })
      await user.click(within(piano).getByRole('button', { name: 'Add Soft Piano to favorites' }))
      expect(await within(piano).findByRole('button', { name: 'Remove Soft Piano from favorites' }, { timeout: 5_000 }))
        .toBeInTheDocument()

      await user.click(library.getByRole('button', { name: /^Favorites$/ }))
      expect(library.getAllByRole('article')).toHaveLength(1)
      expect(library.getByRole('article', { name: 'Soft Piano' })).toBeInTheDocument()

      view.unmount()
      const second = displaySounds(db)
      try {
        const reopenedLibrary = within(screen.getByRole('region', { name: 'Sound library' }))
        await user.click(reopenedLibrary.getByRole('button', { name: /^Favorites$/ }))
        const remove = await reopenedLibrary.findByRole('button', { name: 'Remove Soft Piano from favorites' }, { timeout: 5_000 })
        await user.click(remove)
        expect(await reopenedLibrary.findByRole('heading', { name: 'Your favorite sounds' }, { timeout: 5_000 }))
          .toBeInTheDocument()
      } finally {
        second.unmount()
      }
    } finally {
      view.unmount()
      await db.delete()
    }
  }, 15_000)

  it('hides retired sounds by default and still lets prior favorites use them', async () => {
    const db = new LunaDatabase('sounds-hidden-favorites-test')
    await db.settings.put({ ...DEFAULT_SETTINGS, favorites: ['whisper', 'forest-night', 'cafe-ambience', 'distant-waterfall'] })
    const user = userEvent.setup({ delay: null })
    const view = displaySounds(db)

    try {
      const library = within(screen.getByRole('region', { name: 'Sound library' }))
      const hiddenTitles = ['Whisper', 'Forest Night', 'Café Ambience', 'Distant Waterfall']
      for (const name of hiddenTitles) expect(library.queryByRole('article', { name })).not.toBeInTheDocument()
      expect(library.getByRole('article', { name: 'Strong Wind' })).toBeInTheDocument()
      expect(library.queryByRole('article', { name: 'Whistling Gusts' })).not.toBeInTheDocument()

      await user.click(library.getByRole('button', { name: /^Favorites$/ }))
      for (const name of hiddenTitles) expect(await library.findByRole('article', { name })).toBeInTheDocument()
      await user.click(library.getByRole('button', { name: 'Add Forest Night to mixer' }))
      expect(library.getByRole('button', { name: 'Remove Forest Night from mixer' })).toHaveTextContent('Added')
    } finally {
      view.unmount()
      await db.delete()
    }
  })

  it('renders independently adjustable tracks and communicates browser playback errors', async () => {
    const db = new LunaDatabase('sounds-browser-support-test')
    const view = displaySounds(db)
    const user = userEvent.setup()

    try {
      expect(screen.queryByRole('region', { name: 'Sound mixer' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Open mixer' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add Light Rain on Leaves to mixer' }))
      await user.click(screen.getByRole('button', { name: 'Add Ocean Waves to mixer' }))
      const mixer = await showMixer(user)
      expect(mixer.getByRole('heading', { name: 'Light Rain on Leaves' })).toBeInTheDocument()
      const rainVolume = mixer.getByRole('slider', { name: 'Light Rain on Leaves volume' })
      const oceanVolume = mixer.getByRole('slider', { name: 'Ocean Waves volume' })
      const rainCard = within(screen.getByRole('article', { name: 'Light Rain on Leaves' }))
      const libraryVolume = rainCard.getByRole('slider', { name: 'Adjust Light Rain on Leaves volume in the library' })
      expect(rainCard.getByText('Field recording')).toBeInTheDocument()
      const initialOceanVolume = oceanVolume.getAttribute('value')
      fireEvent.change(libraryVolume, { target: { value: '20' } })
      expect(rainVolume).toHaveValue('20')
      expect(libraryVolume).toHaveValue('20')
      expect(oceanVolume).toHaveValue(initialOceanVolume)
      await user.click(mixer.getByRole('button', { name: 'Mute Light Rain on Leaves' }))
      expect(mixer.getByRole('button', { name: 'Unmute Light Rain on Leaves' })).toHaveAttribute('aria-pressed', 'true')
      expect(rainVolume).toHaveValue('20')
      expect(await mixer.findByRole('alert')).toHaveTextContent('Sound playback is unavailable in this browser')
      const library = within(screen.getByRole('region', { name: 'Sound library' }))
      await user.click(library.getByRole('button', { name: 'Preview Fireplace' }))
      expect(mixer.getByRole('heading', { name: 'Light Rain on Leaves' })).toBeInTheDocument()
      expect(mixer.queryByRole('heading', { name: 'Fireplace' })).not.toBeInTheDocument()
      const removeRain = library.getByRole('button', { name: 'Remove Light Rain on Leaves from mixer' })
      expect(removeRain).toHaveTextContent('Added')
      await user.click(removeRain)
      expect(mixer.queryByRole('heading', { name: 'Light Rain on Leaves' })).not.toBeInTheDocument()
      expect(library.getByRole('button', { name: 'Add Light Rain on Leaves to mixer' })).toHaveTextContent('Add')
      expect(mixer.getByRole('heading', { name: 'Ocean Waves' })).toBeInTheDocument()
    } finally {
      view.unmount()
      await db.delete()
    }
  })

  it('saves, reloads, edits and deletes a mix', async () => {
    const db = new LunaDatabase('sounds-mix-crud-test')
    const user = userEvent.setup()
    await db.open()
    let view = displaySounds(db)

    try {
      await user.click(screen.getByRole('button', { name: 'Play Rainy Night' }))
      await user.click(screen.getByRole('button', { name: /^Save current mix$/ }))
      const newMix = within(screen.getByRole('dialog', { name: 'Save current mix' }))
      await user.type(newMix.getByRole('textbox', { name: 'Mix name' }), 'Rain for reading')
      await user.click(newMix.getByRole('button', { name: /^Save mix$/ }))
      expect(await screen.findByRole('button', { name: 'Play Rain for reading' }, { timeout: 5_000 })).toBeInTheDocument()

      view.unmount()
      view = displaySounds(db)
      await user.click(await screen.findByRole('button', { name: 'Edit Rain for reading' }, { timeout: 5_000 }))
      const editor = within(screen.getByRole('dialog', { name: 'Edit mix' }))
      const name = editor.getByRole('textbox', { name: 'Mix name' })
      await user.clear(name)
      await user.type(name, 'Rain for studying')
      fireEvent.change(editor.getByRole('slider', { name: 'Light Rain on Leaves volume' }), { target: { value: '48' } })
      await user.click(editor.getByRole('button', { name: 'Save mix' }))
      await user.click(await screen.findByRole('button', { name: 'Play Rain for studying' }, { timeout: 5_000 }))
      const mixer = await showMixer(user)
      expect(mixer.getByRole('slider', { name: 'Light Rain on Leaves volume' })).toHaveValue('48')

      await user.click(mixer.getByRole('button', { name: 'Close mixer' }))
      await user.click(screen.getByRole('button', { name: 'Delete Rain for studying' }))
      const confirmation = within(screen.getByRole('dialog', { name: 'Delete this mix?' }))
      await user.click(confirmation.getByRole('button', { name: /^Delete$/ }))
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Play Rain for studying' })).not.toBeInTheDocument(), { timeout: 5_000 })
    } finally {
      view.unmount()
      await db.delete()
    }
  }, 15_000)

  it('retains unavailable tracks when editing a historical mix', async () => {
    const db = new LunaDatabase('sounds-historical-mix-test')
    const id = '3a932acb-5f75-4da8-9ef0-d0d19a29b1b0'
    const unknown = { id: 'retired-ambient-track', volume: 0.37, muted: true }
    await db.soundMixes.add({
      id,
      name: 'Old mix',
      updatedAt: '2026-04-24T00:00:00.000Z',
      tracks: [{ id: 'gentle-rain', volume: 0.45, muted: false }, unknown],
    })
    const user = userEvent.setup({ delay: null })
    const view = displaySounds(db)

    try {
      const mixes = within(screen.getByRole('region', { name: 'My mixes' }))
      expect(await mixes.findByText(/This mix includes unavailable tracks/, undefined, { timeout: 5_000 }))
        .toBeInTheDocument()
      await user.click(mixes.getByRole('button', { name: 'Play Old mix' }))
      const mixer = await showMixer(user)
      expect(mixer.getByRole('slider', { name: 'Light Rain on Leaves volume' })).toHaveValue('45')

      await user.click(mixer.getByRole('button', { name: 'Close mixer' }))
      await user.click(mixes.getByRole('button', { name: 'Edit Old mix' }))
      const editor = within(screen.getByRole('dialog', { name: 'Edit mix' }))
      expect(editor.getByText('Unavailable sound (retired-ambient-track)')).toBeInTheDocument()
      const name = editor.getByRole('textbox', { name: 'Mix name' })
      await user.clear(name)
      await user.type(name, 'Archived mix')
      await user.click(editor.getByRole('button', { name: 'Save mix' }))
      await waitFor(async () => {
        expect(await db.soundMixes.get(id)).toMatchObject({
          name: 'Archived mix',
          tracks: expect.arrayContaining([unknown]),
        })
      }, { timeout: 5_000 })
      expect(await mixes.findByRole('button', { name: 'Play Archived mix' }, { timeout: 5_000 }))
        .toBeInTheDocument()
    } finally {
      view.unmount()
      await db.delete()
    }
  }, 15_000)

})
