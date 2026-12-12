import { localDate, parseDate, shiftDate } from './dates'
import {
  DEFAULT_SETTINGS,
  type DailyReflection,
  type RecordsSnapshot,
  type Session,
} from './models'

const sleepScores = [2, 3, 3, 4, 3, 4, 3, 3, 4, 5, 4, 4, 5, 4]
const focusScores = [2, 3, 2, 4, 3, 3, 3, 4, 3, 4, 4, 5, 4, 5]
const sleepHours = [6, 6.5, 6.25, 7, 6.75, 7.5, 7, 7.25, 7.5, 8, 7.5, 7.75, 8, 7.75]
const sessionMinutes = [12, 7, 10, 16, 8, 15, 12, 16, 9, 20, 14, 18, 15, 12]
const sessionSounds = ['gentle-rain', 'ocean-waves', 'soft-piano', 'forest-night', 'brown-noise']
const reflectionMoods = ['Steady', 'Low energy', 'Rested', 'Hopeful']

function sampleId(kind: number, index: number): string {
  return `d3e00000-0000-4000-800${kind}-${String(index + 1).padStart(12, '0')}`
}

export function createDemoData(through = localDate()): RecordsSnapshot {
  const reflections: DailyReflection[] = []
  const sessions: Session[] = []

  sleepScores.forEach((sleepQuality, index) => {
    const date = shiftDate(through, index - (sleepScores.length - 1))
    reflections.unshift({
      id: sampleId(1, index),
      date,
      sleepQuality,
      focus: focusScores[index],
      sleepHours: sleepHours[index],
      mood: reflectionMoods[index % reflectionMoods.length],
      stress: index < 6 ? 3 : 2,
    })

    const start = parseDate(shiftDate(date, -1))
    start.setHours(index < 6 ? 23 : 22, 5 + (index * 7) % 49, 0, 0)
    const durationSeconds = sessionMinutes[index] * 60
    const end = new Date(start.getTime() + durationSeconds * 1000)
    sessions.unshift({
      id: sampleId(2, index),
      reflectionDate: date,
      startedAt: start.toISOString(),
      endedAt: end.toISOString(),
      durationSeconds,
      mode: index % 3 === 0 ? 'combined' : 'sound',
      completed: true,
      soundId: sessionSounds[index % sessionSounds.length],
      feedback: index < 5 ? 3 : 4,
    })
  })

  return {
    reflections,
    sessions,
    savedMixes: [],
    settings: {
      ...DEFAULT_SETTINGS,
      favorites: ['gentle-rain', 'soft-piano'],
    },
  }
}
