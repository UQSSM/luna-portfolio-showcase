import { useCallback, useEffect, useRef, useState } from 'react'
import { useAudio, type MixTrackInput } from '../audio'
import { newId, useLunaData, type Session } from '../data'
import {
  elapsedMilliseconds,
  pauseClock,
  recordFromClock,
  resumeClock,
  startClock,
  type SessionClock,
  type SessionOptions,
} from './sessionClock'

type SaveSession = (session: Session) => Promise<void>
type ActiveRun = { clock: SessionClock; save: SaveSession }
type LoadingRun = { options: SessionOptions; owner: string }
type PendingRecord = { session: Session; save: SaveSession; saved: Promise<boolean> }
type ErrorMessage = 'soundStartError' | 'soundResumeError' | 'playbackInterrupted' | 'saveError'
type NoticeMessage = 'ended' | 'saved' | 'savedWithFeedback'

function stopSessionAudio(audio: ReturnType<typeof useAudio>, options: SessionOptions, owner: string) {
  if (options.mix?.ownedIds.length) audio.stopOwnedMix(owner)
  else if (options.soundId) audio.stop(options.soundId, owner)
}

function saveRun(run: ActiveRun): PendingRecord {
  const session = recordFromClock(run.clock, Date.now(), performance.now())
  const saved = run.save(session).then(() => true, () => false)
  return { session, save: run.save, saved }
}

export function useRelaxSession() {
  const audio = useAudio()
  const { saveSession } = useLunaData()
  const audioRef = useRef(audio)
  const mounted = useRef(true)
  const runRef = useRef<ActiveRun | null>(null)
  const loadingRef = useRef<LoadingRun | null>(null)
  const resumingRef = useRef(false)
  const savingRef = useRef(false)
  const [clock, setClock] = useState<SessionClock | null>(null)
  const [clockTime, setClockTime] = useState(() => performance.now())
  const [loading, setLoading] = useState(false)
  const [resuming, setResuming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<PendingRecord | null>(null)
  const [unsaved, setUnsaved] = useState<PendingRecord[]>([])
  const [error, setError] = useState<ErrorMessage | null>(null)
  const [notice, setNotice] = useState<NoticeMessage | null>(null)

  useEffect(() => {
    audioRef.current = audio
  }, [audio])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const loading = loadingRef.current
      const run = runRef.current
      if (loading) stopSessionAudio(audioRef.current, loading.options, loading.owner)
      if (run) {
        stopSessionAudio(audioRef.current, run.clock.options, run.clock.id)
        saveRun(run)
      }
      runRef.current = null
      loadingRef.current = null
      resumingRef.current = false
    }
  }, [])

  const finish = useCallback((showFeedback: boolean) => {
    const run = runRef.current
    if (!run) return

    runRef.current = null
    resumingRef.current = false
    setClock(null)
    setResuming(false)
    setError(null)
    stopSessionAudio(audioRef.current, run.clock.options, run.clock.id)

    const record = saveRun(run)
    if (record.session.completed && showFeedback) {
      setFeedback(record)
      void record.saved.then((saved) => {
        if (!saved && mounted.current && !savingRef.current) setError('saveError')
      })
      return
    }

    if (showFeedback) setNotice('ended')
    void record.saved.then((saved) => {
      if (!saved && mounted.current) setUnsaved((records) => [...records, record])
    })
  }, [])

  useEffect(() => {
    if (!clock || clock.runningSince === null) return

    const tick = () => {
      if (runRef.current?.clock !== clock) return
      const now = performance.now()
      if (elapsedMilliseconds(clock, now) >= clock.options.durationSeconds * 1000) {
        finish(true)
      } else {
        setClockTime(now)
      }
    }

    const timer = window.setInterval(tick, 100)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [clock, finish])

  async function begin(options: SessionOptions, restartingTracks?: readonly MixTrackInput[]) {
    if (runRef.current || loadingRef.current) return

    const loading = { options, owner: newId() }
    loadingRef.current = loading
    setLoading(true)
    setNotice(null)
    setError(null)
    let inPlayback = true
    if (restartingTracks?.length) {
      inPlayback = await audio.playOwnedMix(restartingTracks, loading.owner, 'merge') === 'playing'
    } else if (options.mix) {
      inPlayback = options.mix.ownedIds.length > 0
        ? await audio.claimMix(options.mix.ownedIds, loading.owner)
        : audio.tracks.some((track) => options.mix?.trackIds.includes(track.id) && track.status === 'playing')
    } else if (options.soundId) {
      inPlayback = await audio.play(options.soundId, loading.owner)
    } else {
      audio.pauseAll()
    }
    if (loadingRef.current !== loading) return

    loadingRef.current = null
    setLoading(false)
    if (!inPlayback) {
      stopSessionAudio(audio, options, loading.owner)
      setError('soundStartError')
      return
    }

    const now = performance.now()
    const nextClock = startClock(options, loading.owner, Date.now(), now)
    runRef.current = { clock: nextClock, save: saveSession }
    setClockTime(now)
    setClock(nextClock)
  }

  function cancelLoading() {
    const loading = loadingRef.current
    loadingRef.current = null
    if (loading) stopSessionAudio(audio, loading.options, loading.owner)
    setLoading(false)
  }

  const pause = useCallback((error: ErrorMessage | null = null) => {
    const run = runRef.current
    if (!run || run.clock.runningSince === null) return

    const now = performance.now()
    if (elapsedMilliseconds(run.clock, now) >= run.clock.options.durationSeconds * 1000) {
      finish(true)
      return
    }

    const updated = pauseClock(run.clock, now)
    runRef.current = { ...run, clock: updated }
    setClockTime(now)
    setClock(updated)
    setError(error)
    if (run.clock.options.mix?.ownedIds.length) audioRef.current.pauseOwnedMix(run.clock.id)
    else if (run.clock.options.soundId) audioRef.current.pause(run.clock.options.soundId, run.clock.id)
  }, [finish])

  const continueRun = useCallback((run: ActiveRun) => {
    const now = performance.now()
    const updated = resumeClock(run.clock, now)
    runRef.current = { ...run, clock: updated }
    setClockTime(now)
    setClock(updated)
    setError(null)
  }, [])

  useEffect(() => {
    const run = runRef.current
    if (!clock || run?.clock !== clock || (!clock.options.soundId && !clock.options.mix?.ownedIds.length)) return
    const audioPlaying = audio.tracks.some((track) => track.owner === clock.id && track.status === 'playing')
    if (!audioPlaying && clock.runningSince !== null) pause('playbackInterrupted')
    if (audioPlaying && clock.runningSince === null && !resumingRef.current) continueRun(run)
  }, [audio.tracks, clock, continueRun, pause])

  async function resume() {
    const run = runRef.current
    if (!run || run.clock.runningSince !== null || resumingRef.current) return

    resumingRef.current = true
    setResuming(true)
    setError(null)
    const { soundId, mix } = run.clock.options
    let inPlayback = true
    if (mix?.ownedIds.length) {
      inPlayback = await audio.claimMix(mix.ownedIds, run.clock.id)
    } else if (soundId) {
      inPlayback = audio.tracks.some((track) => track.id === soundId)
        ? await audio.claimMix([soundId], run.clock.id)
        : await audio.playOwnedMix([{ id: soundId, volume: 1 }], run.clock.id, 'merge') === 'playing'
    }
    if (runRef.current !== run) return
    resumingRef.current = false
    setResuming(false)
    if (!inPlayback) {
      setError('soundResumeError')
      return
    }

    continueRun(run)
  }

  function restart() {
    const run = runRef.current
    if (!run) return
    const rebuilding = audio.tracks.filter((track) => track.owner === run.clock.id)
    finish(false)
    void begin(run.clock.options, rebuilding)
  }

  async function submitFeedback(score?: number) {
    if (!feedback || savingRef.current) return

    savingRef.current = true
    setSaving(true)
    setError(null)
    try {
      const previouslySaved = await feedback.saved
      if (score !== undefined || !previouslySaved) {
        const record = score === undefined ? feedback.session : { ...feedback.session, feedback: score }
        await feedback.save(record)
      }
      if (!mounted.current) return
      setFeedback(null)
      setNotice(score === undefined ? 'saved' : 'savedWithFeedback')
    } catch {
      if (mounted.current) setError('saveError')
    } finally {
      savingRef.current = false
      if (mounted.current) setSaving(false)
    }
  }

  async function retrySave() {
    const [record] = unsaved
    if (!record || savingRef.current) return

    savingRef.current = true
    setSaving(true)
    try {
      await record.save(record.session)
      if (mounted.current) {
        setUnsaved((current) => current.filter((item) => item !== record))
        setNotice('saved')
      }
    } catch {
      // Keep the pending record available for another retry.
    } finally {
      savingRef.current = false
      if (mounted.current) setSaving(false)
    }
  }

  return {
    clock, clockTime, loading, resuming, saving, feedback: feedback?.session, error, notice,
    unsaved: unsaved.length > 0, begin, cancelLoading, pause: () => pause(), resume, restart, stop: () => finish(true),
    submitFeedback, retrySave,
  }
}
