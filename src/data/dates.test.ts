import { afterEach, describe, expect, it, vi } from 'vitest'
import { isDateKey, parseDate, reflectionDate, shiftDate } from './dates'

afterEach(() => vi.unstubAllEnvs())

describe('reflection date', () => {
  it.each([
    [17, 59, '2026-08-04'],
    [18, 0, '2026-08-05'],
    [23, 30, '2026-08-05'],
    [0, 30, '2026-08-04'],
  ])('groups a session at %i:%i as %s', (hour, minute, expected) => {
    const start = new Date(2026, 7, 4, hour, minute)
    expect(reflectionDate(start)).toBe(expected)
  })

  it('groups US spring-forward and fall-back sessions by local calendar day', () => {
    vi.stubEnv('TZ', 'America/New_York')
    const beforeSpring = parseDate('2026-03-07')
    const spring = parseDate('2026-03-08')
    const beforeFall = parseDate('2026-10-31')
    const fall = parseDate('2026-11-01')

    expect(spring.getTime() - beforeSpring.getTime()).toBe(23 * 60 * 60 * 1000)
    expect(fall.getTime() - beforeFall.getTime()).toBe(25 * 60 * 60 * 1000)
    expect(reflectionDate(new Date('2026-03-08T04:30:00Z'))).toBe('2026-03-08')
    expect(reflectionDate(new Date('2026-03-08T22:00:00Z'))).toBe('2026-03-09')
    expect(reflectionDate(new Date('2026-11-01T05:30:00Z'))).toBe('2026-11-01')
    expect(reflectionDate(new Date('2026-11-01T06:30:00Z'))).toBe('2026-11-01')
    expect(reflectionDate(new Date('2026-11-01T23:00:00Z'))).toBe('2026-11-02')
  })

  it('validates real calendar dates and moves across month and year boundaries', () => {
    expect(isDateKey('2026-02-29')).toBe(false)
    expect(isDateKey('2028-02-29')).toBe(true)
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
  })
})
