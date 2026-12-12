import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUDITION_SECONDS, AudioService, getUnavailableTrackIds } from './AudioService'
import { SYNTHESIZED_SOUNDS } from './catalog'
import * as recordings from './recordings'
import * as synthesis from './synthesis'

class FakeSource {
  buffer: AudioBuffer | null = null
  loop = false
  onended: (() => void) | null = null
  connect = vi.fn()
  disconnect = vi.fn()
  start = vi.fn()
  stop = vi.fn()
}

class FakeClock extends FakeSource {
  offset = { value: 0 }
}

class FakeAudioContext extends EventTarget {
  static current: FakeAudioContext
  state: AudioContextState = 'suspended'
  destination = {}
  currentTime = 0
  sources: FakeSource[] = []

  constructor() {
    super()
    FakeAudioContext.current = this
  }

  resume = vi.fn(async () => { this.state = 'running' })
  close = vi.fn(async () => { this.state = 'closed' })

  createGain = vi.fn(() => ({
    gain: {
      value: 1,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      setTargetAtTime: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  }))

  createWaveShaper = vi.fn(() => ({ curve: null as Float32Array | null, connect: vi.fn() }))
  createConstantSource = vi.fn(() => new FakeClock())

  createBuffer = vi.fn((numberOfChannels: number, frames: number, sampleRate: number) => ({
    duration: frames / sampleRate,
    length: frames,
    numberOfChannels,
    copyToChannel: vi.fn(),
  }))

  decodeAudioData = vi.fn(async (_data: ArrayBuffer) => ({
    duration: 4,
    length: 192_000,
    numberOfChannels: 2,
  } as AudioBuffer))

  createBufferSource() {
    const source = new FakeSource()
    this.sources.push(source)
    return source
  }
}

function fastSynthesis() {
  const samples = new Float32Array(576_000)
  vi.spyOn(synthesis, 'renderSoundscape').mockReturnValue({ samples, sampleRate: 24_000 })
}

beforeEach(() => {
  // Mixer and timer unit tests use the generated fixtures. Real files are checked in Chromium.
  vi.spyOn(recordings, 'getRecording').mockReturnValue(undefined)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.localStorage.clear()
})

describe('AudioService', () => {
  it('loads generated stereo buffers, adjusts master gain and resumes at the paused position', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    const service = new AudioService()
    const play = service.play('gentle-rain')
    const context = FakeAudioContext.current
    expect(service.getSnapshot()).toMatchObject({ trackId: 'gentle-rain', status: 'loading' })
    expect(context.resume).toHaveBeenCalledOnce()
    await expect(play).resolves.toBe(true)
    expect(context.createBuffer).toHaveBeenCalledWith(2, 576_000, 24_000)
    expect(context.createBuffer.mock.results[0].value.copyToChannel).toHaveBeenCalledTimes(2)
    expect(context.sources[0].loop).toBe(true)
    expect(context.sources[0].start).toHaveBeenCalledWith(0, 0)

    service.setVolume(0.25)
    const masterGain = context.createGain.mock.results[0].value
    expect(masterGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.25, 0, 0.025)
    expect(service.getSnapshot().masterVolume).toBe(0.25)
    context.currentTime = 9
    service.pause('ocean-waves')
    expect(service.getSnapshot().status).toBe('playing')
    service.pause('gentle-rain')
    expect(service.getSnapshot().status).toBe('paused')
    expect(context.sources[0].stop).toHaveBeenCalledOnce()

    context.currentTime = 12
    await expect(service.resume()).resolves.toBe(true)
    expect(context.sources[1].start).toHaveBeenCalledWith(12, 9)
    expect(context.createBuffer).toHaveBeenCalledOnce()
    service.stop()
    expect(service.getSnapshot()).toMatchObject({ trackId: null, status: 'idle' })
    service.dispose()
    expect(context.close).toHaveBeenCalledOnce()
  })

  it('starts up to four simultaneous native sources on one graph and rejects duplicate or excess tracks', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    const tracks = ['gentle-rain', 'ocean-waves', 'fireplace', 'soft-wind-chimes']

    for (const [index, id] of tracks.entries()) {
      await expect(service.addTrack(id, 0.65)).resolves.toBe(true)
      const context = FakeAudioContext.current
      expect(context.sources).toHaveLength(index + 1)
      expect(context.sources.every((source) => source.loop && source.stop.mock.calls.length === 0)).toBe(true)
      expect(context.createWaveShaper).toHaveBeenCalledOnce()
      expect(Math.max(...context.createWaveShaper.mock.results[0].value.curve!)).toBeLessThan(1)
    }

    await expect(service.addTrack('gentle-rain')).resolves.toBe(false)
    await expect(service.addTrack('white-noise')).resolves.toBe(false)
    expect(service.getSnapshot().tracks.map((track) => track.id)).toEqual(tracks)
    service.dispose()
  })

  it('controls track gains independently, restores mute levels and releases removed voices', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    await service.addTrack('gentle-rain', 0.7)
    await service.addTrack('ocean-waves', 0.3)
    const context = FakeAudioContext.current
    const rainGain = context.createGain.mock.results[3].value
    const waveGain = context.createGain.mock.results[5].value

    service.setTrackVolume('gentle-rain', 0.4)
    expect(rainGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.4, 0, 0.025)
    expect(waveGain.gain.setTargetAtTime).not.toHaveBeenCalled()
    service.toggleMute('gentle-rain')
    expect(rainGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.025)
    expect(service.getSnapshot().tracks[0]).toMatchObject({ volume: 0.4, muted: true })
    service.toggleMute('gentle-rain')
    expect(rainGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.4, 0, 0.025)

    service.removeTrack('gentle-rain')
    expect(context.sources[0].stop).toHaveBeenCalledWith(0.09)
    expect(context.sources[1].stop).not.toHaveBeenCalled()
    context.sources[0].onended?.()
    expect(context.sources[0].disconnect).toHaveBeenCalledOnce()
    expect(rainGain.disconnect).toHaveBeenCalledOnce()

    service.dispose()
    expect(context.sources[1].stop).toHaveBeenCalledOnce()
    expect(waveGain.disconnect).toHaveBeenCalledOnce()
  })

  it('pauses and resumes every source while keeping offsets and mix settings', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    await service.loadMix([
      { id: 'brown-noise', volume: 0.62, muted: true },
      { id: 'snowfall', volume: 0.33 },
      { id: 'mountain-wind', volume: 0.51 },
    ], { id: 'deep-sleep', presetId: 'deep-sleep' })
    const context = FakeAudioContext.current
    expect(service.getSnapshot()).toMatchObject({ mixId: 'deep-sleep', presetId: 'deep-sleep', status: 'playing' })
    context.currentTime = 7
    service.pauseTrack('brown-noise')
    expect(service.getSnapshot().tracks.map(({ status }) => status)).toEqual(['paused', 'playing', 'playing'])
    context.currentTime = 8
    service.pauseAll()
    expect(service.getSnapshot().tracks.every(({ status }) => status === 'paused')).toBe(true)

    context.state = 'suspended'
    context.currentTime = 11
    await expect(service.resumeAll()).resolves.toBe(true)
    expect(context.resume).toHaveBeenCalledTimes(2)
    expect(context.sources.slice(3).map(({ start }) => start.mock.calls[0])).toEqual([[11, 7], [11, 8], [11, 8]])
    expect(service.getSnapshot().tracks.map(({ volume, muted }) => [volume, muted])).toEqual([
      [0.62, true], [0.33, false], [0.51, false],
    ])
    expect(context.createBuffer).toHaveBeenCalledTimes(3)

    service.clearMix()
    expect(service.getSnapshot()).toMatchObject({ tracks: [], mixId: null, status: 'idle' })
    service.dispose()
  })

  it('validates loaded mixes before changing playback and prevents stale session controls taking over', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    await service.play('soft-piano', 'old-session')
    await expect(service.loadMix([
      { id: 'soft-piano', volume: 0.8 }, { id: 'soft-piano', volume: 0.8 },
    ])).resolves.toBe(false)
    expect(service.getSnapshot().owner).toBe('old-session')

    await service.loadMix([{ id: 'soft-piano', volume: 0.2 }], { id: 'user-mix', name: 'Quiet keys' })
    service.stop('soft-piano', 'old-session')
    service.pause('soft-piano', 'old-session')
    service.setTrackVolume('soft-piano', 1, 'old-session')
    expect(service.getSnapshot()).toMatchObject({
      owner: null, mixId: 'user-mix', mixName: 'Quiet keys', status: 'playing',
      tracks: [{ id: 'soft-piano', volume: 0.2, muted: false }],
    })
    service.setTrackVolume('soft-piano', 0.3)
    expect(service.getSnapshot().mixName).toBeNull()
    service.dispose()
  })

  it('ignores superseded synthesis when switching or stopping mid-load', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    const oldPlay = service.play('soft-piano')
    const newPlay = service.play('ocean-waves')
    await expect(oldPlay).resolves.toBe(false)
    await expect(newPlay).resolves.toBe(true)

    const context = FakeAudioContext.current
    expect(context.sources).toHaveLength(1)
    expect(service.getSnapshot()).toMatchObject({ trackId: 'ocean-waves', status: 'playing' })
    const stoppedPlay = service.play('white-noise')
    service.stop('white-noise')
    await expect(stoppedPlay).resolves.toBe(false)
    expect(context.sources).toHaveLength(1)
    expect(context.sources[0].stop).toHaveBeenCalledOnce()
    service.dispose()
  })

  it('keeps selected buffers while using a duration budget for the extended thunder loop', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    const short = new Float32Array(576_000)
    const long = new Float32Array(short.length * 2)
    const render = vi.spyOn(synthesis, 'renderSoundscape').mockImplementation((id) => ({
      samples: id === 'thunderstorm' ? long : short,
      sampleRate: 24_000,
    }))
    const service = new AudioService()
    await service.addTrack('gentle-rain')
    await service.addTrack('white-noise')
    await service.addTrack('flowing-river')
    await service.audition([{ id: 'thunderstorm', volume: 0.5 }])
    await service.audition([{ id: 'mountain-wind', volume: 0.5 }])

    render.mockClear()
    service.pauseTrack('gentle-rain')
    await service.resumeTrack('gentle-rain')
    expect(render).not.toHaveBeenCalled()
    await service.audition([{ id: 'thunderstorm', volume: 0.5 }])
    expect(render.mock.calls.map(([id]) => id)).toEqual(['thunderstorm', 'thunderstorm'])
    service.dispose()
  })

  it('exposes Web Audio startup failures and can retry when the API is available', async () => {
    vi.stubGlobal('AudioContext', undefined)
    fastSynthesis()
    const service = new AudioService()
    await expect(service.play('soft-wind-chimes')).resolves.toBe(false)
    expect(service.getSnapshot()).toMatchObject({ status: 'error', error: 'unavailable' })

    vi.stubGlobal('AudioContext', FakeAudioContext)
    await expect(service.resume()).resolves.toBe(true)
    expect(service.getSnapshot()).toMatchObject({ status: 'playing', error: null })
    service.dispose()
  })
})

describe('exclusive audition', () => {
  it('fades the current mix before previewing and keeps its selections, gains and timer', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    const main = service.loadMix([{ id: 'gentle-rain', volume: 0.37 }], { id: 'user-rain' })
    await vi.advanceTimersByTimeAsync(10)
    await expect(main).resolves.toBe(true)
    service.setVolume(0.49)
    service.startSleepTimer(15)
    const before = service.getSnapshot()
    const context = FakeAudioContext.current
    const sleep = context.createGain.mock.results[2].value

    const audition = service.audition([
      { id: 'gentle-rain', volume: 0.81 },
      { id: 'brown-noise', volume: 0.35, muted: true },
    ], { id: 'preset-deep' })
    expect(service.getSnapshot().auditionState.status).toBe('loading')
    await vi.advanceTimersByTimeAsync(10)
    await expect(audition).resolves.toBe(true)
    const after = service.getSnapshot()
    expect(after.auditionState).toEqual({
      id: 'preset-deep', trackIds: ['gentle-rain', 'brown-noise'], status: 'playing', error: null,
    })
    expect(after.tracks).toEqual(before.tracks.map((track) => ({ ...track, status: 'paused' })))
    expect(after.sleepTimer).toMatchObject({ status: 'running', deadline: before.sleepTimer.deadline })
    expect(after).toMatchObject({ mixId: 'user-rain', masterVolume: 0.49 })
    expect(context.resume).toHaveBeenCalledOnce()
    expect(context.sources).toHaveLength(3)
    expect(context.createBuffer).toHaveBeenCalledTimes(2)
    expect(context.sources[0].stop).toHaveBeenCalledWith(0.09)
    expect(context.sources[1].start).toHaveBeenCalledWith(0.09, 0)
    expect(context.sources[2].start).toHaveBeenCalledWith(0.09, 0)
    expect(context.sources[1].stop).toHaveBeenCalledWith(AUDITION_SECONDS + 0.09)
    expect(context.sources[2].stop).toHaveBeenCalledWith(AUDITION_SECONDS + 0.09)
    expect(context.createGain.mock.results[4].value.connect).toHaveBeenCalledWith(sleep)
    expect(context.createGain.mock.results[5].value.connect).toHaveBeenCalledWith(sleep)
    expect(context.createGain.mock.results[6].value.gain.value).toBe(0.81)
    expect(context.createGain.mock.results[7].value.gain.value).toBe(0)

    service.stopAudition('another-card')
    expect(service.getSnapshot().auditionState.status).toBe('playing')
    service.stopAudition('preset-deep')
    expect(service.getSnapshot().auditionState.status).toBe('idle')
    expect(service.getSnapshot().tracks).toBe(after.tracks)
    expect(service.getSnapshot().status).toBe('paused')
    expect(context.sources[0].start).toHaveBeenCalledOnce()
    context.sources[1].onended?.()
    context.sources[2].onended?.()
    expect(context.sources[1].disconnect).toHaveBeenCalledOnce()
    expect(context.sources[2].disconnect).toHaveBeenCalledOnce()
    expect(context.createGain.mock.results[5].value.disconnect).toHaveBeenCalledOnce()
    service.dispose()
  })

  it('discards a pending recorded preview when normal playback resumes', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const recording = { id: 'window-rain', freesoundId: 523405, status: 'ready', file: 'audio/window-rain.e9a26e7944464564.mp3', playback: 'loop', gain: 1 } as const
    vi.spyOn(recordings, 'getRecording').mockImplementation((id) => id === 'window-rain' ? recording : undefined)
    let releaseBuffer!: (buffer: AudioBuffer) => void
    const pendingBuffer = new Promise<AudioBuffer>((resolve) => { releaseBuffer = resolve })
    const decode = vi.spyOn(recordings, 'decodeRecording').mockReturnValueOnce(pendingBuffer)

    const service = new AudioService()
    const start = service.addTrack('brown-noise')
    await vi.advanceTimersByTimeAsync(10)
    await expect(start).resolves.toBe(true)
    const context = FakeAudioContext.current
    const preview = service.audition([{ id: 'window-rain', volume: 0.5 }])
    await vi.advanceTimersByTimeAsync(10)
    expect(decode).toHaveBeenCalledOnce()

    const resume = service.resumeAll()
    await vi.advanceTimersByTimeAsync(10)
    await expect(resume).resolves.toBe(true)
    releaseBuffer(await context.decodeAudioData(new ArrayBuffer(8)))
    await expect(preview).resolves.toBe(false)
    expect(context.sources).toHaveLength(2)
    expect(service.getSnapshot()).toMatchObject({ status: 'playing', auditionState: { status: 'idle' } })
    service.dispose()
  })

  it('cancels stale starts, auto-stops after eight seconds, and scopes playback failures to audition', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    const previous = service.audition([{ id: 'soft-piano', volume: 0.3 }])
    const current = service.audition([{ id: 'gentle-rain', volume: 0.4 }])
    await vi.advanceTimersByTimeAsync(10)
    await expect(previous).resolves.toBe(false)
    await expect(current).resolves.toBe(true)
    const context = FakeAudioContext.current
    expect(context.sources).toHaveLength(1)
    expect(service.getSnapshot()).toMatchObject({ tracks: [], status: 'idle', auditionState: { id: 'gentle-rain', status: 'playing' } })
    await vi.advanceTimersByTimeAsync(AUDITION_SECONDS * 1_000)
    expect(service.getSnapshot().auditionState.status).toBe('idle')
    expect(context.sources[0].disconnect).toHaveBeenCalledOnce()
    service.dispose()

    vi.stubGlobal('AudioContext', undefined)
    const unsupported = new AudioService()
    await expect(unsupported.audition([{ id: 'gentle-rain', volume: 0.4 }])).resolves.toBe(false)
    expect(unsupported.getSnapshot()).toMatchObject({ error: null, auditionState: { error: 'unavailable', status: 'error' } })
    unsupported.dispose()
  })
})

describe('scoped mixes and legacy tracks', () => {
  it('merges up to four voices and leaves overlaps and unrelated playback under their original control', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    await service.loadMix([
      { id: 'ocean-waves', volume: 0.8 }, { id: 'gentle-rain', volume: 0.24, muted: true },
    ])
    const tooMany = [
      { id: 'soft-piano', volume: 0.2 }, { id: 'forest-night', volume: 0.3 }, { id: 'white-noise', volume: 0.4 },
    ]
    const before = service.getSnapshot()
    await expect(service.playOwnedMix(tooMany, 'practice', 'merge')).resolves.toBe('limit')
    expect(service.getSnapshot()).toBe(before)

    await expect(service.playOwnedMix([
      { id: 'gentle-rain', volume: 0.8 },
      { id: 'forest-night', volume: 0.45 },
      { id: 'soft-piano', volume: 0.51 },
    ], 'practice', 'merge')).resolves.toBe('playing')
    expect(service.getSnapshot().tracks).toMatchObject([
      { id: 'ocean-waves', owner: null, volume: 0.8 },
      { id: 'gentle-rain', owner: null, volume: 0.24, muted: true },
      { id: 'forest-night', owner: 'practice', volume: 0.45 },
      { id: 'soft-piano', owner: 'practice', volume: 0.51 },
    ])

    service.pauseOwnedMix('practice')
    expect(service.getSnapshot().tracks.map(({ status }) => status)).toEqual(['playing', 'playing', 'paused', 'paused'])
    await expect(service.resumeOwnedMix('practice')).resolves.toBe(true)
    service.stopOwnedMix('practice')
    expect(service.getSnapshot()).toMatchObject({
      owner: null, tracks: [{ id: 'ocean-waves', status: 'playing' }, { id: 'gentle-rain', status: 'playing' }],
    })
    expect(FakeAudioContext.current.sources.slice(0, 2).every((source) => source.stop.mock.calls.length === 0)).toBe(true)
    service.dispose()
  })

  it('claims chosen existing playback without reloading the edited voices', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    await service.addTrack('gentle-rain')
    await service.mergeMix([{ id: 'brown-noise', volume: 0.58 }])
    service.setTrackVolume('brown-noise', 0.22)
    service.toggleMute('brown-noise')
    const context = FakeAudioContext.current
    await expect(service.claimMix(['unknown', 'brown-noise'], 'practice')).resolves.toBe(true)
    expect(context.sources).toHaveLength(2)
    expect(service.getSnapshot().tracks[1]).toMatchObject({ owner: 'practice', volume: 0.22, muted: true })
    service.stop(undefined, 'practice')
    expect(service.getSnapshot().tracks).toMatchObject([{ id: 'gentle-rain', owner: null }])
    expect(context.sources[0].stop).not.toHaveBeenCalled()
    service.dispose()
  })

  it('reports missing sounds, rescues the compatible part of a recipe and never replaces audio with an empty recipe', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    await service.addTrack('ocean-waves')
    const unknown = { id: 'retired-sound', volume: 0.4 }
    const before = service.getSnapshot()
    expect(getUnavailableTrackIds([unknown, unknown, { id: 'soft-piano', volume: 0.2 }])).toEqual(['retired-sound'])
    await expect(service.loadMix([unknown])).resolves.toBe(false)
    expect(service.getSnapshot()).toBe(before)
    await expect(service.loadMix([unknown, { id: 'soft-piano', volume: 0.2 }], { name: 'Archived mix' })).resolves.toBe(true)
    expect(service.getSnapshot()).toMatchObject({
      mixName: 'Archived mix', tracks: [{ id: 'soft-piano', volume: 0.2, status: 'playing' }],
    })
    service.dispose()
  })
})

describe('sleep timer', () => {
  const storageKey = 'luna.sleepTimer.test'

  it('counts down against absolute time and pauses, resumes, cancels and resets without drift', async () => {
    vi.useFakeTimers()
    const service = new AudioService()
    service.setTimerScope(storageKey)
    const start = Date.now()

    expect(service.startSleepTimer(0)).toBe(false)
    expect(service.startSleepTimer(181)).toBe(false)
    expect(service.startSleepTimer(15)).toBe(true)
    expect(service.getSnapshot().sleepTimer).toEqual({ status: 'running', deadline: start + 900_000, remainingMs: 900_000 })
    await vi.advanceTimersByTimeAsync(3_000)
    service.pauseSleepTimer()
    expect(service.getSnapshot().sleepTimer).toEqual({ status: 'paused', deadline: null, remainingMs: 897_000 })
    await vi.advanceTimersByTimeAsync(11_000)
    expect(service.getSnapshot().sleepTimer.remainingMs).toBe(897_000)
    service.resumeSleepTimer()
    expect(service.getSnapshot().sleepTimer.deadline).toBe(start + 911_000)
    service.startSleepTimer(1)
    expect(service.getSnapshot().sleepTimer.deadline).toBe(start + 74_000)
    service.cancelSleepTimer()
    expect(service.getSnapshot().sleepTimer).toMatchObject({ status: 'idle', remainingMs: 0 })
    expect(window.localStorage.getItem(storageKey)).toBeNull()
    service.dispose()
  })

  it('plans global fade on the native audio clock, updates countdown and stops all sources at the end', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    const loading = service.loadMix([{ id: 'gentle-rain', volume: 0.7 }, { id: 'thunderstorm', volume: 0.2 }])
    await vi.advanceTimersByTimeAsync(10)
    await expect(loading).resolves.toBe(true)
    const context = FakeAudioContext.current
    const sleepGain = context.createGain.mock.results[2].value

    service.startSleepTimer(1)
    expect(sleepGain.gain.setValueAtTime).toHaveBeenCalledWith(1, 60)
    expect(sleepGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 90)
    expect(context.createConstantSource.mock.results[0].value.stop).toHaveBeenCalledWith(90)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(service.getSnapshot()).toMatchObject({
      tracks: [{ status: 'playing' }, { status: 'playing' }],
      fading: true, sleepTimer: { status: 'fading', remainingMs: 30_000 },
    })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(context.sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true)
    expect(context.sources.every((source) => source.disconnect.mock.calls.length === 1)).toBe(true)
    expect(service.getSnapshot()).toMatchObject({ tracks: [], fading: false, sleepTimer: { status: 'idle' } })
    service.dispose()
  })

  it('restores pending and paused timer state but expires stale timers after refresh or a suspended page', async () => {
    vi.useFakeTimers()
    const before = new AudioService()
    before.setTimerScope(storageKey)
    before.startSleepTimer(1)
    await vi.advanceTimersByTimeAsync(13_000)
    before.dispose()

    const refreshed = new AudioService()
    refreshed.setTimerScope(storageKey)
    expect(refreshed.getSnapshot().sleepTimer).toMatchObject({ status: 'running', remainingMs: 47_000 })
    expect(refreshed.getSnapshot().tracks).toHaveLength(0)
    refreshed.pauseSleepTimer()
    refreshed.dispose()

    const paused = new AudioService()
    paused.setTimerScope(storageKey)
    expect(paused.getSnapshot().sleepTimer).toMatchObject({ status: 'paused', remainingMs: 47_000 })
    paused.resumeSleepTimer()
    paused.dispose()
    vi.setSystemTime(Date.now() + 120_000)

    const expired = new AudioService()
    expired.setTimerScope(storageKey)
    expect(expired.getSnapshot().sleepTimer.status).toBe('idle')
    expect(window.localStorage.getItem(storageKey)).toBeNull()
    expired.dispose()
  })

  it('keeps Demo timer separate and catches up or cancels fades that cross suspended wall time', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', FakeAudioContext)
    fastSynthesis()
    const service = new AudioService()
    service.setTimerScope(storageKey)
    service.startSleepTimer(60)
    const original = service.getSnapshot().sleepTimer.deadline
    service.setTimerScope(null)
    expect(service.getSnapshot().sleepTimer.status).toBe('idle')
    service.startSleepTimer(1)
    service.setTimerScope(storageKey)
    expect(service.getSnapshot().sleepTimer.deadline).toBe(original)

    const play = service.addTrack('ocean-waves')
    await vi.advanceTimersByTimeAsync(10)
    await expect(play).resolves.toBe(true)
    service.fadeOut(15)
    expect(service.getSnapshot().sleepTimer).toMatchObject({ status: 'fading', remainingMs: 15_000 })
    service.cancelSleepTimer()
    expect(service.getSnapshot().status).toBe('playing')
    expect(service.getSnapshot().fading).toBe(false)
    service.startSleepTimer(1)
    vi.setSystemTime(Date.now() + 100_000)
    service.checkTimer()
    expect(service.getSnapshot()).toMatchObject({ tracks: [], sleepTimer: { status: 'idle' } })
    service.dispose()
  })
})

describe('recording playback', () => {
  beforeEach(() => { vi.stubGlobal('AudioContext', FakeAudioContext) })

  function readyRecording(playback: 'once' | 'loop' = 'once') {
    vi.mocked(recordings.getRecording).mockImplementation((id) => id === 'gentle-rain' ? {
      id,
      freesoundId: 851873,
      status: 'ready',
      playback,
      gain: 0.5,
      file: 'audio/light-rain.012345abcdef.mp3',
    } : undefined)
  }

  function audioResponse() {
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'audio/mpeg' } })
  }

  it('calibrates individual recordings and synthesized sources before user volume', async () => {
    fastSynthesis()
    vi.stubGlobal('fetch', vi.fn(async () => audioResponse()))
    vi.mocked(recordings.getRecording).mockImplementation(id => id === 'mountain-wind' ? {
      id, freesoundId: 170439, file: 'audio/wind.012345abcdef.mp3', gain: 1, playback: 'once', status: 'ready',
    } : undefined)
    const sources = { 'mountain-wind': 2.15, 'white-noise': 0.38, 'pink-noise': 0.43,
      'brown-noise': 0.48, 'soft-wind-chimes': 0.43, 'soft-piano': 0.63, 'ambient-strings': 0.60 }
    for (const [id, calibration] of Object.entries(sources)) {
      const service = new AudioService()
      try {
        await expect(service.addTrack(id, 0.8)).resolves.toBe(true)
        const gain = FakeAudioContext.current.createGain.mock.results[3].value.gain
        expect(gain.value).toBeCloseTo(0.8 * calibration)
        service.setTrackVolume(id, 1)
        expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(calibration, 0, 0.025)
      } finally {
        service.dispose()
      }
    }
  })

  it('loads the local recording on demand and preserves gain, offsets and one-shot replay', async () => {
    readyRecording()
    const request = vi.fn(async () => audioResponse())
    vi.stubGlobal('fetch', request)
    const service = new AudioService()

    try {
      expect(request).not.toHaveBeenCalled()
      await expect(service.addTrack('gentle-rain', 0.8)).resolves.toBe(true)
      const context = FakeAudioContext.current
      expect(request).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}audio/light-rain.012345abcdef.mp3`, {
        signal: expect.any(AbortSignal),
      })
      expect(context.decodeAudioData).toHaveBeenCalledOnce()
      expect(context.createBuffer).not.toHaveBeenCalled()
      expect(context.sources[0].loop).toBe(false)
      const rainGain = context.createGain.mock.results[3].value.gain
      expect(rainGain.value).toBe(0.4)
      service.setTrackVolume('gentle-rain', 0.5)
      expect(rainGain.setTargetAtTime).toHaveBeenLastCalledWith(0.25, 0, 0.025)

      context.currentTime = 1
      service.pauseTrack('gentle-rain')
      await expect(service.resumeTrack('gentle-rain')).resolves.toBe(true)
      expect(context.sources[1].start).toHaveBeenCalledWith(1, 1)
      context.sources[0].onended?.()
      expect(service.getSnapshot().status).toBe('playing')
      context.sources[1].onended?.()
      expect(service.getSnapshot().status).toBe('paused')
      context.currentTime = 4
      await expect(service.resumeTrack('gentle-rain')).resolves.toBe(true)
      expect(context.sources[2].start).toHaveBeenCalledWith(4, 0)
      expect(request).toHaveBeenCalledOnce()
    } finally {
      service.dispose()
    }
  })

  it('reuses the native decode when a recording preview interrupts the same track loading', async () => {
    readyRecording('loop')
    let finish!: (response: Response) => void
    const request = vi.fn(() => new Promise<Response>((resolve) => { finish = resolve }))
    vi.stubGlobal('fetch', request)
    const service = new AudioService()

    try {
      const main = service.addTrack('gentle-rain', 0.6)
      await vi.waitFor(() => expect(request).toHaveBeenCalledOnce())
      const audition = service.audition([{ id: 'gentle-rain', volume: 0.8 }])
      finish(audioResponse())
      await expect(Promise.all([main, audition])).resolves.toEqual([false, true])
      const context = FakeAudioContext.current
      expect(context.decodeAudioData).toHaveBeenCalledOnce()
      expect(context.sources).toHaveLength(1)
      expect(context.sources[0].loop).toBe(true)
      expect(context.sources[0].stop).toHaveBeenCalledWith(AUDITION_SECONDS)
      service.stopAudition()
      expect(service.getSnapshot()).toMatchObject({ status: 'paused', tracks: [{ volume: 0.6 }] })
      await expect(service.resumeTrack('gentle-rain')).resolves.toBe(true)
      expect(context.sources[1].start).toHaveBeenCalledWith(0.09, 0)
      expect(context.decodeAudioData).toHaveBeenCalledOnce()
    } finally {
      service.dispose()
    }
  })

  it('reports an unavailable recording and allows retry without synthesizing a replacement', async () => {
    readyRecording()
    const request = vi.fn<() => Promise<Response>>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockImplementation(async () => audioResponse())
    vi.stubGlobal('fetch', request)
    const service = new AudioService()

    try {
      await expect(service.addTrack('gentle-rain')).resolves.toBe(false)
      const context = FakeAudioContext.current
      expect(service.getSnapshot().tracks[0]).toMatchObject({ status: 'error', error: 'playback' })
      expect(context.decodeAudioData).not.toHaveBeenCalled()
      expect(context.createBuffer).not.toHaveBeenCalled()
      expect(context.sources).toHaveLength(0)
      await expect(service.resumeTrack('gentle-rain')).resolves.toBe(true)
      expect(context.decodeAudioData).toHaveBeenCalledOnce()
      expect(request).toHaveBeenCalledTimes(2)
    } finally {
      service.dispose()
    }
  })

  it('plays a long recording without retaining its decoded buffer after pause', async () => {
    readyRecording()
    const request = vi.fn(async () => audioResponse())
    vi.stubGlobal('fetch', request)
    const service = new AudioService()

    try {
      const playing = service.addTrack('gentle-rain')
      const context = FakeAudioContext.current
      context.decodeAudioData.mockResolvedValue({ duration: 269, length: 269 * 48_000, numberOfChannels: 2 } as AudioBuffer)
      await expect(playing).resolves.toBe(true)
      context.currentTime = 10
      service.pauseTrack('gentle-rain')
      context.sources[0].onended?.()
      await expect(service.resumeTrack('gentle-rain')).resolves.toBe(true)
      expect(request).toHaveBeenCalledTimes(2)
      expect(context.sources[1].start).toHaveBeenCalledWith(10, 10)
    } finally {
      service.dispose()
    }
  })
})

describe('soundscape synthesis', () => {
  it('provides a distinct, audible signal for all 21 synthesized scenes', { timeout: 15_000 }, () => {
    expect(SYNTHESIZED_SOUNDS).toHaveLength(21)
    expect(SYNTHESIZED_SOUNDS.map(({ id }) => id)).toEqual(expect.arrayContaining([
      'ocean-waves', 'gentle-rain', 'forest-night', 'flowing-river', 'fireplace',
      'mountain-wind', 'snowfall', 'crickets', 'pink-noise', 'brown-noise', 'white-noise',
      'soft-piano', 'ambient-strings', 'morning-birds', 'thunderstorm', 'soft-wind-chimes',
    ]))
    const signatures = SYNTHESIZED_SOUNDS.map(({ id }) => {
      const { samples, sampleRate } = synthesis.renderSoundscape(id)
      expect(samples).toHaveLength(sampleRate * (id === 'thunderstorm' ? 48 : 24))
      const audition: number[] = []
      for (let frame = 0; frame < samples.length; frame += 2_047) audition.push(samples[frame])
      expect(audition.every(Number.isFinite)).toBe(true)
      expect(Math.max(...audition.map(Math.abs))).toBeGreaterThan(0.04)
      expect(Math.max(...audition.map(Math.abs))).toBeLessThanOrEqual(0.73)
      return audition.slice(15, 23).map((sample) => sample.toFixed(4)).join(',')
    })

    expect(new Set(signatures).size).toBe(SYNTHESIZED_SOUNDS.length)
  })

  it('is deterministic and gives stereo noise channels different sample streams', () => {
    const left = synthesis.renderSoundscape('gentle-rain').samples.slice(4_501, 4_517)
    expect(synthesis.renderSoundscape('gentle-rain').samples.slice(4_501, 4_517)).toEqual(left)
    expect(synthesis.renderSoundscape('gentle-rain', 1).samples.slice(4_501, 4_517)).not.toEqual(left)
  })
})
