import { getSound, isSynthesizedSound, type SoundId } from './catalog'
import { soundGain, thunderPreview } from './calibration'
import { DEFAULT_FADE_SECONDS, DEFAULT_MASTER_VOLUME, FADE_SECONDS, MAX_TRACKS, type FadeSeconds } from './config'
import { decodeRecording, getRecording } from './recordings'
import { renderSoundscape } from './synthesis'
import {
  IDLE_TIMER, MAX_SLEEP_MINUTES, MINUTE_MS, MIN_SLEEP_MINUTES, parseTimer, readTimer,
  type SleepTimerSnapshot, type TimerState,
} from './sleepTimer'

const RECORDING_CACHE_BYTES = 48 * 1024 * 1024
const SYNTHESIS_CACHE_SECONDS = (MAX_TRACKS + 1) * 24
const EDGE_FADE = 0.09
const DEFAULT_TRACK_VOLUME = 0.75
const MAX_SUMMED_VOICES = MAX_TRACKS * 2
export const AUDITION_SECONDS = 24
const AUDITION_LEVEL = 0.5

export type AudioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'
export type AudioError = 'unavailable' | 'playback'
export type OwnedMixResult = 'playing' | 'unavailable' | 'limit' | 'playback'

export interface MixTrackInput {
  id: string
  volume: number
  muted?: boolean
}

export interface MixIdentity {
  id?: string
  name?: string
  presetId?: string
}

export interface MixerTrack {
  id: SoundId
  volume: number
  muted: boolean
  status: Exclude<AudioStatus, 'idle'>
  error: AudioError | null
  owner: string | null
}

export interface AuditionSnapshot {
  id: string | null
  trackIds: readonly SoundId[]
  status: 'idle' | 'loading' | 'playing' | 'error'
  error: AudioError | null
}

const IDLE_AUDITION: AuditionSnapshot = { id: null, trackIds: [], status: 'idle', error: null }

interface AudioSnapshot {
  tracks: readonly MixerTrack[]
  trackId: SoundId | null
  status: AudioStatus
  volume: number
  masterVolume: number
  error: AudioError | null
  owner: string | null
  mixId: string | null
  mixName: string | null
  presetId: string | null
  maxTracks: number
  sleepTimer: SleepTimerSnapshot
  fading: boolean
  auditionState: AuditionSnapshot
}

interface Voice {
  source: AudioBufferSourceNode
  level: GainNode
  envelope: GainNode
  startedAt: number
  endsAt: number | null
  fadeSeconds: number
  playbackGain: number
}

interface PreparedSound {
  buffer: AudioBuffer
  recorded: boolean
  loop: boolean
  playbackGain: number
}

interface RecordingLoad {
  controller: AbortController
  promise: Promise<PreparedSound>
}

interface TrackState {
  snapshot: MixerTrack
  voice?: Voice
  offset: number
  revision: number
  pending?: Promise<boolean>
}

interface AuditionVoice {
  source: AudioBufferSourceNode
  gain: GainNode
  started: boolean
}

interface AuditionRun {
  snapshot: AuditionSnapshot
  voices: Set<AuditionVoice>
  bus?: GainNode
  startedAt: number
  seconds: number
  level: number
  timeout?: number
}

interface AudioGraph {
  context: AudioContext
  headroom: GainNode
  master: GainNode
  sleep: GainNode
}

interface FadeAutomation {
  start: number
  end: number
  from: number
  to: number
}

type WebAudioWindow = Window & { webkitAudioContext?: typeof AudioContext }

function gainLevel(volume: number) {
  return Math.max(0, Math.min(1, volume))
}

function bufferBytes(buffer: AudioBuffer) {
  return buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT
}

export function getUnavailableTrackIds(tracks: readonly MixTrackInput[]): string[] {
  return [...new Set(tracks.map(({ id }) => id).filter((id) => !getSound(id)))]
}

function prepareMix(tracks: readonly MixTrackInput[]) {
  const known = new Map<SoundId, MixTrackInput>()
  for (const input of tracks) {
    const sound = getSound(input.id)
    if (!sound) continue
    if (known.has(sound.id) || !Number.isFinite(input.volume)) return null
    known.set(sound.id, input)
  }
  return known
}

function limiterCurve() {
  return Float32Array.from({ length: 2049 }, (_, index) => {
    const signal = (index / 1024 - 1) * MAX_SUMMED_VOICES
    const amplitude = Math.abs(signal)
    return amplitude <= 0.78
      ? signal
      : Math.sign(signal) * (0.78 + 0.2 * Math.tanh((amplitude - 0.78) / 0.2))
  })
}

function aggregateStatus(tracks: readonly MixerTrack[]): AudioStatus {
  if (!tracks.length) return 'idle'
  if (tracks.some((track) => track.status === 'playing')) return 'playing'
  if (tracks.some((track) => track.status === 'loading')) return 'loading'
  if (tracks.some((track) => track.status === 'paused')) return 'paused'
  return 'error'
}

export class AudioService {
  private snapshot: AudioSnapshot = {
    tracks: [], trackId: null, status: 'idle', volume: DEFAULT_MASTER_VOLUME,
    masterVolume: DEFAULT_MASTER_VOLUME, error: null, owner: null,
    mixId: null, mixName: null, presetId: null, maxTracks: MAX_TRACKS,
    sleepTimer: readTimer(IDLE_TIMER, 0), fading: false, auditionState: IDLE_AUDITION,
  }
  private listeners = new Set<() => void>()
  private tracks = new Map<SoundId, TrackState>()
  private cache = new Map<SoundId, PreparedSound>()
  private recordingLoads = new Map<SoundId, RecordingLoad>()
  private retiring = new Set<Voice>()
  private auditionRun: AuditionRun | null = null
  private retiredAudition: AuditionRun | null = null
  private identity: MixIdentity = {}
  private graph: AudioGraph | null = null
  private wakeContext: Promise<void> | null = null
  private timer: TimerState = IDLE_TIMER
  private timerWake: number | null = null
  private timerStorageKey: string | null = null
  private fadeSeconds: FadeSeconds = DEFAULT_FADE_SECONDS
  private automation: FadeAutomation | null = null
  private audioClock: ConstantSourceNode | null = null

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  getSnapshot = () => this.snapshot

  private publish(update: Partial<AudioSnapshot>) {
    this.snapshot = { ...this.snapshot, ...update }
    this.listeners.forEach((listener) => listener())
  }

  private publishTracks() {
    const tracks = Array.from(this.tracks.values(), (track) => track.snapshot)
    this.publish({
      tracks,
      trackId: tracks[0]?.id ?? null,
      status: aggregateStatus(tracks),
      error: tracks.find((track) => track.error)?.error ?? null,
      owner: tracks.find((track) => track.owner !== null)?.owner ?? null,
      mixId: this.identity.id ?? null,
      mixName: this.identity.name ?? null,
      presetId: this.identity.presetId ?? null,
    })
  }

  private getGraph(): AudioGraph {
    if (this.graph) return this.graph

    const Context = window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext
    if (!Context) throw new AudioUnavailableError()

    const context = new Context()
    const master = context.createGain()
    const headroom = context.createGain()
    const sleep = context.createGain()
    const limiter = context.createWaveShaper()
    master.gain.value = this.snapshot.masterVolume
    headroom.gain.value = 1 / MAX_SUMMED_VOICES
    limiter.curve = limiterCurve()
    headroom.connect(limiter)
    limiter.connect(master)
    sleep.connect(headroom)
    master.connect(context.destination)
    context.addEventListener('statechange', this.onAudioStateChange)

    this.graph = { context, headroom, master, sleep }
    this.scheduleAutomation()
    return this.graph
  }

  private resumeContext(context: AudioContext) {
    if (context.state === 'running') return Promise.resolve()
    if (!this.wakeContext) {
      const resume = context.resume()
      this.wakeContext = resume
      void resume.finally(() => {
        if (this.wakeContext === resume) this.wakeContext = null
      }).catch(() => undefined)
    }
    return this.wakeContext
  }

  private cacheSound(id: SoundId, sound: PreparedSound) {
    const budget = sound.recorded ? RECORDING_CACHE_BYTES : SYNTHESIS_CACHE_SECONDS
    const cost = (entry: PreparedSound) => sound.recorded ? bufferBytes(entry.buffer) : entry.buffer.duration
    // A long recording can play without keeping a second reference in the cache.
    if (cost(sound) > budget) return sound

    this.cache.set(id, sound)
    const entries = Array.from(this.cache).filter(([, cached]) => cached.recorded === sound.recorded)
    let total = entries.reduce((sum, [, cached]) => sum + cost(cached), 0)
    for (const [key, cached] of entries) {
      if (total <= budget) break
      if (!sound.recorded && this.tracks.has(key)) continue
      this.cache.delete(key)
      total -= cost(cached)
    }
    return sound
  }

  private getBuffer(id: SoundId, context: AudioContext): PreparedSound | Promise<PreparedSound> {
    const cached = this.cache.get(id)
    if (cached) {
      this.cache.delete(id)
      this.cache.set(id, cached)
      return cached
    }

    const recording = getRecording(id)
    if (recording?.status === 'ready') {
      const pending = this.recordingLoads.get(id)
      if (pending) return pending.promise

      const controller = new AbortController()
      const promise = decodeRecording(context, recording, controller.signal).then((buffer) => {
        if (controller.signal.aborted || this.graph?.context !== context) throw new AudioUnavailableError()
        return this.cacheSound(id, { buffer, recorded: true, loop: recording.playback === 'loop', playbackGain: soundGain(id, recording.gain) })
      }).finally(() => {
        if (this.recordingLoads.get(id)?.controller === controller) this.recordingLoads.delete(id)
      })
      this.recordingLoads.set(id, { controller, promise })
      return promise
    }

    if (!isSynthesizedSound(id)) throw new AudioUnavailableError()
    const left = renderSoundscape(id)
    const right = renderSoundscape(id, 1)
    const buffer = context.createBuffer(2, left.samples.length, left.sampleRate)
    buffer.copyToChannel(left.samples, 0)
    buffer.copyToChannel(right.samples, 1)
    return this.cacheSound(id, { buffer, recorded: false, loop: true, playbackGain: soundGain(id) })
  }

  private disconnectVoice(voice: Voice) {
    voice.source.onended = null
    voice.source.disconnect()
    voice.level.disconnect()
    voice.envelope.disconnect()
    this.retiring.delete(voice)
  }

  private endVoice(voice: Voice) {
    voice.source.stop()
    this.disconnectVoice(voice)
  }

  private release(track: TrackState, immediate = false) {
    const voice = track.voice
    track.voice = undefined
    if (!voice || !this.graph) return

    if (immediate) {
      this.endVoice(voice)
      return
    }

    const now = this.graph.context.currentTime
    const attack = gainLevel((now - voice.startedAt) / voice.fadeSeconds)
    const tail = voice.endsAt === null ? 1 : gainLevel((voice.endsAt - now) / voice.fadeSeconds)
    const held = Math.min(attack, tail)
    voice.envelope.gain.cancelScheduledValues(now)
    voice.envelope.gain.setValueAtTime(held, now)
    voice.envelope.gain.linearRampToValueAtTime(0, now + EDGE_FADE)
    voice.source.stop(now + EDGE_FADE)
    this.retiring.add(voice)

    if (this.retiring.size > MAX_TRACKS) {
      const oldest = this.retiring.values().next().value
      if (oldest) this.endVoice(oldest)
    }
  }

  private async start(track: TrackState, revision: number) {
    const { id } = track.snapshot
    const current = () => this.tracks.get(id) === track && track.revision === revision

    try {
      const { context, sleep } = this.getGraph()
      await this.resumeContext(context)
      if (!current()) return false

      // Yield before synthesis so the selected cards can display a loading state.
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
      if (!current()) return false
      this.checkTimer()
      if (!current()) return false

      const { buffer, loop, playbackGain } = await this.getBuffer(id, context)
      this.checkTimer()
      if (!current()) return false
      const source = context.createBufferSource()
      const level = context.createGain()
      const envelope = context.createGain()
      const startAt = context.currentTime + (this.retiredAudition ? EDGE_FADE : 0)
      const offset = track.offset < buffer.duration ? track.offset : 0
      const remaining = buffer.duration - offset
      const endsAt = loop ? null : startAt + remaining
      const fadeSeconds = loop ? EDGE_FADE : Math.min(EDGE_FADE, remaining / 2)

      source.buffer = buffer
      source.loop = loop
      level.gain.value = track.snapshot.muted ? 0 : track.snapshot.volume * playbackGain
      envelope.gain.setValueAtTime(0, startAt)
      envelope.gain.linearRampToValueAtTime(1, startAt + fadeSeconds)
      if (endsAt !== null) {
        envelope.gain.setValueAtTime(1, endsAt - fadeSeconds)
        envelope.gain.linearRampToValueAtTime(0, endsAt)
      }
      source.connect(level)
      level.connect(envelope)
      envelope.connect(sleep)
      const voice: Voice = { source, level, envelope, startedAt: startAt, endsAt, fadeSeconds, playbackGain }
      source.onended = () => {
        this.disconnectVoice(voice)
        if (track.voice !== voice) return
        track.voice = undefined
        track.offset = 0
        track.snapshot = { ...track.snapshot, status: 'paused' }
        this.publishTracks()
      }

      source.start(startAt, offset)
      track.offset = offset
      track.voice = voice
      track.snapshot = { ...track.snapshot, status: 'playing' }
      this.publishTracks()
      return true
    } catch (error) {
      if (current()) {
        track.snapshot = {
          ...track.snapshot,
          status: 'error',
          error: error instanceof AudioUnavailableError ? 'unavailable' : 'playback',
        }
        this.publishTracks()
      }
      return false
    } finally {
      if (current()) track.pending = undefined
    }
  }

  private playTrack(track: TrackState): Promise<boolean> {
    this.clearAudition(false)
    if (track.snapshot.status === 'playing' && this.graph) {
      return this.resumeContext(this.graph.context).then(() => true, () => false)
    }
    if (track.snapshot.status === 'loading' && track.pending) return track.pending

    track.snapshot = { ...track.snapshot, status: 'loading', error: null }
    const revision = ++track.revision
    this.publishTracks()
    track.pending = this.start(track, revision)
    return track.pending
  }

  private makeTrack(id: SoundId, volume: number, muted = false, owner: string | null = null): TrackState {
    return {
      snapshot: { id, volume: gainLevel(volume), muted, status: 'loading', error: null, owner },
      offset: 0,
      revision: 0,
    }
  }

  private pauseSelected(track: TrackState) {
    if (track.snapshot.status !== 'playing' && track.snapshot.status !== 'loading') return
    ++track.revision
    track.pending = undefined
    const context = this.graph?.context
    const duration = track.voice?.source.buffer?.duration
    if (track.voice && context && duration) {
      const elapsed = Math.max(0, context.currentTime - track.voice.startedAt)
      const offset = track.offset + elapsed
      track.offset = track.voice.source.loop ? offset % duration : Math.min(offset, duration)
    }
    this.release(track)
    track.snapshot = { ...track.snapshot, status: 'paused' }
  }

  private removeSelected(track: TrackState, immediate = false) {
    this.tracks.delete(track.snapshot.id)
    this.release(track, immediate)
  }

  private clearSelected(immediate = false) {
    this.tracks.forEach((track) => this.removeSelected(track, immediate))
    this.identity = {}
    this.publishTracks()
  }

  play = (id: string, owner?: string): Promise<boolean> => {
    const sound = getSound(id)
    if (!sound) return Promise.resolve(false)

    const nextOwner = owner ?? null
    let selected = this.tracks.get(sound.id)
    if (selected && selected.snapshot.owner !== nextOwner) {
      this.removeSelected(selected)
      selected = undefined
    }
    for (const track of this.tracks.values()) {
      if (track !== selected) this.removeSelected(track)
    }

    this.identity = {}
    if (!selected) {
      selected = this.makeTrack(sound.id, 1, false, nextOwner)
      this.tracks.set(sound.id, selected)
    }
    this.publishTracks()
    return this.playTrack(selected)
  }

  addTrack = (id: string, volume = DEFAULT_TRACK_VOLUME): Promise<boolean> => {
    const sound = getSound(id)
    if (!sound || !Number.isFinite(volume)) return Promise.resolve(false)
    if (this.tracks.has(sound.id) || this.tracks.size >= MAX_TRACKS) return Promise.resolve(false)

    const track = this.makeTrack(sound.id, volume)
    this.identity = {}
    this.tracks.set(sound.id, track)
    return this.playTrack(track)
  }

  private getTrack(id: string) {
    const sound = getSound(id)
    return sound ? this.tracks.get(sound.id) : undefined
  }

  removeTrack = (id: string) => {
    const track = this.getTrack(id)
    if (!track || track.snapshot.owner) return
    this.removeSelected(track)
    this.identity = {}
    this.publishTracks()
  }

  pauseTrack = (id: string) => {
    const track = this.getTrack(id)
    if (!track) return
    this.pauseSelected(track)
    this.publishTracks()
  }

  resumeTrack = (id: string): Promise<boolean> => {
    const track = this.getTrack(id)
    return track ? this.playTrack(track) : Promise.resolve(false)
  }

  private updateTrackLevel(track: TrackState, volume: number, muted: boolean) {
    track.snapshot = { ...track.snapshot, volume, muted }
    if (track.voice && this.graph) {
      track.voice.level.gain.setTargetAtTime(muted ? 0 : volume * track.voice.playbackGain, this.graph.context.currentTime, 0.025)
    }
    this.identity = {}
    this.publishTracks()
  }

  setTrackVolume = (id: string, volume: number, owner?: string) => {
    if (!Number.isFinite(volume)) return
    const track = this.getTrack(id)
    if (track && (owner === undefined || owner === track.snapshot.owner) && track.snapshot.volume !== gainLevel(volume)) {
      this.updateTrackLevel(track, gainLevel(volume), track.snapshot.muted)
    }
  }

  toggleMute = (id: string) => {
    const track = this.getTrack(id)
    if (track) this.updateTrackLevel(track, track.snapshot.volume, !track.snapshot.muted)
  }

  pauseAll = () => {
    this.clearAudition(false)
    this.tracks.forEach((track) => this.pauseSelected(track))
    this.publishTracks()
  }

  resumeAll = async () => {
    this.checkTimer()
    const results = await Promise.all(Array.from(this.tracks.values(), (track) => this.playTrack(track)))
    return results.length > 0 && results.every(Boolean)
  }

  clearMix = () => {
    this.clearAudition(false)
    this.clearSelected()
    if (this.timer.status === 'fading') this.setTimer(IDLE_TIMER)
  }

  private ownedTracks(owner: string, id?: string) {
    return Array.from(this.tracks.values()).filter(({ snapshot }) =>
      snapshot.owner === owner && (id === undefined || snapshot.id === id))
  }

  pauseOwnedMix = (owner: string, id?: string) => {
    const tracks = this.ownedTracks(owner, id)
    tracks.forEach((track) => this.pauseSelected(track))
    if (tracks.length) this.publishTracks()
  }

  resumeOwnedMix = async (owner: string, id?: string) => {
    this.checkTimer()
    const tracks = this.ownedTracks(owner, id)
    const results = await Promise.all(tracks.map((track) => this.playTrack(track)))
    return results.length > 0 && results.every(Boolean)
  }

  stopOwnedMix = (owner: string, id?: string) => {
    const tracks = this.ownedTracks(owner, id)
    tracks.forEach((track) => this.removeSelected(track))
    if (tracks.length) {
      this.identity = {}
      this.publishTracks()
    }
  }

  pause = (id?: string, owner?: string) => {
    if (owner !== undefined) this.pauseOwnedMix(owner, id)
    else if (id) this.pauseTrack(id)
    else this.pauseAll()
  }

  resume = (id?: string, owner?: string): Promise<boolean> => {
    if (owner !== undefined) return this.resumeOwnedMix(owner, id)
    return id ? this.resumeTrack(id) : this.resumeAll()
  }

  stop = (id?: string, owner?: string) => {
    if (owner !== undefined) this.stopOwnedMix(owner, id)
    else if (id) this.removeTrack(id)
    else this.clearMix()
  }

  private async applyMix(
    tracks: readonly MixTrackInput[], mode: 'replace' | 'merge', owner: string | null, identity: MixIdentity,
  ): Promise<OwnedMixResult> {
    const prepared = prepareMix(tracks)
    if (!prepared?.size) return 'unavailable'

    const replace = mode === 'replace'
    const existingCount = replace ? 0 : this.tracks.size
    const additions = Array.from(prepared).filter(([id]) => replace || !this.tracks.has(id))
    if (existingCount + additions.length > MAX_TRACKS) return 'limit'
    if (!additions.length) return 'playing'

    if (replace) this.tracks.forEach((track) => this.removeSelected(track))
    this.identity = existingCount === 0 ? { ...identity } : {}
    const selected = additions.map(([id, input]) => {
      const track = this.makeTrack(id, input.volume, input.muted, owner)
      this.tracks.set(id, track)
      return track
    })
    const results = await Promise.all(selected.map((track) => this.playTrack(track)))
    return results.every(Boolean) ? 'playing' : 'playback'
  }

  loadMix = async (tracks: readonly MixTrackInput[], identity: MixIdentity = {}) =>
    await this.applyMix(tracks, 'replace', null, identity) === 'playing'

  mergeMix = (tracks: readonly MixTrackInput[], identity: MixIdentity = {}) =>
    this.applyMix(tracks, 'merge', null, identity)

  playOwnedMix = (tracks: readonly MixTrackInput[], owner: string, mode: 'replace' | 'merge') =>
    this.applyMix(tracks, mode, owner, {})

  claimMix = async (ids: readonly string[], owner: string) => {
    const tracks = Array.from(new Set(ids), (id) => this.getTrack(id)).filter(
      (track): track is TrackState => Boolean(track && (!track.snapshot.owner || track.snapshot.owner === owner)),
    )
    for (const track of tracks) track.snapshot = { ...track.snapshot, owner }
    if (tracks.length) this.publishTracks()
    const results = await Promise.all(tracks.map((track) => this.playTrack(track)))
    return results.length > 0 && results.every(Boolean)
  }

  private finishAudition(run: AuditionRun) {
    if (run.timeout !== undefined) window.clearTimeout(run.timeout)
    run.bus?.disconnect()
    run.bus = undefined
    if (this.retiredAudition === run) this.retiredAudition = null
    if (this.auditionRun === run) {
      this.auditionRun = null
      this.publish({ auditionState: IDLE_AUDITION })
    }
  }

  private disconnectAuditionVoice(run: AuditionRun, voice: AuditionVoice) {
    if (!run.voices.delete(voice)) return
    voice.source.onended = null
    voice.source.disconnect()
    voice.gain.disconnect()
    if (!run.voices.size) this.finishAudition(run)
  }

  private releaseAudition(run: AuditionRun, immediate: boolean) {
    if (run.timeout !== undefined) window.clearTimeout(run.timeout)
    if (!run.voices.size) {
      this.finishAudition(run)
      return
    }

    if (immediate || !run.bus || !this.graph) {
      run.voices.forEach((voice) => {
        if (voice.started) voice.source.stop()
        this.disconnectAuditionVoice(run, voice)
      })
      return
    }

    if (this.retiredAudition) this.releaseAudition(this.retiredAudition, true)
    this.retiredAudition = run
    const now = this.graph.context.currentTime
    const elapsed = now - run.startedAt
    const attack = gainLevel(elapsed / EDGE_FADE)
    const tail = gainLevel((run.seconds - elapsed) / EDGE_FADE)
    run.bus.gain.cancelScheduledValues(now)
    run.bus.gain.setValueAtTime(run.level * Math.min(attack, tail), now)
    run.bus.gain.linearRampToValueAtTime(0, now + EDGE_FADE)
    run.voices.forEach(({ source }) => source.stop(now + EDGE_FADE))
  }

  private clearAudition(immediate: boolean) {
    const run = this.auditionRun
    this.auditionRun = null
    if (run) this.releaseAudition(run, immediate)
    if (immediate && this.retiredAudition) this.releaseAudition(this.retiredAudition, true)
    if (this.snapshot.auditionState.status !== 'idle') this.publish({ auditionState: IDLE_AUDITION })
  }

  stopAudition = (id?: string) => {
    if (id === undefined || id === this.snapshot.auditionState.id) this.clearAudition(false)
  }

  audition = async (tracks: readonly MixTrackInput[], identity?: string | MixIdentity) => {
    const prepared = prepareMix(tracks)
    if (!prepared?.size || prepared.size > MAX_TRACKS) return false

    const trackIds = Array.from(prepared.keys())
    const id = (typeof identity === 'string' ? identity : identity?.id) ?? trackIds.join('+')
    this.pauseAll()
    const run: AuditionRun = {
      snapshot: { id, trackIds, status: 'loading', error: null },
      voices: new Set(),
      startedAt: 0,
      seconds: trackIds.includes('thunderstorm') ? thunderPreview.duration : AUDITION_SECONDS,
      level: AUDITION_LEVEL / Math.sqrt(trackIds.length),
    }
    this.auditionRun = run
    this.publish({ auditionState: run.snapshot })

    try {
      const { context, sleep } = this.getGraph()
      await this.resumeContext(context)
      if (this.auditionRun !== run) return false
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
      if (this.auditionRun !== run) return false

      const buffers = await Promise.all(Array.from(prepared, async ([soundId, input]) => ({
        ...await this.getBuffer(soundId, context),
        soundId,
        volume: input.muted ? 0 : gainLevel(input.volume),
      })))
      this.checkTimer()
      if (this.auditionRun !== run) return false
      const bus = context.createGain()
      run.bus = bus
      bus.connect(sleep)
      const transition = this.retiring.size || this.retiredAudition ? EDGE_FADE : 0
      run.startedAt = context.currentTime + transition
      const end = run.startedAt + run.seconds
      bus.gain.setValueAtTime(0, run.startedAt)
      bus.gain.linearRampToValueAtTime(run.level, run.startedAt + EDGE_FADE)
      bus.gain.setValueAtTime(run.level, end - EDGE_FADE)
      bus.gain.linearRampToValueAtTime(0, end)

      for (const { buffer, loop, playbackGain, volume, soundId } of buffers) {
        const source = context.createBufferSource()
        const gain = context.createGain()
        const voice: AuditionVoice = { source, gain, started: false }
        run.voices.add(voice)
        source.buffer = buffer
        source.loop = loop
        const level = volume * playbackGain
        gain.gain.value = level
        const offset = soundId === 'thunderstorm' && buffer.duration >= thunderPreview.offset + run.seconds
          ? thunderPreview.offset : 0
        const available = buffer.duration - offset
        if (!loop && available < run.seconds) {
          const tail = Math.min(EDGE_FADE, available / 2)
          gain.gain.setValueAtTime(level, run.startedAt + available - tail)
          gain.gain.linearRampToValueAtTime(0, run.startedAt + available)
        }
        source.connect(gain)
        gain.connect(bus)
        source.onended = () => {
          this.disconnectAuditionVoice(run, voice)
          if (this.auditionRun === run && run.voices.size === 0) this.clearAudition(true)
        }
        source.start(run.startedAt, offset)
        voice.started = true
        source.stop(end)
      }

      run.timeout = window.setTimeout(() => {
        if (this.auditionRun === run) this.clearAudition(true)
      }, (run.seconds + transition) * 1_000)
      this.publish({ auditionState: { ...run.snapshot, status: 'playing' } })
      return true
    } catch (error) {
      if (this.auditionRun === run) {
        this.clearAudition(true)
        this.publish({ auditionState: {
          ...run.snapshot, status: 'error',
          error: error instanceof AudioUnavailableError ? 'unavailable' : 'playback',
        } })
      }
      return false
    }
  }

  setVolume = (volume: number) => {
    if (!Number.isFinite(volume) || gainLevel(volume) === this.snapshot.volume) return
    const level = gainLevel(volume)
    if (this.graph) this.graph.master.gain.setTargetAtTime(level, this.graph.context.currentTime, 0.025)
    this.publish({ volume: level, masterVolume: level })
  }

  setFadeSeconds = (seconds: FadeSeconds) => {
    if (!FADE_SECONDS.includes(seconds) || seconds === this.fadeSeconds) return
    this.fadeSeconds = seconds
    if (this.timer.status === 'running') this.scheduleAutomation()
  }

  setTimerScope = (storageKey: string | null) => {
    if (this.timerStorageKey === storageKey) return
    this.clearAudition(true)
    this.clearSelected(true)
    this.retiring.forEach((voice) => this.endVoice(voice))
    this.timerStorageKey = storageKey

    let stored: string | null = null
    try {
      if (storageKey) stored = window.localStorage.getItem(storageKey)
    } catch {
      // Keep a live in-memory timer when storage is unavailable.
    }
    this.setTimer(parseTimer(stored, Date.now()))
  }

  resetPersonalAudio = () => {
    this.clearAudition(true)
    this.clearSelected(true)
    this.retiring.forEach((voice) => this.endVoice(voice))
    this.setTimer(IDLE_TIMER)
  }

  private persistTimer() {
    const key = this.timerStorageKey
    if (!key) return
    try {
      if (this.timer.status === 'running' || this.timer.status === 'paused') {
        window.localStorage.setItem(key, JSON.stringify(this.timer))
      } else {
        window.localStorage.removeItem(key)
      }
    } catch {
      // Playback and the live timer remain available even when persistence is blocked.
    }
  }

  private setTimer(timer: TimerState) {
    this.timer = timer
    this.persistTimer()
    this.scheduleAutomation()
    this.publishTimer()
  }

  private publishTimer() {
    const sleepTimer = readTimer(this.timer, Date.now())
    this.publish({ sleepTimer, fading: sleepTimer.status === 'fading' })
    this.armWake()
  }

  private armWake() {
    if (this.timerWake !== null) window.clearTimeout(this.timerWake)
    this.timerWake = null
    if (this.timer.status === 'idle' || this.timer.status === 'paused') return

    const timeLeft = Math.max(0, this.timer.deadline - Date.now())
    this.timerWake = window.setTimeout(this.checkTimer, Math.min(1_000, timeLeft))
  }

  checkTimer = () => {
    const now = Date.now()
    if (this.timer.status === 'running' && now >= this.timer.deadline) {
      const start = this.timer.deadline
      const deadline = start + this.fadeSeconds * 1_000
      const playing = this.auditionRun?.voices.size || Array.from(this.tracks.values())
        .some(({ snapshot }) => snapshot.status === 'playing' || snapshot.status === 'loading')
      if (now >= deadline || !playing) {
        this.finishFade()
      } else {
        this.setTimer({ status: 'fading', start, deadline })
      }
    } else if (this.timer.status === 'fading' && now >= this.timer.deadline) {
      this.finishFade()
    } else if (this.timer.status === 'running' || this.timer.status === 'fading') {
      this.publishTimer()
    }
  }

  private finishFade() {
    this.clearAudition(true)
    this.clearSelected(true)
    this.retiring.forEach((voice) => this.endVoice(voice))
    this.setTimer(IDLE_TIMER)
  }

  startSleepTimer = (minutes: number) => {
    if (!Number.isInteger(minutes) || minutes < MIN_SLEEP_MINUTES || minutes > MAX_SLEEP_MINUTES) return false
    this.setTimer({ status: 'running', deadline: Date.now() + minutes * MINUTE_MS })
    return true
  }

  pauseSleepTimer = () => {
    if (this.timer.status !== 'running') return
    const remainingMs = this.timer.deadline - Date.now()
    if (remainingMs <= 0) this.checkTimer()
    else this.setTimer({ status: 'paused', remainingMs })
  }

  resumeSleepTimer = () => {
    if (this.timer.status !== 'paused') return
    this.setTimer({ status: 'running', deadline: Date.now() + this.timer.remainingMs })
  }

  cancelSleepTimer = () => this.setTimer(IDLE_TIMER)

  fadeOut = (seconds: FadeSeconds = this.fadeSeconds) => {
    if (!FADE_SECONDS.includes(seconds)) return
    if (!this.auditionRun?.voices.size && !Array.from(this.tracks.values()).some(({ voice }) => voice)) {
      this.finishFade()
      return
    }
    const start = Date.now()
    this.setTimer({ status: 'fading', start, deadline: start + seconds * 1_000 })
  }

  private clearAudioClock() {
    const clock = this.audioClock
    this.audioClock = null
    if (clock) {
      clock.onended = null
      clock.stop()
      clock.disconnect()
    }
  }

  private watchAudioClock(deadline: number) {
    const graph = this.graph
    if (!graph || typeof graph.context.createConstantSource !== 'function') return
    const clock = graph.context.createConstantSource()
    clock.offset.value = 0
    clock.connect(graph.headroom)
    clock.onended = () => {
      this.audioClock = null
      clock.disconnect()
      this.checkTimer()
    }
    this.audioClock = clock
    clock.start()
    clock.stop(deadline)
  }

  private scheduleAutomation() {
    const graph = this.graph
    if (!graph) return
    const param = graph.sleep.gain
    const at = graph.context.currentTime
    const now = Date.now()
    const previous = this.automation
    const progress = previous ? gainLevel((at - previous.start) / Math.max(0.001, previous.end - previous.start)) : 0
    const held = previous ? previous.from + (previous.to - previous.from) * progress : 1

    this.clearAudioClock()
    param.cancelScheduledValues(at)
    if (this.timer.status === 'running') {
      const start = at + Math.max(0, this.timer.deadline - now) / 1_000
      const end = start + this.fadeSeconds
      param.setValueAtTime(held, at)
      const recovery = Math.min(at + EDGE_FADE, start)
      if (recovery > at) param.linearRampToValueAtTime(1, recovery)
      param.setValueAtTime(1, start)
      param.linearRampToValueAtTime(0, end)
      this.automation = { start, end, from: 1, to: 0 }
      this.watchAudioClock(end)
    } else if (this.timer.status === 'fading') {
      const duration = this.timer.deadline - this.timer.start
      const remaining = Math.max(0, this.timer.deadline - now)
      const from = Math.min(held, gainLevel(remaining / duration))
      const end = at + remaining / 1_000
      param.setValueAtTime(from, at)
      param.linearRampToValueAtTime(0, end)
      this.automation = { start: at, end, from, to: 0 }
      if (end > at) this.watchAudioClock(end)
    } else {
      param.setValueAtTime(held, at)
      param.linearRampToValueAtTime(1, at + EDGE_FADE)
      this.automation = { start: at, end: at + EDGE_FADE, from: held, to: 1 }
    }
  }

  syncClock = () => {
    const previous = this.timer
    this.checkTimer()
    if (previous === this.timer) this.scheduleAutomation()
  }

  private onAudioStateChange = () => {
    if (this.graph?.context.state === 'running') this.syncClock()
  }

  dispose = () => {
    if (this.timerWake !== null) window.clearTimeout(this.timerWake)
    this.timerWake = null
    this.clearAudioClock()
    this.clearAudition(true)
    this.clearSelected(true)
    this.retiring.forEach((voice) => this.endVoice(voice))
    this.cache.clear()
    this.recordingLoads.forEach(({ controller }) => controller.abort())
    this.recordingLoads.clear()
    this.timer = IDLE_TIMER
    this.timerStorageKey = null
    this.automation = null
    this.wakeContext = null
    this.publishTimer()

    const context = this.graph?.context
    this.graph = null
    if (context && context.state !== 'closed') {
      context.removeEventListener('statechange', this.onAudioStateChange)
      void context.close().catch(() => undefined)
    }
  }
}

class AudioUnavailableError extends Error {}
