import { describe, expect, it } from 'vitest'
import {
  BREATHING_PRESETS,
  breathingStep,
  elapsedMilliseconds,
  pauseClock,
  recordFromClock,
  resumeClock,
  startClock,
  type SessionOptions,
} from './sessionClock'

const id = '4f1c0f9d-2911-49aa-a56e-03ac12fa3cc1'
const evening = new Date(2026, 10, 1, 18, 0).getTime()
const options: SessionOptions = { mode: 'breathing', durationSeconds: 60, breathing: BREATHING_PRESETS.gentle }

describe('breathing timeline', () => {
  it('switches phases at exact boundaries and loops with custom durations', () => {
    expect(breathingStep(BREATHING_PRESETS.gentle, 2_999)).toMatchObject({ cue: 'Inhale', seconds: 1 })
    expect(breathingStep(BREATHING_PRESETS.gentle, 3_000)).toEqual({ cue: 'Exhale', seconds: 4, expansion: 1 })
    expect(breathingStep(BREATHING_PRESETS.standard, 10_000)).toEqual({ cue: 'Inhale', seconds: 4, expansion: 0 })
    expect(breathingStep({ inhaleSeconds: 2, exhaleSeconds: 5 }, 16_500)).toMatchObject({ cue: 'Exhale', seconds: 5 })
  })

  it('excludes a lengthy pause and finishes at the timestamp deadline on a late tick', () => {
    const started = startClock(options, id, evening, 0)
    const paused = pauseClock(started, 12_000)
    expect(elapsedMilliseconds(paused, 42_000)).toBe(12_000)
    const resumed = resumeClock(paused, 42_000)
    expect(recordFromClock(resumed, evening + 97_000, 97_000)).toMatchObject({
      startedAt: new Date(evening).toISOString(),
      endedAt: new Date(evening + 90_000).toISOString(),
      reflectionDate: '2026-11-02',
      durationSeconds: 60,
      plannedDurationSeconds: 60,
      completed: true,
    })
  })

  it('records a short stopped attempt as incomplete', () => {
    const started = startClock({ mode: 'sound', durationSeconds: 60, soundId: 'gentle-rain' }, id, evening, 12)
    expect(recordFromClock(started, evening + 1_495, 1_507)).toMatchObject({
      durationSeconds: 1,
      completed: false,
      mode: 'sound',
      soundId: 'gentle-rain',
    })
  })
})
