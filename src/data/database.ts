import Dexie, { type Table } from 'dexie'
import { getSound } from '../audio/catalog'
import { isDateKey, parseDate } from './dates'
import { cleanSoundMix, cleanSoundSession, cleanSoundSettings, recentSignature } from './retiredSound'
import {
  accountBackupSchema,
  backupSchema,
  dailyReflectionSchema,
  DEFAULT_SETTINGS,
  MAX_RECENT_MIXES,
  MAX_SAVED_MIXES,
  newId,
  orderMixes,
  orderReflections,
  orderSessions,
  recentMixSchema,
  savedMixSchema,
  sessionSchema,
  settingsSchema,
  type AccountPreferences,
  type Backup,
  type DailyReflection,
  type ImportableBackup,
  type RecentMixInput,
  type RecordsSnapshot,
  type ReminderSettings,
  type SavedMix,
  type SavedMixInput,
  type Session,
  type Settings,
} from './models'

export class LunaDatabase extends Dexie {
  sessions!: Table<Session, string>
  dailyReflections!: Table<DailyReflection, string>
  settings!: Table<Settings, 'preferences'>
  soundMixes!: Table<SavedMix, string>
  migrationBackups!: Table<{ id: string }, string>

  constructor(name = 'luna-portfolio', readonly allowsMergedMixes = false) {
    super(name)
    this.version(1).stores({
      sessions: 'id, reflectionDate, startedAt',
      dailyReflections: 'id, &date',
      settings: 'id',
    })
    this.version(2).stores({ soundMixes: 'id, updatedAt' }).upgrade((transaction) =>
      transaction.table('settings').toCollection().modify((value: Partial<Settings>) => {
        value.audio ??= DEFAULT_SETTINGS.audio
      }),
    )
    this.version(3).stores({}).upgrade((transaction) =>
      transaction.table('soundMixes').toCollection().modify((mix: SavedMix) => {
        mix.favorite ??= false
      }),
    )
    // Account vaults already use version 4. Both local spaces apply this migration atomically.
    this.version(5).stores({ migrationBackups: 'id' }).upgrade(async transaction => {
      const sessions = transaction.table<Session, string>('sessions')
      const mixes = transaction.table<SavedMix, string>('soundMixes')
      const settings = transaction.table<Settings, string>('settings')
      const [oldSessions, oldMixes, oldSettings] = await Promise.all([
        sessions.toArray(), mixes.toArray(), settings.get('preferences'),
      ])
      const changedSessions = oldSessions.map(original => ({ original, cleaned: cleanSoundSession(original) }))
        .filter(({ original, cleaned }) => original !== cleaned)
      const changedMixes = oldMixes.map(original => ({ original, cleaned: cleanSoundMix(original) }))
        .filter(({ original, cleaned }) => original !== cleaned)
      const cleanedSettings = oldSettings && cleanSoundSettings(oldSettings)
      if (!changedSessions.length && !changedMixes.length && oldSettings === cleanedSettings) return

      await transaction.table('migrationBackups').put({ id: '2.8.1-audio',
        sessions: changedSessions.map(({ original }) => original), mixes: changedMixes.map(({ original }) => original),
        ...(oldSettings !== cleanedSettings ? { settings: oldSettings } : {}),
      })
      await sessions.bulkPut(changedSessions.map(({ cleaned }) => cleaned))
      await mixes.bulkPut(changedMixes.flatMap(({ cleaned }) => cleaned ?? []))
      await mixes.bulkDelete(changedMixes.flatMap(({ original, cleaned }) => cleaned ? [] : [original.id]))
      if (cleanedSettings && oldSettings !== cleanedSettings) await settings.put(cleanedSettings)
    })
  }

  get backupTables(): Table[] {
    return [this.sessions, this.dailyReflections, this.settings, this.soundMixes]
  }

  async readBackupPreferences(): Promise<AccountPreferences | undefined> { return undefined }
  async restoreBackupPreferences(_preferences: AccountPreferences): Promise<void> {}
}

export const database = new LunaDatabase()

export type SettingsUpdate =
  | Partial<Omit<Settings, 'id'>>
  | ((current: Settings) => Partial<Omit<Settings, 'id'>>)

export type ImportResult = {
  sessions: number
  reflections: number
  mixes: number
  duplicates: number
}

export class LunaDataError extends Error {
  constructor(
    readonly code: 'backup-json' | 'backup-shape' | 'mix-limit' | 'mix-missing' | 'mix-track',
    message: string,
  ) {
    super(message)
    this.name = 'LunaDataError'
  }
}

export async function readRecords(db = database): Promise<RecordsSnapshot> {
  return db.transaction('r', [db.sessions, db.dailyReflections, db.settings, db.soundMixes], async () => {
    const [sessions, reflections, settings, savedMixes] = await Promise.all([
      db.sessions.toArray(),
      db.dailyReflections.toArray(),
      db.settings.get('preferences'),
      db.soundMixes.toArray(),
    ])
    return {
      sessions: orderSessions(sessions),
      reflections: orderReflections(reflections),
      savedMixes: orderMixes(savedMixes),
      settings: settings ?? DEFAULT_SETTINGS,
    }
  })
}

export function applySettingsUpdate(current: Settings, update: SettingsUpdate): Settings {
  const changes = typeof update === 'function' ? update(current) : update
  const updated = { ...current, ...changes }
  if (current.reminders.lastNotifiedDate) {
    updated.reminders = {
      ...updated.reminders,
      lastNotifiedDate: current.reminders.lastNotifiedDate,
    }
  }
  return settingsSchema.parse(updated)
}

export async function writeSettings(update: SettingsUpdate, db = database): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await db.settings.get('preferences') ?? DEFAULT_SETTINGS
    await db.settings.put(applySettingsUpdate(current, update))
  })
}

export function prepareMix(input: SavedMixInput, count: number, existing?: SavedMix): SavedMix {
  if (input.id !== undefined && !existing) throw new LunaDataError('mix-missing', 'This mix no longer exists.')
  if (!existing && count >= MAX_SAVED_MIXES) {
    throw new LunaDataError('mix-limit', `You can save up to ${MAX_SAVED_MIXES} mixes.`)
  }
  const updatedAt = new Date().toISOString()
  const mix = savedMixSchema.parse({
    ...input,
    id: input.id ?? newId(),
    updatedAt,
    createdAt: existing ? existing.createdAt : updatedAt,
    favorite: existing?.favorite ?? false,
  })
  const previousTracks = new Set(existing?.tracks.map(({ id }) => id))
  if (mix.tracks.some(({ id }) => !getSound(id) && !previousTracks.has(id))) {
    throw new LunaDataError('mix-track', 'This mix includes an unavailable sound.')
  }
  return mix
}

export async function writeMix(input: SavedMixInput, db = database): Promise<SavedMix> {
  return db.transaction('rw', db.soundMixes, async () => {
    const count = await db.soundMixes.count()
    const existing = input.id === undefined ? undefined : await db.soundMixes.get(input.id)
    const mix = prepareMix(input, count, existing)
    await db.soundMixes.put(mix)
    return mix
  })
}

export async function toggleSavedMixFavorite(id: string, db = database): Promise<void> {
  await db.transaction('rw', db.soundMixes, async () => {
    const mix = await db.soundMixes.get(id)
    if (!mix) throw new LunaDataError('mix-missing', 'This mix no longer exists.')
    await db.soundMixes.update(id, { favorite: !mix.favorite })
  })
}

export function recentMixUpdate(input: RecentMixInput): SettingsUpdate {
  const mix = recentMixSchema.parse({ ...input, usedAt: input.usedAt ?? new Date().toISOString() })
  const signature = recentSignature(mix.tracks)

  return ({ audio }) => {
    const matching = audio.recentMixes.find((recent) => recentSignature(recent.tracks) === signature)
    if (matching && Date.parse(matching.usedAt) > Date.parse(mix.usedAt)) return {}
    const otherMixes = audio.recentMixes.filter((recent) => recentSignature(recent.tracks) !== signature)
    const latest = {
      ...mix,
      name: mix.name ?? matching?.name,
      presetId: mix.presetId ?? (mix.name ? undefined : matching?.presetId),
    }
    return { audio: { ...audio, recentMixes: [latest, ...otherMixes]
      .sort((a, b) => Date.parse(b.usedAt) - Date.parse(a.usedAt)).slice(0, MAX_RECENT_MIXES) } }
  }
}

export async function writeSession(record: Session, db = database): Promise<void> {
  await db.sessions.put(sessionSchema.parse(record))
}

export function resolveReflection(
  record: DailyReflection,
  existingDate?: DailyReflection,
  existingId?: DailyReflection,
): DailyReflection {
  if (existingId && existingId.date !== record.date) {
    throw new Error('This reflection ID belongs to another date.')
  }
  if (!existingDate) return record
  return { ...record, id: existingDate.id, ...(record.notes === undefined && existingDate.notes !== undefined
    ? { notes: existingDate.notes }
    : {}) }
}

export async function writeReflection(record: DailyReflection, db = database): Promise<void> {
  const parsed = dailyReflectionSchema.parse(record)
  await db.transaction('rw', db.dailyReflections, async () => {
    const existingDate = await db.dailyReflections.where('date').equals(parsed.date).first()
    const existingId = await db.dailyReflections.get(parsed.id)
    await db.dailyReflections.put(resolveReflection(parsed, existingDate, existingId))
  })
}

export async function exportBackup(db = database): Promise<Backup> {
  return db.transaction('r', db.backupTables, async () => {
    const data = await readRecords(db)
    const preferences = await db.readBackupPreferences()
    return {
      version: 3,
      exportedAt: new Date().toISOString(),
      sessions: data.sessions,
      dailyReflections: data.reflections,
      soundMixes: data.savedMixes,
      settings: data.settings,
      ...(preferences && { preferences }),
    }
  })
}

export function parseBackup(input: unknown, allowsMergedMixes = false): ImportableBackup {
  let raw = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input)
    } catch {
      throw new LunaDataError('backup-json', 'Choose a file containing valid JSON.')
    }
  }

  const validated = (allowsMergedMixes ? accountBackupSchema : backupSchema).safeParse(raw)
  if (!validated.success) {
    const issue = validated.error.issues[0]
    const field = issue.path.join('.')
    const location = field ? ` at "${field}"` : ''
    throw new LunaDataError('backup-shape', `This file is not a valid Luna backup${location}.`)
  }
  return validated.data
}

export async function importBackup(input: unknown, db = database): Promise<ImportResult> {
  const backup = parseBackup(input, db.allowsMergedMixes)

  return db.transaction('rw', db.backupTables, async () => {
    const [sessionKeys, reflectionIds, reflectionDates, mixKeys, currentSettings] = await Promise.all([
      db.sessions.toCollection().primaryKeys(),
      db.dailyReflections.toCollection().primaryKeys(),
      db.dailyReflections.orderBy('date').keys(),
      db.soundMixes.toCollection().primaryKeys(),
      db.settings.get('preferences'),
    ])
    const sessionIds = new Set(sessionKeys)
    const dailyIds = new Set(reflectionIds)
    const dailyDates = new Set(reflectionDates)
    const mixIds = new Set(mixKeys)
    const incomingMixes: SavedMix[] = backup.version === 1 ? [] : backup.soundMixes.flatMap(mix => cleanSoundMix(mix) ?? [])
    const sessions = backup.sessions.filter((record) => {
      if (sessionIds.has(record.id)) return false
      sessionIds.add(record.id)
      return true
    })
    const reflections = backup.dailyReflections.filter((record) => {
      if (dailyIds.has(record.id) || dailyDates.has(record.date)) return false
      dailyIds.add(record.id)
      dailyDates.add(record.date)
      return true
    })
    const mixes = incomingMixes.filter((record) => {
      if (mixIds.has(record.id)) return false
      mixIds.add(record.id)
      return true
    })
    if (!db.allowsMergedMixes && mixIds.size > MAX_SAVED_MIXES) {
      throw new LunaDataError('mix-limit', `The backup would exceed the ${MAX_SAVED_MIXES}-mix limit.`)
    }

    if (sessions.length) await db.sessions.bulkAdd(sessions.map(cleanSoundSession))
    if (reflections.length) await db.dailyReflections.bulkAdd(reflections)
    if (mixes.length) {
      await db.soundMixes.bulkAdd(mixes.map((mix) => ({ ...mix, favorite: mix.favorite ?? false })))
    }

    const existingReminderDate = currentSettings?.reminders.lastNotifiedDate ?? ''
    const importedReminderDate = backup.settings.reminders.lastNotifiedDate ?? ''
    if (existingReminderDate > importedReminderDate) {
      backup.settings.reminders.lastNotifiedDate = existingReminderDate
    }
    const audio = backup.version === 1 ? currentSettings?.audio ?? DEFAULT_SETTINGS.audio : backup.settings.audio
    await db.settings.put(cleanSoundSettings({ ...backup.settings, audio }))
    if (backup.version === 3 && backup.preferences) await db.restoreBackupPreferences(backup.preferences)

    return {
      sessions: sessions.length,
      reflections: reflections.length,
      mixes: mixes.length,
      duplicates: backup.sessions.length - sessions.length
        + backup.dailyReflections.length - reflections.length
        + incomingMixes.length - mixes.length,
    }
  })
}

export async function clearData(db = database): Promise<void> {
  await db.transaction('rw', [...db.backupTables, db.migrationBackups], async () => {
    await Promise.all([db.sessions.clear(), db.dailyReflections.clear(), db.settings.clear(), db.soundMixes.clear(), db.migrationBackups.clear()])
  })
}

export async function reserveReminder(
  date: string,
  expected: ReminderSettings,
  db = database,
): Promise<boolean> {
  if (!isDateKey(date)) return false
  const day = parseDate(date).getDay()
  return db.transaction('rw', db.settings, async () => {
    const settings = await db.settings.get('preferences')
    if (!settings) return false

    const current = settings.reminders
    const isWeekend = day === 0 || day === 6
    const isSelectedDay = isWeekend ? current.weekends : current.weekdays
    const changed = current.enabled !== expected.enabled
      || current.time !== expected.time
      || current.weekdays !== expected.weekdays
      || current.weekends !== expected.weekends
      || current.paused !== expected.paused
      || current.silent !== expected.silent

    if (!current.enabled || current.paused || !isSelectedDay || changed
      || (current.lastNotifiedDate && current.lastNotifiedDate >= date)) return false

    await db.settings.put({ ...settings, reminders: { ...current, lastNotifiedDate: date } })
    return true
  })
}
