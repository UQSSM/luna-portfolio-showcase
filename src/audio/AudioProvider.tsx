import {
  createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode,
} from 'react'
import { PERSONAL_DATA_CLEARED_EVENT, SLEEP_TIMER_STORAGE_KEY, useLunaData } from '../data'
import { AudioService } from './AudioService'
import { getSound } from './catalog'

const AudioContext = createContext<{
  service: AudioService
  setMasterVolume: (value: number) => void
  audition: AudioService['audition']
} | null>(null)

interface PendingVolume {
  timer: number
  save: () => void
}

function readClearMarker() {
  try {
    return window.localStorage.getItem(PERSONAL_DATA_CLEARED_EVENT)
  } catch {
    return null
  }
}

export function AudioProvider({ children, timerStorageScope }: { children: ReactNode; timerStorageScope?: string }) {
  const [service] = useState(() => new AudioService())
  const { settings, updateSettings, isDemo, ready, rememberMix } = useLunaData()
  const pendingVolume = useRef<PendingVolume | null>(null)
  const discardRecent = useRef<(() => void) | null>(null)
  const usesGuestStorage = !isDemo && !timerStorageScope
  const timerStorageKey = timerStorageScope ? `${SLEEP_TIMER_STORAGE_KEY}:${timerStorageScope}` : SLEEP_TIMER_STORAGE_KEY

  useEffect(() => {
    document.addEventListener('visibilitychange', service.syncClock)
    window.addEventListener('pageshow', service.syncClock)

    return () => {
      document.removeEventListener('visibilitychange', service.syncClock)
      window.removeEventListener('pageshow', service.syncClock)
      service.dispose()
    }
  }, [service])

  useEffect(() => {
    if (!usesGuestStorage) return

    const reset = () => {
      if (pendingVolume.current) window.clearTimeout(pendingVolume.current.timer)
      pendingVolume.current = null
      discardRecent.current?.()
      service.resetPersonalAudio()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === PERSONAL_DATA_CLEARED_EVENT) reset()
    }
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, reset)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, reset)
      window.removeEventListener('storage', onStorage)
    }
  }, [usesGuestStorage, service])

  useEffect(() => {
    service.setTimerScope(isDemo ? null : timerStorageKey)
  }, [service, isDemo, timerStorageKey])

  useEffect(() => {
    if (!pendingVolume.current) service.setVolume(settings.audio.masterVolume)
    service.setFadeSeconds(settings.audio.fadeSeconds)
  }, [service, settings.audio.masterVolume, settings.audio.fadeSeconds, isDemo])

  const setMasterVolume = useCallback((value: number) => {
    if (!Number.isFinite(value)) return
    const volume = Math.max(0, Math.min(1, value))
    service.setVolume(volume)
    if (pendingVolume.current) window.clearTimeout(pendingVolume.current.timer)
    const marker = usesGuestStorage ? readClearMarker() : null

    const save = () => {
      pendingVolume.current = null
      if (usesGuestStorage && marker !== readClearMarker()) return
      void updateSettings((current) => ({ audio: { ...current.audio, masterVolume: volume } })).catch(() => undefined)
    }
    pendingVolume.current = { timer: window.setTimeout(save, 200), save }
  }, [service, updateSettings, usesGuestStorage])

  useEffect(() => () => {
    const pending = pendingVolume.current
    if (pending) {
      window.clearTimeout(pending.timer)
      pending.save()
    }
  }, [updateSettings])

  useEffect(() => {
    if (!ready) return

    let key: string | null = null
    let previousTracks: ReturnType<AudioService['getSnapshot']>['tracks'] | null = null
    let save: (() => void) | null = null
    let deadline: number | null = null

    const discard = () => {
      if (deadline !== null) window.clearTimeout(deadline)
      deadline = null
      save = null
    }
    discardRecent.current = discard

    const flush = () => {
      save?.()
      discard()
    }

    const trackAudibleMix = () => {
      const { tracks, owner, mixName, presetId } = service.getSnapshot()
      if (tracks === previousTracks) return
      previousTracks = tracks
      if (owner || !tracks.length) {
        flush()
        key = null
        return
      }
      if (!tracks.some((track) => track.status === 'playing')
        || tracks.some((track) => track.status === 'loading' || track.status === 'error')) return

      const mix = {
        tracks: tracks.map(({ id, volume, muted }) => ({ id, volume, muted })),
        ...(mixName ? { name: mixName } : {}),
        ...(presetId ? { presetId } : {}),
      }
      const signature = JSON.stringify(mix)
      if (key === signature) return

      key = signature
      const usedAt = new Date().toISOString()
      discard()
      const marker = usesGuestStorage ? readClearMarker() : null
      save = () => {
        if (usesGuestStorage && marker !== readClearMarker()) return
        void rememberMix({ ...mix, usedAt }).catch(() => undefined)
      }
      deadline = window.setTimeout(flush, 800)
    }

    const unsubscribe = service.subscribe(trackAudibleMix)
    trackAudibleMix()
    return () => {
      unsubscribe()
      flush()
      discardRecent.current = null
    }
  }, [isDemo, service, rememberMix, ready, usesGuestStorage])

  const audition: AudioService['audition'] = useCallback(async (tracks, identity) => {
    const marker = usesGuestStorage ? readClearMarker() : null
    const started = await service.audition(tracks, identity)
    if (started && ready && (!usesGuestStorage || marker === readClearMarker())) {
      const audible = tracks.filter(({ id, muted, volume }) => getSound(id) && !muted && volume > 0)
      if (audible.length) {
        void rememberMix({ tracks: audible.map(({ id, volume }) => ({ id, volume, muted: false })) })
          .catch(() => undefined)
      }
    }
    return started
  }, [ready, rememberMix, service, usesGuestStorage])

  return <AudioContext.Provider value={{ service, setMasterVolume, audition }}>{children}</AudioContext.Provider>
}

export function useAudio() {
  const context = useContext(AudioContext)
  if (!context) throw new Error('useAudio must be used within AudioProvider')
  const { service, setMasterVolume, audition } = context
  const snapshot = useSyncExternalStore(service.subscribe, service.getSnapshot)

  return {
    ...snapshot,
    play: service.play,
    pause: service.pause,
    resume: service.resume,
    stop: service.stop,
    setVolume: setMasterVolume,
    setMasterVolume,
    addTrack: service.addTrack,
    removeTrack: service.removeTrack,
    pauseTrack: service.pauseTrack,
    resumeTrack: service.resumeTrack,
    setTrackVolume: service.setTrackVolume,
    toggleMute: service.toggleMute,
    pauseAll: service.pauseAll,
    resumeAll: service.resumeAll,
    clearMix: service.clearMix,
    loadMix: service.loadMix,
    mergeMix: service.mergeMix,
    playOwnedMix: service.playOwnedMix,
    claimMix: service.claimMix,
    pauseOwnedMix: service.pauseOwnedMix,
    resumeOwnedMix: service.resumeOwnedMix,
    stopOwnedMix: service.stopOwnedMix,
    audition,
    stopAudition: service.stopAudition,
    startSleepTimer: service.startSleepTimer,
    pauseSleepTimer: service.pauseSleepTimer,
    resumeSleepTimer: service.resumeSleepTimer,
    cancelSleepTimer: service.cancelSleepTimer,
    fadeOut: service.fadeOut,
  }
}

export function useAudioMediaSession(title: string) {
  const { status, tracks, auditionState, pauseAll, resumeAll, clearMix } = useAudio()
  const hasPlayback = tracks.length > 0 || auditionState.status === 'playing' || auditionState.status === 'loading'
  const isPlaying = status === 'playing' || auditionState.status === 'playing'

  useEffect(() => {
    if (!hasPlayback || !('mediaSession' in navigator)) return
    const media = navigator.mediaSession
    const handlers = [
      ['play', () => { void resumeAll() }],
      ['pause', pauseAll],
      ['stop', clearMix],
    ] as const

    handlers.forEach(([action, handler]) => {
      try {
        media.setActionHandler(action, handler)
      } catch {
        // Some browser implementations expose only a subset of the actions.
      }
    })

    return () => {
      handlers.forEach(([action]) => {
        try { media.setActionHandler(action, null) } catch { /* Unsupported action. */ }
      })
      media.metadata = null
      media.playbackState = 'none'
    }
  }, [hasPlayback, pauseAll, resumeAll, clearMix])

  useEffect(() => {
    if (!hasPlayback || !('mediaSession' in navigator)) return
    if (typeof MediaMetadata === 'function') {
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Luna' })
    }
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
  }, [hasPlayback, isPlaying, title])
}
