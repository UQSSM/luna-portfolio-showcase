import { z } from 'zod'
import { FADE_SECONDS, MAX_TRACKS } from '../audio/config'
import { isDateKey } from '../data/dates'
import { cleanRecentMixes, cleanSoundMix, cleanSoundSession, cleanSoundSettings } from '../data/retiredSound'
import {
  accountPreferencesSchema, dailyReflectionSchema, DEFAULT_SETTINGS, MAX_RECENT_MIXES, newId, orderMixes, orderReflections,
  orderSessions, recentMixSchema, reminderSettingsSchema, savedMixSchema, sessionSchema, settingsSchema,
  type AccountPreferences, type RecordsSnapshot,
} from '../data/models'

export type CloudScope = { owner: string; realmId: string }
export type CloudPreferences = AccountPreferences
export type CloudState = { records: RecordsSnapshot; preferences: CloudPreferences }

const typeSchema = z.enum(['session', 'reflection', 'mix', 'trackFavorite', 'mixFavorite', 'recent', 'preference'])
const operationIdSchema = z.string().min(1).max(512)
const stampSchema = z.iso.datetime({ offset: true }).refine((value) => Number.isFinite(Date.parse(value)))
const deletionSchema = z.object({ id: operationIdSchema, updatedAt: stampSchema })
const recordSchema = z.object({
  id: operationIdSchema,
  owner: z.string().min(1),
  realmId: z.string().min(1),
  key: z.string().min(1).max(1024),
  type: typeSchema,
  updatedAt: stampSchema,
  deleted: z.literal(true).optional(),
  restoredFrom: deletionSchema.optional(),
  value: z.unknown().optional(),
})

export type CloudRecord = z.infer<typeof recordSchema>
type RecordType = z.infer<typeof typeSchema>
type RecordValue = Pick<CloudRecord, 'type' | 'value'>
type Deletion = z.infer<typeof deletionSchema>

const mixSchema = savedMixSchema.omit({ favorite: true })
const soundIdSchema = z.string().trim().min(1).max(80)
const uuidSchema = z.uuid()
const dateSchema = z.string().refine(isDateKey)
const recentKeySchema = z.array(soundIdSchema).min(1).max(MAX_TRACKS)
const themeSchema = accountPreferencesSchema.shape.theme.unwrap()
const backgroundSchema = accountPreferencesSchema.shape.backgroundMode.unwrap()
const citySchema = accountPreferencesSchema.shape.city.unwrap()
const languageSchema = accountPreferencesSchema.shape.language.unwrap()
const masterVolumeSchema = z.number().min(0).max(1)
const fadeSchema = z.literal(FADE_SECONDS)
const reminderFields = reminderSettingsSchema.omit({ lastNotifiedDate: true }).shape
const preferenceRules = {
  language: languageSchema,
  theme: themeSchema,
  backgroundMode: backgroundSchema,
  city: citySchema,
  masterVolume: masterVolumeSchema,
  fadeSeconds: fadeSchema,
  'reminder.enabled': reminderFields.enabled,
  'reminder.time': reminderFields.time,
  'reminder.weekdays': reminderFields.weekdays,
  'reminder.weekends': reminderFields.weekends,
  'reminder.paused': reminderFields.paused,
  'reminder.silent': reminderFields.silent,
}

function recentKey(trackIds: readonly string[]): string {
  return JSON.stringify([...trackIds].sort())
}

function orderedText(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0
}

function keepsDeletion(type: RecordType) {
  return type === 'session' || type === 'reflection' || type === 'mix'
}

function deletedVersion({ id, updatedAt }: CloudRecord): Deletion {
  return { id, updatedAt }
}

function validateIdentity(type: RecordType, key: string) {
  const prefix = `${type}:`
  if (!key.startsWith(prefix)) return
  const identity = key.slice(prefix.length)
  switch (type) {
    case 'session': case 'mix': case 'mixFavorite':
      return uuidSchema.safeParse(identity).success ? identity : undefined
    case 'reflection':
      return dateSchema.safeParse(identity).success ? identity : undefined
    case 'trackFavorite':
      return soundIdSchema.safeParse(identity).data === identity ? identity : undefined
    case 'preference':
      return Object.hasOwn(preferenceRules, identity) ? identity : undefined
    case 'recent': {
      try {
        const parsed = recentKeySchema.safeParse(JSON.parse(identity))
        return parsed.success && new Set(parsed.data).size === parsed.data.length
          && recentKey(parsed.data) === identity ? identity : undefined
      } catch {
        return
      }
    }
  }
}

function scopedRecord(scope: CloudScope, candidate: CloudRecord): CloudRecord | undefined {
  if (candidate?.owner !== scope.owner || candidate.realmId !== scope.realmId) return
  const parsed = recordSchema.safeParse(candidate)
  if (!parsed.success) return
  const row = parsed.data
  const identity = validateIdentity(row.type, row.key)
  if (identity === undefined) return
  if (row.deleted) {
    const { value: _, restoredFrom: _restored, ...tombstone } = row
    return tombstone
  }

  switch (row.type) {
    case 'session': {
      const value = sessionSchema.safeParse(row.value).data
      return value?.id === identity ? { ...row, value } : undefined
    }
    case 'reflection': {
      const value = dailyReflectionSchema.safeParse(row.value).data
      return value?.date === identity ? { ...row, value } : undefined
    }
    case 'mix': {
      const value = mixSchema.safeParse(row.value).data
      return value?.id === identity ? { ...row, value } : undefined
    }
    case 'recent': {
      const value = recentMixSchema.safeParse(row.value).data
      return value && recentKey(value.tracks.map(({ id }) => id)) === identity ? { ...row, value } : undefined
    }
    case 'trackFavorite':
      return row.value === true ? row : undefined
    case 'mixFavorite':
      return typeof row.value === 'boolean' ? row : undefined
    case 'preference': {
      const schema = preferenceRules[identity as keyof typeof preferenceRules]
      const value = schema.safeParse(row.value)
      return value.success ? { ...row, value: value.data } : undefined
    }
  }
}

function compareVersions(left: Deletion, right: Deletion) {
  return Date.parse(left.updatedAt) - Date.parse(right.updatedAt) || orderedText(left.id, right.id)
}

function takeNewer(next: CloudRecord, previous: CloudRecord) {
  if (keepsDeletion(next.type)) {
    const nextDeletion = next.deleted ? deletedVersion(next) : next.restoredFrom
    const previousDeletion = previous.deleted ? deletedVersion(previous) : previous.restoredFrom
    if (nextDeletion && previousDeletion) {
      const order = compareVersions(nextDeletion, previousDeletion)
      if (order) return order > 0
      if (next.deleted !== previous.deleted) return !next.deleted
    } else if (nextDeletion || previousDeletion) {
      return Boolean(nextDeletion)
    }
  }
  const elapsed = Date.parse(next.updatedAt) - Date.parse(previous.updatedAt)
  if (elapsed) return elapsed > 0
  if (next.deleted !== previous.deleted) return next.deleted === true
  return next.id > previous.id
}

export function mergeCloudRecords(scope: CloudScope, ...batches: ReadonlyArray<readonly CloudRecord[]>): CloudRecord[] {
  const result = new Map<string, CloudRecord>()
  for (const batch of batches) {
    for (const candidate of batch) {
      const row = scopedRecord(scope, candidate)
      if (!row) continue
      const prior = result.get(row.key)
      if (!prior || takeNewer(row, prior)) result.set(row.key, row)
    }
  }
  return [...result.values()].sort((first, second) => orderedText(first.key, second.key))
}

function flattenState({ records, preferences }: CloudState) {
  const values = new Map<string, RecordValue>()
  const set = (type: RecordType, identity: string, value: unknown) => {
    if (value !== undefined) values.set(`${type}:${identity}`, { type, value })
  }

  for (const record of records.sessions) set('session', record.id, sessionSchema.parse(record))
  for (const record of records.reflections) set('reflection', record.date, dailyReflectionSchema.parse(record))
  for (const record of records.savedMixes) {
    const mix = savedMixSchema.parse(record)
    set('mix', mix.id, mixSchema.parse(mix))
    set('mixFavorite', mix.id, mix.favorite ?? false)
  }

  const { audio, reminders, favorites } = settingsSchema.parse(records.settings)
  for (const favorite of favorites) set('trackFavorite', favorite, true)
  for (const record of audio.recentMixes) {
    const key = `recent:${recentKey(record.tracks.map(({ id }) => id))}`
    const existing = values.get(key)?.value
    const prior = recentMixSchema.safeParse(existing).data
    if (!prior || Date.parse(record.usedAt) > Date.parse(prior.usedAt)) values.set(key, { type: 'recent', value: record })
  }

  set('preference', 'masterVolume', audio.masterVolume)
  set('preference', 'fadeSeconds', audio.fadeSeconds)
  for (const key of Object.keys(reminderFields) as Array<keyof typeof reminderFields>) {
    set('preference', `reminder.${key}`, reminders[key])
  }
  for (const key of ['language', 'theme', 'backgroundMode', 'city'] as const) {
    set('preference', key, preferenceRules[key].optional().parse(preferences[key]))
  }
  return values
}

function newOperation(scope: CloudScope, key: string, type: RecordType, updatedAt: string, value?: unknown, restoredFrom?: Deletion): CloudRecord {
  return recordSchema.parse({
    ...scope, id: newId(), key, type, updatedAt,
    ...(value === undefined ? { deleted: true } : { value, restoredFrom }),
  })
}

export function makeCloudChanges(
  scope: CloudScope, before: CloudState, after: CloudState, updatedAt = new Date().toISOString(),
  known: readonly CloudRecord[] = [],
): CloudRecord[] {
  const previous = flattenState(before)
  const next = flattenState(after)
  const history = new Map(mergeCloudRecords(scope, known).map((row) => [row.key, row]))
  const changes: CloudRecord[] = []
  for (const [key, { type, value }] of next) {
    if (JSON.stringify(value) === JSON.stringify(previous.get(key)?.value)) continue
    const current = history.get(key)
    // A stale edit cannot revive a record. Only a new local entry after an observed deletion may do so.
    const restoredFrom = current?.deleted && keepsDeletion(type) && !previous.has(key)
      ? deletedVersion(current)
      : current?.restoredFrom
    changes.push(newOperation(scope, key, type, updatedAt, value, restoredFrom))
  }
  for (const [key, { type }] of previous) {
    if (!next.has(key)) changes.push(newOperation(scope, key, type, updatedAt))
  }
  return changes
}

export function seedCloudRecords(scope: CloudScope, guest: CloudState, existing: readonly CloudRecord[], updatedAt = new Date().toISOString()): CloudRecord[] {
  const touched = new Set(mergeCloudRecords(scope, existing).map(({ key }) => key))
  return [...flattenState(guest)].flatMap(([key, { type, value }]) =>
    touched.has(key) ? [] : [newOperation(scope, key, type, updatedAt, value)],
  )
}

function preference<T>(rows: Map<string, CloudRecord>, key: keyof typeof preferenceRules, schema: z.ZodType<T>): T | undefined {
  return schema.safeParse(rows.get(`preference:${key}`)?.value).data
}

export function readCloudState(scope: CloudScope, batches: readonly CloudRecord[]): CloudState {
  const live = mergeCloudRecords(scope, batches).filter(({ deleted }) => !deleted)
  const byKey = new Map(live.map((row) => [row.key, row]))
  const values = <T>(type: RecordType, schema: z.ZodType<T>) => live.flatMap((row) =>
    row.type === type ? [schema.parse(row.value)] : [],
  )

  // Two different date keys must never project the same reflection UUID to IndexedDB.
  const reflections = new Map<string, { row: CloudRecord; record: ReturnType<typeof dailyReflectionSchema.parse> }>()
  for (const row of live) {
    if (row.type !== 'reflection') continue
    const record = dailyReflectionSchema.parse(row.value)
    const prior = reflections.get(record.id)
    if (!prior || compareVersions(row, prior.row) > 0) reflections.set(record.id, { row, record })
  }

  const reminders = { ...DEFAULT_SETTINGS.reminders }
  for (const field of Object.keys(reminderFields) as Array<keyof typeof reminderFields>) {
    const result = reminderFields[field].safeParse(byKey.get(`preference:reminder.${field}`)?.value)
    if (result.success && result.data !== undefined) Object.assign(reminders, { [field]: result.data })
  }

  return {
    records: {
      sessions: orderSessions(values('session', sessionSchema).map(cleanSoundSession)),
      reflections: orderReflections([...reflections.values()].map(({ record }) => record)),
      savedMixes: orderMixes(values('mix', mixSchema).flatMap(mix => cleanSoundMix(mix) ?? []).map((mix) => ({
        ...mix, favorite: byKey.get(`mixFavorite:${mix.id}`)?.value === true,
      }))),
      settings: cleanSoundSettings(settingsSchema.parse({
        ...DEFAULT_SETTINGS,
        reminders,
        favorites: live.filter(({ type }) => type === 'trackFavorite').map(({ key }) => key.slice('trackFavorite:'.length)),
        audio: {
          masterVolume: preference(byKey, 'masterVolume', masterVolumeSchema) ?? DEFAULT_SETTINGS.audio.masterVolume,
          fadeSeconds: preference(byKey, 'fadeSeconds', fadeSchema) ?? DEFAULT_SETTINGS.audio.fadeSeconds,
          recentMixes: cleanRecentMixes(values('recent', recentMixSchema)).slice(0, MAX_RECENT_MIXES),
        },
      })),
    },
    preferences: {
      language: preference(byKey, 'language', languageSchema),
      theme: preference(byKey, 'theme', themeSchema),
      backgroundMode: preference(byKey, 'backgroundMode', backgroundSchema),
      ...byKey.has('preference:city') && { city: preference(byKey, 'city', citySchema) },
    },
  }
}
