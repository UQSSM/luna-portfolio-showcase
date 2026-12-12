import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { LunaDataProvider, useLunaData } from './LunaData'
import { LunaDatabase, readRecords, writeSettings } from './database'
import { localDate } from './dates'
import { EXPERIENCE_STORAGE_KEY } from './experience'
import { newId, PERSONAL_DATA_CLEARED_EVENT, SLEEP_TIMER_STORAGE_KEY } from './models'

beforeEach(() => localStorage.removeItem(EXPERIENCE_STORAGE_KEY))

function ScopeControls() {
  const {
    ready, isDemo, reflections, settings, enterDemo, exitDemo, saveReflection,
    updateSettings, getPersonalBackup, savedMixes, saveMix, rememberMix, clearPersonalData, toggleMixFavorite,
  } = useLunaData()
  const [backupBlocked, setBackupBlocked] = useState(false)

  return (
    <>
      <p>{ready ? 'Ready' : 'Loading'}</p>
      <p>{isDemo ? 'Demo' : 'Personal'} reflections {reflections.length}</p>
      <p>{settings.favorites.join(', ')}</p>
      <p>Saved mixes {savedMixes.length}, recent mixes {settings.audio.recentMixes.length}</p>
      <p>Favorite mixes {savedMixes.filter((mix) => mix.favorite).length}</p>
      <button type="button" onClick={enterDemo}>Enter Demo</button>
      <button type="button" onClick={exitDemo}>Exit Demo</button>
      <button type="button" onClick={() => void saveReflection({
        id: newId(),
        date: localDate(),
        sleepQuality: 1,
        focus: 1,
      })}>Edit demo reflection</button>
      <button type="button" onClick={() => void updateSettings({ favorites: ['forest-night'] })}>Change favorites</button>
      <button type="button" onClick={async () => {
        const tracks = [{ id: 'forest-night', volume: 0.7, muted: false }]
        await saveMix({ name: 'Forest', tracks })
        await rememberMix({ tracks })
      }}>Save demo mix</button>
      {savedMixes[0] && <button type="button" onClick={() => void toggleMixFavorite(savedMixes[0].id)}>
        Favorite demo mix
      </button>}
      <button type="button" onClick={() => void getPersonalBackup().catch(() => setBackupBlocked(true))}>
        Export personal backup
      </button>
      <button type="button" onClick={() => void clearPersonalData()}>Clear personal data</button>
      {backupBlocked && <p>Export was blocked</p>}
    </>
  )
}

it('keeps demo writes in memory, blocks exporting them, and restores personal state', async () => {
  const db = new LunaDatabase(`luna-demo-test-${newId()}`)
  await writeSettings({ favorites: ['gentle-rain'] }, db)
  const user = userEvent.setup({ delay: null })
  const app = render(<LunaDataProvider db={db}><ScopeControls /></LunaDataProvider>)
  try {
    await screen.findByText('Personal reflections 0')
    await screen.findByText('Ready')
    expect(screen.getByText('gentle-rain')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Enter Demo' }))
    expect(screen.getByText('Demo reflections 14')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit demo reflection' }))
    await user.click(screen.getByRole('button', { name: 'Change favorites' }))
    expect(screen.getByText('forest-night')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save demo mix' }))
    expect(await screen.findByText('Saved mixes 1, recent mixes 1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Favorite demo mix' }))
    expect(await screen.findByText('Favorite mixes 1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Export personal backup' }))
    expect(await screen.findByText('Export was blocked')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Exit Demo' }))
    await waitFor(() => expect(screen.getByText('gentle-rain')).toBeInTheDocument())
    expect((await readRecords(db)).reflections).toEqual([])
    expect(screen.getByText('Saved mixes 0, recent mixes 0')).toBeInTheDocument()
    expect(screen.getByText('Favorite mixes 0')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enter Demo' }))
    expect(screen.getByText('gentle-rain, soft-piano')).toBeInTheDocument()
  } finally {
    app.unmount()
    await db.delete()
  }
}, 15_000)

it('clears the persisted timer and notifies the active player after personal data deletion', async () => {
  const db = new LunaDatabase(`luna-clear-test-${newId()}`)
  const user = userEvent.setup({ delay: null })
  const app = render(<LunaDataProvider db={db}><ScopeControls /></LunaDataProvider>)
  const onCleared = vi.fn()

  try {
    await screen.findByText('Ready')
    window.localStorage.setItem(SLEEP_TIMER_STORAGE_KEY, '{"status":"paused","remaining":60000}')
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, onCleared)
    await user.click(screen.getByRole('button', { name: 'Clear personal data' }))
    await waitFor(() => expect(onCleared).toHaveBeenCalledOnce())
    expect(window.localStorage.getItem(SLEEP_TIMER_STORAGE_KEY)).toBeNull()
  } finally {
    window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, onCleared)
    app.unmount()
    await db.delete()
  }
}, 15_000)
