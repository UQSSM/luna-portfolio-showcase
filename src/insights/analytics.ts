import { shiftDate, type DailyReflection, type Session } from '../data'

export type InsightRange = 7 | 14 | 30

export interface InsightDay {
  date: string
  sleepQuality: number | null
  focus: number | null
}

export interface WindDownPoint {
  id: string
  date: string
  dayIndex: number
  clockMinutes: number
  durationSeconds: number
}

const minutesPerDay = 24 * 60

export function clockTime(minutes: number): Date {
  const minuteOfDay = ((Math.round(minutes) % minutesPerDay) + minutesPerDay) % minutesPerDay
  return new Date(Date.UTC(2000, 0, 1, 0, minuteOfDay))
}

function validNumber(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum
}

function rating(value: unknown) {
  return validNumber(value, 1, 5) && Number.isInteger(value) ? value : null
}

function recordedMetric(record: DailyReflection) {
  return rating(record.sleepQuality) !== null || rating(record.focus) !== null || rating(record.stress) !== null
    || validNumber(record.sleepHours, 0, 24) || [record.mood, record.notes].some(value => typeof value === 'string' && value.trim().length > 0)
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function averageClockMinutes(values: number[]): number | null {
  if (values.length === 0) return null

  const angles = values.map(minutes => minutes / minutesPerDay * 2 * Math.PI)
  const x = angles.reduce((sum, angle) => sum + Math.cos(angle), 0)
  const y = angles.reduce((sum, angle) => sum + Math.sin(angle), 0)
  if (Math.hypot(x, y) / values.length < 1e-9) return null

  const minutes = Math.atan2(y, x) / (2 * Math.PI) * minutesPerDay
  return (minutes + minutesPerDay) % minutesPerDay
}

function recordingStreak(recordedDates: Set<string>, today: string): number {
  let date = recordedDates.has(today) ? today : shiftDate(today, -1)
  let days = 0

  while (recordedDates.has(date)) {
    days += 1
    date = shiftDate(date, -1)
  }
  return days
}

export function buildInsights(
  reflections: DailyReflection[],
  sessions: Session[],
  today: string,
  range: InsightRange,
) {
  const reflectionsByDate = new Map(reflections.filter(recordedMetric).map(record => [record.date, record]))
  const days = Array.from({ length: range }, (_, index): InsightDay => {
    const date = shiftDate(today, index - range + 1)
    const record = reflectionsByDate.get(date)
    return {
      date,
      sleepQuality: rating(record?.sleepQuality),
      focus: rating(record?.focus),
    }
  })
  const dayIndices = new Map(days.map(({ date }, index) => [date, index]))
  const recorded = days.flatMap(({ date }) => {
    const record = reflectionsByDate.get(date)
    return record ? [record] : []
  })
  const windDown = sessions
    .filter(session => session.completed && dayIndices.has(session.reflectionDate))
    .sort((first, second) => new Date(first.startedAt).getTime() - new Date(second.startedAt).getTime())
    .map((session): WindDownPoint => {
      const start = new Date(session.startedAt)
      const minutes = start.getHours() * 60 + start.getMinutes()
      return {
        id: session.id,
        date: session.reflectionDate,
        dayIndex: dayIndices.get(session.reflectionDate)!,
        clockMinutes: minutes < 12 * 60 ? minutes + minutesPerDay : minutes,
        durationSeconds: session.durationSeconds,
      }
    })

  const pairedDays = days.flatMap(({ sleepQuality, focus }) =>
    sleepQuality !== null && focus !== null ? [{ sleepQuality, focus }] : [])
  const higherSleepScores = pairedDays.filter(({ sleepQuality }) => sleepQuality >= 4)
  const lowerSleepScores = pairedDays.filter(({ sleepQuality }) => sleepQuality < 4)
  const validSleep = days.flatMap(day => day.sleepQuality === null ? [] : [day.sleepQuality])
  const validFocus = days.flatMap(day => day.focus === null ? [] : [day.focus])

  return {
    days,
    windDown,
    recordedDays: recorded.length,
    averageSleep: average(validSleep),
    averageFocus: average(validFocus),
    scoreDays: days.filter(day => day.sleepQuality !== null || day.focus !== null).length,
    averageWindDown: averageClockMinutes(windDown.map(point => point.clockMinutes)),
    averageWindDownDuration: average(windDown.map(point => point.durationSeconds)),
    streak: recordingStreak(new Set(reflectionsByDate.keys()), today),
    higherSleepDays: higherSleepScores.length,
    averageFocusAfterHigherSleep: higherSleepScores.length >= 2
      ? average(higherSleepScores.map(record => record.focus))
      : null,
    averageFocusAfterLowerSleep: lowerSleepScores.length >= 2
      ? average(lowerSleepScores.map(record => record.focus))
      : null,
  }
}

export type InsightsSummary = ReturnType<typeof buildInsights>
