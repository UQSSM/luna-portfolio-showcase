import { reflectionDate, type Session } from '../data'
import type { SoundId } from '../audio'

export const BREATHING_PRESETS = {
  gentle: { inhaleSeconds: 3, exhaleSeconds: 4 },
  standard: { inhaleSeconds: 4, exhaleSeconds: 6 },
} as const

export type BreathingPattern = { inhaleSeconds: number; exhaleSeconds: number }

export interface SessionOptions {
  mode: Session['mode']
  durationSeconds: number
  breathing?: BreathingPattern
  soundId?: string
  mix?: { trackIds: readonly SoundId[]; ownedIds: readonly SoundId[]; presetId: string }
  mood?: string
}

export interface SessionClock {
  id: string
  startedAt: number
  reflectionDate: Session['reflectionDate']
  options: SessionOptions
  elapsedBeforeResume: number
  runningSince: number | null
}

export function startClock(options: SessionOptions, id: string, wallTime: number, clockTime: number): SessionClock {
  return {
    id, options, startedAt: wallTime, reflectionDate: reflectionDate(new Date(wallTime)),
    elapsedBeforeResume: 0, runningSince: clockTime,
  }
}

export function elapsedMilliseconds(clock: SessionClock, now: number) {
  const currentInterval = clock.runningSince === null ? 0 : Math.max(0, now - clock.runningSince)
  return clock.elapsedBeforeResume + currentInterval
}

export function pauseClock(clock: SessionClock, now: number): SessionClock {
  return { ...clock, elapsedBeforeResume: elapsedMilliseconds(clock, now), runningSince: null }
}

export function resumeClock(clock: SessionClock, now: number): SessionClock {
  return { ...clock, runningSince: now }
}

export function breathingStep(pattern: BreathingPattern, elapsed: number) {
  const inhale = pattern.inhaleSeconds * 1000
  const exhale = pattern.exhaleSeconds * 1000
  const position = elapsed % (inhale + exhale)
  if (position < inhale) {
    return { cue: 'Inhale', seconds: Math.ceil((inhale - position) / 1000), expansion: position / inhale }
  }

  const exhalePosition = position - inhale
  return { cue: 'Exhale', seconds: Math.ceil((exhale - exhalePosition) / 1000), expansion: 1 - exhalePosition / exhale }
}

export function recordFromClock(clock: SessionClock, wallTime: number, clockTime: number): Session {
  const elapsed = elapsedMilliseconds(clock, clockTime)
  const { durationSeconds: plannedDurationSeconds, mode, soundId, mix, mood, breathing } = clock.options
  const goal = plannedDurationSeconds * 1000
  const completed = elapsed >= goal
  const activeTime = Math.min(elapsed, goal)
  const endedAt = Math.max(clock.startedAt + activeTime, wallTime - Math.max(0, elapsed - goal))

  return {
    id: clock.id,
    startedAt: new Date(clock.startedAt).toISOString(),
    endedAt: new Date(endedAt).toISOString(),
    reflectionDate: clock.reflectionDate,
    durationSeconds: Math.floor(activeTime / 1000),
    plannedDurationSeconds,
    mode,
    completed,
    ...(soundId && { soundId }),
    ...(mix && { soundIds: [...mix.trackIds], soundPresetId: mix.presetId }),
    ...(mood && { mood }),
    ...breathing,
  }
}
