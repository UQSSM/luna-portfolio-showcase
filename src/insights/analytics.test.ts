import { describe, expect, it } from 'vitest'
import { type DailyReflection, type Session } from '../data'
import { buildInsights, clockTime } from './analytics'

function reflection(date: string, sleepQuality: number, focus: number): DailyReflection {
  return { id: date, date, sleepQuality, focus }
}

function session(date: string, start: Date, completed = true): Session {
  return {
    id: start.toISOString(),
    reflectionDate: date,
    mode: 'breathing',
    completed,
    startedAt: start.toISOString(),
    endedAt: new Date(start.getTime() + 60_000).toISOString(),
    durationSeconds: 60,
  }
}

describe('buildInsights', () => {
  it('averages only recorded days in the weekly window and preserves chart gaps', () => {
    const summary = buildInsights([
      reflection('2026-04-01', 1, 1),
      reflection('2026-04-02', 3, 2),
      reflection('2026-04-07', 5, 4),
      reflection('2026-04-08', 4, 3),
      reflection('2026-04-09', 1, 1),
    ], [], '2026-04-08', 7)

    expect(summary.recordedDays).toBe(3)
    expect(summary.averageSleep).toBe(4)
    expect(summary.averageFocus).toBe(3)
    expect(summary.days).toHaveLength(7)
    expect(summary.days[1]).toMatchObject({
      date: '2026-04-03',
      sleepQuality: null,
      focus: null,
    })
    expect(summary.streak).toBe(2)
  })

  it('allows an open day in the streak and breaks it on an older missing day', () => {
    const summary = buildInsights([
      reflection('2026-04-04', 2, 2),
      reflection('2026-04-06', 4, 4),
      reflection('2026-04-07', 4, 4),
    ], [], '2026-04-08', 7)

    expect(summary.streak).toBe(2)
    expect(buildInsights([
      reflection('2026-04-06', 4, 4),
    ], [], '2026-04-08', 7).streak).toBe(0)
  })

  it('keeps missing averages empty rather than reporting zero', () => {
    expect(buildInsights([], [], '2026-04-08', 7)).toMatchObject({
      recordedDays: 0,
      averageSleep: null,
      averageFocus: null,
      averageWindDown: null,
      averageWindDownDuration: null,
      windDown: [],
    })
  })

  it('groups evening starts by reflection date and averages across midnight', () => {
    const summary = buildInsights([], [
      session('2026-04-08', new Date(2026, 3, 7, 23, 30)),
      session('2026-04-08', new Date(2026, 3, 8, 0, 30)),
      session('2026-04-08', new Date(2026, 3, 8, 1, 30), false),
      session('2026-04-01', new Date(2026, 2, 31, 20)),
    ], '2026-04-08', 7)

    expect(summary.windDown.map(point => [point.date, point.clockMinutes])).toEqual([
      ['2026-04-08', 23 * 60 + 30],
      ['2026-04-08', 24 * 60 + 30],
    ])
    expect(clockTime(summary.averageWindDown!).toISOString()).toBe('2000-01-01T00:00:00.000Z')
    expect(summary.averageWindDownDuration).toBe(60)
  })
})

it('counts mood-only dates and calculates each score from its own valid observations', () => {
  const rows: DailyReflection[] = [
    { id: '1', date: '2026-12-01', sleepQuality: 4 },
    { id: '2', date: '2026-12-02', sleepQuality: 5, focus: 3 },
    { id: '3', date: '2026-12-04', mood: 'Rested', sleepQuality: Number.NaN },
    { id: '4', date: '2026-11-20', focus: 2 },
  ]
  const week = buildInsights(rows, [], '2026-12-04', 7)
  expect(week).toMatchObject({ averageSleep: 4.5, averageFocus: 3, recordedDays: 3, scoreDays: 2, streak: 1 })
  expect(week.days.slice(-4)).toEqual([
    { date: '2026-12-01', sleepQuality: 4, focus: null },
    { date: '2026-12-02', sleepQuality: 5, focus: 3 },
    { date: '2026-12-03', sleepQuality: null, focus: null },
    { date: '2026-12-04', sleepQuality: null, focus: null },
  ])
  expect(buildInsights(rows, [], '2026-12-04', 14).averageFocus).toBe(3)
  expect(buildInsights(rows, [], '2026-12-04', 30).averageFocus).toBe(2.5)
})
