import { z } from 'zod'
import { DEFAULT_FADE_SECONDS, DEFAULT_MASTER_VOLUME, FADE_SECONDS, MAX_TRACKS } from '../audio/config'
import { isLanguage, type Language } from '../i18n'
import { citySchema, roundCoordinates } from '../weather/model'
import { isDateKey } from './dates'

export { FADE_SECONDS, type FadeSeconds } from '../audio/config'

const dateKeySchema = z.string().refine(isDateKey, 'Use a valid calendar date')
const timestampSchema = z.string().datetime({ offset: true })
const ratingSchema = z.number().int().min(1).max(5)
const labelSchema = z.string().trim().min(1).max(80)
const breathLengthSchema = z.number().int().min(1).max(60)

export const sessionSchema = z.object({
  id: z.string().uuid(),
  startedAt: timestampSchema,
  endedAt: timestampSchema,
  reflectionDate: dateKeySchema,
  durationSeconds: z.number().int().nonnegative(),
  mode: z.enum(['combined', 'sound', 'breathing']),
  soundId: labelSchema.optional(),
  soundIds: z.array(labelSchema).min(1).max(MAX_TRACKS)
    .refine((ids) => new Set(ids).size === ids.length, 'A sound can occur only once in a session').optional(),
  soundPresetId: labelSchema.optional(),
  completed: z.boolean(),
  feedback: ratingSchema.optional(),
  mood: labelSchema.optional(),
  notes: z.string().optional(),
  inhaleSeconds: breathLengthSchema.optional(),
  exhaleSeconds: breathLengthSchema.optional(),
  plannedDurationSeconds: z.number().int().positive().optional(),
}).superRefine((session, context) => {
  const elapsed = Date.parse(session.endedAt) - Date.parse(session.startedAt)
  if (elapsed < 0) {
    context.addIssue({ code: 'custom', path: ['endedAt'], message: 'End time must follow start time' })
  }
  if (session.durationSeconds > Math.ceil(elapsed / 1000)) {
    context.addIssue({ code: 'custom', path: ['durationSeconds'], message: 'Active duration exceeds elapsed time' })
  }
  if (!session.completed && session.feedback !== undefined) {
    context.addIssue({ code: 'custom', path: ['feedback'], message: 'Feedback belongs to a completed session' })
  }
})

function optionalMetric(schema: z.ZodNumber) {
  return z.preprocess(value => value === null || value === "" ? undefined : value, schema.optional())
}

export const dailyReflectionSchema = z.object({
  id: z.string().uuid(),
  date: dateKeySchema,
  sleepQuality: optionalMetric(ratingSchema),
  focus: optionalMetric(ratingSchema),
  sleepHours: optionalMetric(z.number().finite().min(0).max(24)),
  mood: z.preprocess(value => value === null || value === "" ? undefined : value, labelSchema.optional()),
  stress: optionalMetric(ratingSchema),
  notes: z.string().optional(),
})

export const reminderSettingsSchema = z.object({
  enabled: z.boolean(),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  weekdays: z.boolean(),
  weekends: z.boolean(),
  paused: z.boolean(),
  silent: z.boolean(),
  lastNotifiedDate: dateKeySchema.optional(),
})

const legacySettingsSchema = z.object({
  id: z.literal('preferences'),
  favorites: z.array(labelSchema).transform((ids) => [...new Set(ids)]),
  reminders: reminderSettingsSchema,
})

export const MAX_SAVED_MIXES = 20
export const MAX_RECENT_MIXES = 8
export const SLEEP_TIMER_STORAGE_KEY = 'luna.sleepTimer.v1'
export const PERSONAL_DATA_CLEARED_EVENT = 'luna:personal-data-cleared'

const volumeSchema = z.number().min(0).max(1)
const tracksSchema = z.array(z.object({
  id: labelSchema,
  volume: volumeSchema,
  muted: z.boolean(),
})).min(1).max(MAX_TRACKS).refine(
  (tracks) => new Set(tracks.map(({ id }) => id)).size === tracks.length,
  'A sound can occur only once in a mix',
)

const legacySavedMixSchema = z.object({
  id: z.uuid(),
  name: labelSchema,
  tracks: tracksSchema,
  updatedAt: timestampSchema,
})

export const savedMixSchema = legacySavedMixSchema.extend({
  favorite: z.boolean().optional(),
  createdAt: timestampSchema.optional(),
})

export const recentMixSchema = z.object({
  tracks: tracksSchema,
  usedAt: timestampSchema,
  name: labelSchema.optional(),
  presetId: labelSchema.optional(),
})

const audioSettingsSchema = z.object({
  masterVolume: volumeSchema,
  fadeSeconds: z.literal(FADE_SECONDS),
  recentMixes: z.array(recentMixSchema).max(MAX_RECENT_MIXES),
})

export const settingsSchema = legacySettingsSchema.extend({ audio: audioSettingsSchema })

const backupRecords = {
  exportedAt: timestampSchema,
  sessions: z.array(sessionSchema),
  dailyReflections: z.array(dailyReflectionSchema),
}

const legacyBackupSchema = z.object({
  version: z.literal(1),
  ...backupRecords,
  settings: legacySettingsSchema,
})

const mixBackupSchema = z.object({
  version: z.literal(2),
  ...backupRecords,
  settings: settingsSchema,
  soundMixes: z.array(legacySavedMixSchema).max(MAX_SAVED_MIXES),
})

const currentBackupSchema = mixBackupSchema.extend({
  version: z.literal(3),
  soundMixes: z.array(savedMixSchema).max(MAX_SAVED_MIXES),
})

export const backupSchema = z.discriminatedUnion('version', [legacyBackupSchema, mixBackupSchema, currentBackupSchema])
export const accountPreferencesSchema = z.object({
  language: z.custom<Language>(isLanguage).optional(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
  backgroundMode: z.enum(['time', 'weather', 'off']).optional(),
  city: citySchema.transform(city => ({ ...city, ...roundCoordinates(city) })).nullable().optional(),
})

// A synced account keeps the union of mixes created on multiple devices.
const currentAccountBackupSchema = currentBackupSchema.extend({
  soundMixes: z.array(savedMixSchema),
  preferences: accountPreferencesSchema.optional(),
})
export const accountBackupSchema = z.discriminatedUnion('version', [
  legacyBackupSchema,
  mixBackupSchema,
  currentAccountBackupSchema,
])

export type Session = z.infer<typeof sessionSchema>
export type DailyReflection = z.infer<typeof dailyReflectionSchema>
export type Settings = z.infer<typeof settingsSchema>
export type ReminderSettings = z.infer<typeof reminderSettingsSchema>
export type AudioSettings = z.infer<typeof audioSettingsSchema>
export type SavedMix = z.infer<typeof savedMixSchema>
export type MixTrack = SavedMix['tracks'][number]
export type RecentMix = z.infer<typeof recentMixSchema>
export type SavedMixInput = Pick<SavedMix, 'name' | 'tracks'> & { id?: string }
export type RecentMixInput = Omit<RecentMix, 'usedAt'> & { usedAt?: string }
export type AccountPreferences = z.infer<typeof accountPreferencesSchema>
export type Backup = z.infer<typeof currentAccountBackupSchema>
export type ImportableBackup = z.infer<typeof accountBackupSchema>

export type RecordsSnapshot = {
  sessions: Session[]
  reflections: DailyReflection[]
  savedMixes: SavedMix[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'preferences',
  favorites: [],
  reminders: {
    enabled: false,
    time: '21:30',
    weekdays: true,
    weekends: true,
    paused: false,
    silent: false,
  },
  audio: { masterVolume: DEFAULT_MASTER_VOLUME, fadeSeconds: DEFAULT_FADE_SECONDS, recentMixes: [] },
}

export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function orderSessions(sessions: Session[]): Session[] {
  return sessions.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
}

export function orderReflections(reflections: DailyReflection[]): DailyReflection[] {
  return reflections.sort((a, b) => b.date.localeCompare(a.date))
}

export function orderMixes(mixes: SavedMix[]): SavedMix[] {
  return mixes.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}
