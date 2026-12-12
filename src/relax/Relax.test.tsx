import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider, useI18n } from '../i18n'
import { Relax } from '../pages/Relax'

type Track = { id: string; status: string; volume: number; owner: string | null; muted?: boolean }
type Input = { id: string; volume: number; muted?: boolean }

const { audio, saveSession, openMixer } = vi.hoisted(() => ({
  audio: {
    tracks: [] as Track[],
    owner: null as string | null,
    status: 'idle' as string,
    play: vi.fn<(id: string, owner?: string) => Promise<boolean>>(),
    pause: vi.fn<(id?: string, owner?: string) => void>(),
    stop: vi.fn<(id?: string, owner?: string) => void>(),
    pauseAll: vi.fn(),
    claimMix: vi.fn<(ids: readonly string[], owner: string) => Promise<boolean>>(),
    loadMix: vi.fn<(tracks: readonly Input[], identity?: unknown) => Promise<boolean>>(),
    mergeMix: vi.fn<(tracks: readonly Input[]) => Promise<string>>(),
    playOwnedMix: vi.fn<(tracks: readonly Input[], owner: string, mode: string) => Promise<string>>(),
    pauseOwnedMix: vi.fn<(owner: string) => void>(),
    stopOwnedMix: vi.fn<(owner: string) => void>(),
    audition: vi.fn<(tracks: readonly Input[], id: string) => Promise<boolean>>(),
    stopAudition: vi.fn(),
    auditionState: { id: null as string | null, status: 'idle' },
    maxTracks: 4,
    setTrackVolume: vi.fn(),
  },
  saveSession: vi.fn<(session: import('../data').Session) => Promise<void>>(async () => undefined),
  openMixer: vi.fn(),
}))

vi.mock('../audio', async (importOriginal) => ({
  ...await importOriginal<typeof import('../audio')>(),
  useAudio: () => audio,
}))

vi.mock('../data', async (importOriginal) => ({
  ...await importOriginal<typeof import('../data')>(),
  useLunaData: () => ({ isDemo: false, saveSession }),
}))

vi.mock('../components/MixerOverlay', () => ({ useMixerOverlay: () => ({ openMixer }) }))

function track(input: Input, owner: string | null = null, status = 'playing'): Track {
  return { ...input, owner, status }
}

function SwitchTestLanguage() {
  const { setLanguage } = useI18n()
  return <button onClick={() => setLanguage('de')}>Switch to German</button>
}

function relaxTree(route: string) {
  return (
    <I18nProvider initialLanguage="en">
      <MemoryRouter initialEntries={[route]}><Relax /><SwitchTestLanguage /></MemoryRouter>
    </I18nProvider>
  )
}

function renderRelax(route = '/relax') {
  return render(relaxTree(route))
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

async function startSession() {
  await act(async () => click('Start session'))
}

async function advance(milliseconds: number) {
  await act(async () => vi.advanceTimersByTimeAsync(milliseconds))
}

describe('Relax', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    audio.tracks = []
    audio.owner = null
    audio.status = 'idle'
    audio.auditionState = { id: null, status: 'idle' }
    audio.play.mockImplementation(async (id, owner) => {
      audio.owner = owner ?? null
      audio.status = 'playing'
      audio.tracks = [track({ id, volume: 0.55 }, audio.owner)]
      return true
    })
    audio.pause.mockImplementation((id, owner) => {
      audio.tracks = audio.tracks.map((item) => item.id === id && item.owner === owner ? { ...item, status: 'paused' } : item)
    })
    audio.stop.mockImplementation((id, owner) => {
      audio.tracks = audio.tracks.filter((item) => item.id !== id || item.owner !== owner)
      if (!audio.tracks.length) audio.owner = null
    })
    audio.pauseAll.mockImplementation(() => {
      audio.tracks = audio.tracks.map((item) => ({ ...item, status: 'paused' }))
    })
    audio.claimMix.mockImplementation(async (ids, owner) => {
      audio.tracks = audio.tracks.map((item) => ids.includes(item.id) ? { ...item, owner, status: 'playing' } : item)
      return audio.tracks.some((item) => item.owner === owner)
    })
    audio.pauseOwnedMix.mockImplementation((owner) => {
      audio.tracks = audio.tracks.map((item) => item.owner === owner ? { ...item, status: 'paused' } : item)
    })
    audio.stopOwnedMix.mockImplementation((owner) => {
      audio.tracks = audio.tracks.filter((item) => item.owner !== owner)
    })
    audio.loadMix.mockImplementation(async (inputs) => {
      audio.tracks = inputs.map((item) => track(item))
      return true
    })
    audio.mergeMix.mockImplementation(async (inputs) => {
      audio.tracks = [...audio.tracks, ...inputs.filter(({ id }) => !audio.tracks.some((item) => item.id === id)).map((item) => track(item))]
      return 'playing'
    })
    audio.playOwnedMix.mockImplementation(async (inputs, owner) => {
      audio.tracks = [...audio.tracks, ...inputs.filter(({ id }) => !audio.tracks.some((item) => item.id === id)).map((item) => track(item, owner))]
      return 'playing'
    })
    audio.audition.mockResolvedValue(true)
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'performance'] })
    vi.setSystemTime(new Date(2026, 10, 1, 22, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
    localStorage.removeItem('luna.language')
  })

  it('offers all mood recommendations, respects a manual override, and can skip mood', { timeout: 20_000 }, () => {
    renderRelax()
    const sound = screen.getByRole('combobox', { name: 'Soundscape' })
    expect(within(sound).queryByRole('option', { name: 'Forest Night' })).not.toBeInTheDocument()
    const moodRegion = within(screen.getByRole('region', { name: 'How are you feeling?' }))
    const chooseMood = (name: string) => fireEvent.click(moodRegion.getByRole('button', { name }))
    chooseMood('Calm')
    expect(sound).toHaveValue('soft-piano')
    chooseMood('A bit tense')
    expect(sound).toHaveValue('gentle-rain')
    chooseMood('Very tense')
    expect(sound).toHaveValue('ocean-waves')
    chooseMood('Overwhelmed')
    expect(sound).toHaveValue('gentle-rain')
    fireEvent.change(sound, { target: { value: 'window-rain' } })
    chooseMood('Calm')
    expect(sound).toHaveValue('window-rain')
    click('Use recommendation')
    expect(sound).toHaveValue('soft-piano')
    chooseMood('Not sure')
    expect(sound).toHaveValue('gentle-rain')
    chooseMood('Skip')
    expect(screen.getByRole('button', { name: 'Start session' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Calm' })).not.toBeInTheDocument()
  })

  it('pauses the timer and sound together, then saves one completed session with feedback', async () => {
    renderRelax('/relax?mood=very-tense')
    await startSession()
    const owner = audio.owner
    expect(owner).toBeTruthy()
    expect(audio.play).toHaveBeenCalledWith('ocean-waves', owner)
    expect(screen.getByText('Inhale')).toBeInTheDocument()
    await advance(6_000)
    expect(screen.getByText('Exhale')).toBeInTheDocument()
    click('Pause')
    expect(audio.pause).toHaveBeenCalledWith('ocean-waves', owner)
    await advance(30_000)
    expect(screen.getByText('0:54')).toBeInTheDocument()
    await act(async () => click('Resume'))
    expect(audio.claimMix).toHaveBeenCalledWith(['ocean-waves'], owner)
    await advance(54_000)
    expect(audio.stop).toHaveBeenCalledWith('ocean-waves', owner)
    expect(screen.getByRole('heading', { name: 'How are you feeling now?' })).toBeInTheDocument()
    expect(saveSession).toHaveBeenCalledTimes(1)
    const record = saveSession.mock.calls[0][0]
    expect(record).toMatchObject({ id: owner, completed: true, durationSeconds: 60, reflectionDate: '2026-11-02' })
    click('More relaxed')
    await act(async () => click('Save feedback'))
    expect(saveSession).toHaveBeenLastCalledWith({ ...record, feedback: 4 })
    expect(screen.getByText('Session and feedback saved.')).toBeInTheDocument()
  })

  it('can start sound-only from the library or restart and stop a short attempt', async () => {
    renderRelax('/relax?mode=sound&sound=forest-night')
    expect(screen.getByRole('combobox', { name: 'Soundscape' })).toHaveValue('forest-night')
    await startSession()
    const firstOwner = audio.owner
    expect(audio.play).toHaveBeenCalledWith('forest-night', firstOwner)
    expect(screen.queryByText('Inhale')).not.toBeInTheDocument()
    await advance(3_000)
    await act(async () => click('Restart'))
    expect(audio.stop).toHaveBeenCalledWith('forest-night', firstOwner)
    expect(screen.getByText('1:00')).toBeInTheDocument()
    click('Stop')
    expect(saveSession).toHaveBeenCalledTimes(2)
    expect(saveSession.mock.calls[0][0]).toMatchObject({ mode: 'sound', soundId: 'forest-night', completed: false, durationSeconds: 3 })
    expect(saveSession.mock.calls[1][0]).toMatchObject({ mode: 'sound', completed: false, durationSeconds: 0 })
    expect(saveSession.mock.calls[0][0].id).not.toBe(saveSession.mock.calls[1][0].id)
    expect(screen.queryByRole('heading', { name: 'How are you feeling now?' })).not.toBeInTheDocument()
  })

  it('supports custom breathing without audio and skips the feedback update', async () => {
    audio.tracks = [track({ id: 'soft-piano', volume: 0.6 }), track({ id: 'gentle-rain', volume: 0.35 })]
    audio.status = 'playing'
    renderRelax()
    click('Breathing only')
    click('Custom')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Inhale in seconds' }), { target: { value: '2' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Exhale in seconds' }), { target: { value: '5' } })
    click('Custom duration')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Minutes (1–30)' }), { target: { value: '1' } })
    await startSession()
    expect(audio.play).not.toHaveBeenCalled()
    expect(audio.pauseAll).toHaveBeenCalledOnce()
    expect(audio.tracks.map(({ id, volume }) => ({ id, volume }))).toEqual([{ id: 'soft-piano', volume: 0.6 }, { id: 'gentle-rain', volume: 0.35 }])
    await advance(60_000)
    await act(async () => click('Skip feedback'))
    expect(saveSession).toHaveBeenCalledTimes(1)
    expect(saveSession.mock.calls[0][0]).toMatchObject({ mode: 'breathing', inhaleSeconds: 2, exhaleSeconds: 5, plannedDurationSeconds: 60 })
    expect(screen.getByText('Session saved.')).toBeInTheDocument()
  })

  it('translates an active session without replacing its audio or changing persisted mood labels', async () => {
    renderRelax('/relax?mood=calm')
    await startSession()
    const owner = audio.owner
    click('Switch to German')
    expect(screen.getByRole('button', { name: 'Pausieren' })).toBeEnabled()
    expect(screen.getByText('Einatmen')).toBeInTheDocument()
    expect(audio.owner).toBe(owner)
    expect(audio.play).toHaveBeenCalledOnce()
    await advance(4_000)
    click('Beenden')
    expect(saveSession).toHaveBeenCalledWith(expect.objectContaining({ completed: false, durationSeconds: 4, mood: 'Calm' }))
  })

  it('reports a localized custom-duration error and focuses the relevant field', () => {
    renderRelax()
    click('Switch to German')
    click('Individuelle Dauer')
    const minutes = screen.getByRole('spinbutton', { name: 'Minuten (1–30)' })
    fireEvent.change(minutes, { target: { value: '0' } })
    click('Übung starten')
    expect(screen.getByRole('alert')).toHaveTextContent('Gib eine ganze Zahl von 1 bis 30 Minuten ein.')
    expect(minutes).toHaveFocus()
    expect(minutes).toHaveAttribute('aria-invalid', 'true')
    expect(audio.play).not.toHaveBeenCalled()
  })

  it('pauses practice if global playback is taken over and leaves the new mix intact on stop', async () => {
    const view = renderRelax()
    await startSession()
    const owner = audio.owner
    await advance(5_000)
    audio.owner = null
    audio.tracks = [track({ id: 'gentle-rain', volume: 0.55 }), track({ id: 'ocean-waves', volume: 0.5 })]
    view.rerender(relaxTree('/relax'))
    expect(screen.getByText('Audio was interrupted. Resume when you’re ready.')).toBeInTheDocument()
    await advance(30_000)
    expect(screen.getByText('0:55')).toBeInTheDocument()
    click('Stop')
    expect(audio.stop).toHaveBeenCalledWith('gentle-rain', owner)
    expect(audio.tracks).toHaveLength(2)
    expect(saveSession).toHaveBeenCalledWith(expect.objectContaining({ durationSeconds: 5, completed: false }))
  })

  it('continues the same clock when system media controls resume its sound', async () => {
    const view = renderRelax()
    await startSession()
    const owner = audio.owner
    await advance(5_000)
    audio.tracks = audio.tracks.map((item) => ({ ...item, status: 'paused' }))
    view.rerender(relaxTree('/relax'))
    expect(screen.getByRole('button', { name: 'Resume' })).toBeEnabled()
    await advance(3_000)
    audio.tracks = audio.tracks.map((item) => ({ ...item, status: 'playing' }))
    view.rerender(relaxTree('/relax'))
    expect(screen.getByRole('button', { name: 'Pause' })).toBeEnabled()
    await advance(2_000)
    click('Stop')
    expect(saveSession).toHaveBeenCalledWith(expect.objectContaining({ id: owner, durationSeconds: 7, completed: false }))
  })

  it('auditions independently, merges without duplicating existing tracks, and scopes session ownership', { timeout: 20_000 }, async () => {
    audio.tracks = [track({ id: 'gentle-rain', volume: 0.31 }), track({ id: 'soft-piano', volume: 0.42 })]
    renderRelax()
    click('Recommended mixes')
    const card = within(screen.getByRole('article', { name: 'Deep Sleep' }))
    expect(card.getByText('Brown Noise')).toBeInTheDocument()
    expect(card.getByText('Light Rain on Leaves')).toBeInTheDocument()
    fireEvent.click(card.getByRole('button', { name: 'Preview' }))
    expect(audio.audition).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'brown-noise' })]), 'relax-deep-sleep')
    expect(audio.tracks.map((item) => item.id)).toEqual(['gentle-rain', 'soft-piano'])

    fireEvent.click(card.getByRole('button', { name: 'Apply' }))
    expect(audio.mergeMix).not.toHaveBeenCalled()
    expect(audio.loadMix).not.toHaveBeenCalled()
    await act(async () => fireEvent.click(card.getByRole('button', { name: 'Add to current mix' })))
    expect(audio.tracks.map(({ id, volume }) => [id, volume])).toEqual([['gentle-rain', 0.31], ['soft-piano', 0.42], ['brown-noise', 0.57]])
    fireEvent.click(card.getByRole('button', { name: 'Edit current mix' }))
    expect(openMixer).toHaveBeenCalledWith('tracks')

    await startSession()
    expect(audio.claimMix).toHaveBeenCalledWith(['brown-noise'], expect.any(String))
    click('Pause')
    expect(audio.tracks.map(({ status }) => status)).toEqual(['playing', 'playing', 'paused'])
    click('Stop')
    expect(audio.tracks.map(({ id }) => id)).toEqual(['gentle-rain', 'soft-piano'])
    expect(saveSession).toHaveBeenCalledWith(expect.objectContaining({ soundPresetId: 'relax-deep-sleep', soundIds: ['gentle-rain', 'brown-noise'] }))
  })

  it('requires explicit replacement when a recipe exceeds available space', async () => {
    audio.tracks = ['soft-piano', 'gentle-rain', 'forest-night', 'fireplace'].map((id) => track({ id, volume: 0.5 }))
    renderRelax()
    click('Recommended mixes')
    const card = within(screen.getByRole('article', { name: 'Deep Sleep' }))
    fireEvent.click(card.getByRole('button', { name: 'Apply' }))
    expect(card.getByRole('button', { name: 'Add to current mix' })).toBeDisabled()
    expect(audio.tracks).toHaveLength(4)
    await act(async () => fireEvent.click(card.getByRole('button', { name: 'Replace current mix' })))
    expect(audio.loadMix).toHaveBeenCalledWith(expect.any(Array), { presetId: 'relax-deep-sleep' })
    expect(audio.tracks.map((item) => item.id)).toEqual(['brown-noise', 'gentle-rain'])
  })
})
