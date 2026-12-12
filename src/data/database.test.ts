import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  clearData,
  exportBackup,
  importBackup,
  LunaDatabase,
  readRecords,
  reserveReminder,
  recentMixUpdate,
  toggleSavedMixFavorite,
  writeMix,
  writeReflection,
  writeSession,
  writeSettings,
} from './database'
import { createDemoData } from './demo'
import { backupSchema, DEFAULT_SETTINGS, MAX_SAVED_MIXES, newId, type DailyReflection, type MixTrack, type Session } from './models'

const reflection: DailyReflection = {
  id: 'be2ed564-568b-4e25-81e3-7155f0dd5bf0',
  date: '2026-11-03',
  sleepQuality: 4,
  focus: 3,
}

const session: Session = {
  id: '624a4cdd-fc3d-4cae-bd88-c9ca2d0a9a6c',
  startedAt: '2026-11-03T15:03:45.000Z',
  endedAt: '2026-11-03T15:04:45.000Z',
  reflectionDate: '2026-11-03',
  durationSeconds: 60,
  mode: 'breathing',
  completed: true,
}

let db: LunaDatabase

beforeEach(() => {
  db = new LunaDatabase(`luna-test-${newId()}`)
})

afterEach(async () => {
  await db.delete()
})

describe('local records', () => {
  it('backs up and repairs only retired audio references during the V5 migration', async () => {
    const old = new Dexie(db.name)
    old.version(3).stores({ sessions: 'id, reflectionDate, startedAt', dailyReflections: 'id, &date',
      settings: 'id', soundMixes: 'id, updatedAt' })
    const wind = { id: 'mountain-wind', volume: 0.34, muted: false }
    const gust = { id: 'whistling-gusts', volume: 0.13, muted: true }
    const updatedAt = '2026-11-03T15:00:00.000Z'
    const kept = { id: newId(), name: 'Wind and gust', tracks: [gust, wind], updatedAt, favorite: true }
    const emptied = { id: newId(), name: 'Gust only', tracks: [gust], updatedAt }
    const history = { ...session, mode: 'sound', soundId: gust.id, soundIds: [gust.id, wind.id] }
    const workingSettings = { ...DEFAULT_SETTINGS, favorites: [gust.id, wind.id], audio: { ...DEFAULT_SETTINGS.audio,
      recentMixes: [{ usedAt: updatedAt, tracks: [wind] }, { usedAt: session.startedAt, tracks: [gust, wind] }],
    } }
    await old.table('soundMixes').bulkAdd([kept, emptied])
    await old.table('sessions').put(history)
    await old.table('dailyReflections').put(reflection)
    await old.table('settings').put(workingSettings)
    old.close()

    const migrated = await readRecords(db)
    expect(migrated.savedMixes).toEqual([{ ...kept, tracks: [wind] }])
    expect(migrated.reflections).toEqual([reflection])
    expect(migrated.sessions).toEqual([{ ...history, soundId: wind.id, soundIds: [wind.id] }])
    expect(migrated.settings.favorites).toEqual([wind.id])
    expect(migrated.settings.audio.recentMixes).toEqual([{ usedAt: session.startedAt, tracks: [wind] }])
    const repair = await db.migrationBackups.get('2.8.1-audio')
    expect(repair).toMatchObject({ mixes: expect.arrayContaining([kept, emptied]), sessions: [history], settings: workingSettings })
    db.close({ disableAutoOpen: false })
    expect(await readRecords(db)).toEqual(migrated)
    expect(await db.migrationBackups.count()).toBe(1)
    await clearData(db)
    expect(await db.migrationBackups.count()).toBe(0)
  })

  it('updates a session by UUID when feedback is added', async () => {
    await writeSession(session, db)
    await writeSession({ ...session, feedback: 5 }, db)
    expect((await readRecords(db)).sessions).toEqual([{ ...session, feedback: 5 }])
  })

  it('retains a single reflection per date across concurrent writes', async () => {
    await Promise.all([
      writeReflection(reflection, db),
      writeReflection({ ...reflection, id: newId(), focus: 5 }, db),
    ])
    expect((await readRecords(db)).reflections).toEqual([{ ...reflection, focus: 5 }])
  })

  it('rejects invalid or incomplete data without writing partial changes', async () => {
    const exported = await exportBackup(db)
    await expect(importBackup({
      ...exported,
      sessions: [session],
      dailyReflections: [{ ...reflection, focus: 6 }],
    }, db)).rejects.toThrow('dailyReflections.0.focus')
    await expect(writeSession({ ...session, completed: false, feedback: 5 }, db)).rejects.toThrow()
    await expect(writeSession({ ...session, durationSeconds: 120 }, db)).rejects.toThrow()
    expect(await exportBackup(db)).toMatchObject({ sessions: [], dailyReflections: [] })
  })

  it('exports validated JSON, preserves existing records and prevents duplicate imports', async () => {
    await writeSession(session, db)
    await writeReflection(reflection, db)
    await writeSettings({ favorites: ['gentle-rain'] }, db)
    const original = await exportBackup(db)
    const backup = {
      ...original,
      sessions: [session, { ...session, id: newId() }],
      dailyReflections: [
        { ...reflection, focus: 1 },
        { ...reflection, id: newId(), focus: 2 },
        { ...reflection, id: newId(), date: '2026-11-04' },
      ],
    }

    await expect(importBackup(JSON.stringify(backup), db)).resolves.toEqual({
      sessions: 1, reflections: 1, mixes: 0, duplicates: 3,
    })
    await expect(importBackup(JSON.stringify(backup), db)).resolves.toEqual({
      sessions: 0, reflections: 0, mixes: 0, duplicates: 5,
    })
    expect(backupSchema.parse(await exportBackup(db))).toMatchObject({
      version: 3,
      settings: { favorites: ['gentle-rain'] },
      dailyReflections: [{ date: '2026-11-04' }, reflection],
    })
  })

  it('deletes sessions, reflections and preferences before restoring a backup', async () => {
    await writeSession(session, db)
    await writeReflection(reflection, db)
    await writeSettings({ favorites: ['soft-piano'] }, db)
    const backup = await exportBackup(db)

    await clearData(db)
    expect(await readRecords(db)).toEqual({
      sessions: [], reflections: [], savedMixes: [], settings: DEFAULT_SETTINGS,
    })

    await importBackup(backup, db)
    expect(await readRecords(db)).toMatchObject({
      sessions: [session],
      reflections: [reflection],
      settings: { favorites: ['soft-piano'] },
    })
  })

  it('deduplicates reminders atomically and preserves the sent date through settings edits', async () => {
    const reminder = { ...DEFAULT_SETTINGS.reminders, enabled: true, weekends: false }
    await writeSettings({ reminders: reminder }, db)
    expect(await reserveReminder('2026-11-01', reminder, db)).toBe(false)
    expect(await reserveReminder('2026-11-02', { ...reminder, time: '11:00' }, db)).toBe(false)
    const results = await Promise.all([
      reserveReminder('2026-11-02', reminder, db),
      reserveReminder('2026-11-02', reminder, db),
    ])
    expect(results).toEqual([true, false])

    await writeSettings({ reminders: { ...reminder, time: '18:00' } }, db)
    expect(await reserveReminder('2026-11-02', { ...reminder, time: '18:00' }, db)).toBe(false)
    expect(await reserveReminder('2026-11-03', { ...reminder, time: '18:00' }, db)).toBe(true)
  })
})

describe('demo fixtures', () => {
  it('generates the same complete sample for a given local anchor', () => {
    const demo = createDemoData('2026-11-09')
    expect(demo).toEqual(createDemoData('2026-11-09'))
    expect(demo.sessions).toHaveLength(14)
    expect(demo.reflections).toHaveLength(14)
    expect(demo.reflections.at(0)?.date).toBe('2026-11-09')
    expect(demo.reflections.at(-1)?.date).toBe('2026-10-27')
    expect(() => backupSchema.parse({
      version: 3,
      exportedAt: session.startedAt,
      sessions: demo.sessions,
      dailyReflections: demo.reflections,
      soundMixes: demo.savedMixes,
      settings: demo.settings,
    })).not.toThrow()
  })
})

const tracks: MixTrack[] = [
  { id: 'gentle-rain', volume: 0.7, muted: false },
  { id: 'thunderstorm', volume: 0.3, muted: true },
]
const legacyTracks = [tracks[0], { id: 'retired-sound', volume: 0.28, muted: true }]

const legacySettings = {
  id: 'preferences',
  favorites: ['gentle-rain'],
  reminders: { ...DEFAULT_SETTINGS.reminders, time: '20:30', enabled: true },
}

describe('Luna 2.5 audio records', () => {
  it('migrates an openable Dexie v1 database without replacing any personal records', async () => {
    const old = new Dexie(db.name)
    old.version(1).stores({
      sessions: 'id, reflectionDate, startedAt',
      dailyReflections: 'id, &date',
      settings: 'id',
    })
    await old.table('sessions').add(session)
    await old.table('settings').put(legacySettings)
    await old.table('dailyReflections').put({ ...reflection, notes: 'Kept from a previous version' })
    old.close()

    expect(await readRecords(db)).toEqual({
      sessions: [session],
      reflections: [{ ...reflection, notes: 'Kept from a previous version' }],
      settings: { ...legacySettings, audio: DEFAULT_SETTINGS.audio },
      savedMixes: [],
    })
    await writeReflection({ ...reflection, focus: 5 }, db)
    expect((await readRecords(db)).reflections[0].notes).toBe('Kept from a previous version')
  })

  it('persists, edits, loads and deletes named mixes while preserving per-track controls', async () => {
    const saved = await writeMix({ name: ' Rainy night ', tracks }, db)
    expect(saved).toMatchObject({ name: 'Rainy night', tracks })
    db.close()
    db = new LunaDatabase(db.name)
    expect((await readRecords(db)).savedMixes).toEqual([saved])

    const edited = await writeMix({ id: saved.id, name: 'Ocean', tracks: [
      { id: 'ocean-waves', volume: 0.25, muted: true },
    ] }, db)
    expect((await readRecords(db)).savedMixes).toEqual([edited])
    expect(edited.id).toBe(saved.id)
    await db.soundMixes.delete(saved.id)
    expect((await readRecords(db)).savedMixes).toEqual([])
    await expect(writeMix({ ...saved, name: 'Gone' }, db)).rejects.toMatchObject({ code: 'mix-missing' })
  })

  it('deduplicates recent mix compositions and keeps the newest per-track controls', async () => {
    await writeSettings(recentMixUpdate({ tracks, name: 'Rainy night', presetId: 'rainy-night' }), db)
    const altered = [...tracks].reverse().map((track) => ({ ...track, volume: 0.1 }))
    await writeSettings(recentMixUpdate({ tracks: altered }), db)
    await writeSettings((current) => ({ audio: { ...current.audio, fadeSeconds: 60 } }), db)
    expect((await readRecords(db)).settings.audio).toMatchObject({
      fadeSeconds: 60,
      recentMixes: [{ name: 'Rainy night', presetId: 'rainy-night', tracks: altered }],
    })
  })

  it('imports a v1 backup and round trips the current backup without losing audio settings or mixes', async () => {
    const mix = await writeMix({ name: 'Rainy night', tracks }, db)
    await writeSettings((current) => ({ audio: { ...current.audio, masterVolume: 0.42 } }), db)
    const legacy = {
      version: 1,
      exportedAt: session.startedAt,
      sessions: [session],
      dailyReflections: [reflection],
      settings: legacySettings,
    }
    await expect(importBackup(JSON.stringify(legacy), db)).resolves.toEqual({
      sessions: 1, reflections: 1, mixes: 0, duplicates: 0,
    })
    const backup = await exportBackup(db)
    expect(backup).toMatchObject({
      version: 3,
      settings: { ...legacySettings, audio: { masterVolume: 0.42 } },
      soundMixes: [mix],
    })

    await clearData(db)
    await expect(importBackup(JSON.stringify(backup), db)).resolves.toMatchObject({ mixes: 1 })
    await expect(importBackup(backup, db)).resolves.toMatchObject({ mixes: 0, duplicates: 3 })
    expect((await readRecords(db)).savedMixes).toEqual([mix])
  })

  it('enforces the mix cap across concurrent writes and rejects oversized imports atomically', async () => {
    const attempts = await Promise.allSettled(Array.from({ length: MAX_SAVED_MIXES + 1 }, (_, index) =>
      writeMix({ name: `Mix ${index}`, tracks }, db),
    ))
    expect(attempts.filter((result) => result.status === 'fulfilled')).toHaveLength(MAX_SAVED_MIXES)
    expect(attempts.filter((result) => result.status === 'rejected')).toHaveLength(1)
    const previous = await exportBackup(db)
    const backup = {
      ...previous,
      sessions: [session],
      soundMixes: [{ ...previous.soundMixes[0], id: newId() }],
    }
    await expect(importBackup(backup, db)).rejects.toMatchObject({ code: 'mix-limit' })
    expect((await readRecords(db)).sessions).toEqual([])
    expect((await readRecords(db)).savedMixes).toEqual(previous.soundMixes)
  })

  it('rejects repeated sound IDs and invalid per-track settings', async () => {
    await expect(writeMix({ name: 'Duplicate', tracks: [tracks[0], tracks[0]] }, db)).rejects.toThrow()
    await expect(writeMix({ name: 'Invalid volume', tracks: [{ ...tracks[0], volume: 1.01 }] }, db)).rejects.toThrow()
    expect((await readRecords(db)).savedMixes).toEqual([])
  })
})

describe('Luna 2.6 audio records', () => {
  it('migrates a Dexie v2 mix and preserves tracks, history and notes', async () => {
    const old = new Dexie(db.name)
    old.version(1).stores({
      sessions: 'id, reflectionDate, startedAt',
      dailyReflections: 'id, &date',
      settings: 'id',
    })
    old.version(2).stores({ soundMixes: 'id, updatedAt' })
    const mix = {
      id: newId(), name: 'Archive', tracks: legacyTracks, updatedAt: session.startedAt,
    }
    const recent = { tracks: legacyTracks, usedAt: session.startedAt }
    const savedSettings = {
      ...legacySettings,
      audio: { ...DEFAULT_SETTINGS.audio, recentMixes: [recent] },
    }
    await old.table('soundMixes').put(mix)
    await old.table('settings').put(savedSettings)
    await old.table('sessions').put(session)
    await old.table('dailyReflections').put({ ...reflection, notes: 'Keep this note' })
    old.close()

    expect(await readRecords(db)).toEqual({
      sessions: [session],
      reflections: [{ ...reflection, notes: 'Keep this note' }],
      savedMixes: [{ ...mix, favorite: false }],
      settings: savedSettings,
    })
    const edited = await writeMix({ ...mix, name: 'Renamed archive' }, db)
    expect(edited.tracks).toEqual(legacyTracks)
    await writeSettings({ favorites: ['soft-piano'] }, db)
    expect((await readRecords(db)).settings.audio.recentMixes).toEqual([recent])
    await expect(writeMix({ name: 'New with an invalid sound', tracks: legacyTracks }, db))
      .rejects.toMatchObject({ code: 'mix-track' })
  })

  it('keeps favorite changes atomic through edits and reloads', async () => {
    const saved = await writeMix({ name: 'Rainy night', tracks }, db)
    await Promise.all([toggleSavedMixFavorite(saved.id, db), toggleSavedMixFavorite(saved.id, db)])
    expect(await db.soundMixes.get(saved.id)).toEqual({ ...saved, favorite: false })
    await toggleSavedMixFavorite(saved.id, db)
    expect(await db.soundMixes.get(saved.id)).toEqual({ ...saved, favorite: true })
    const edited = await writeMix({ id: saved.id, name: 'New name', tracks: [tracks[0]] }, db)
    db.close()
    db = new LunaDatabase(db.name)
    expect((await readRecords(db)).savedMixes).toEqual([{ ...edited, favorite: true }])
    await expect(toggleSavedMixFavorite(newId(), db)).rejects.toMatchObject({ code: 'mix-missing' })
  })

  it('imports legacy v2 unavailable IDs and preserves favorite and session metadata in v3 backups', async () => {
    const mix = { id: newId(), name: 'Old mix', tracks: legacyTracks, updatedAt: session.startedAt }
    const oldBackup = {
      version: 2,
      exportedAt: session.startedAt,
      sessions: [],
      dailyReflections: [],
      settings: { ...legacySettings, audio: DEFAULT_SETTINGS.audio },
      soundMixes: [mix],
    }

    await expect(importBackup(oldBackup, db)).resolves.toMatchObject({ mixes: 1 })
    expect(await db.soundMixes.get(mix.id)).toEqual({ ...mix, favorite: false })
    await toggleSavedMixFavorite(mix.id, db)
    await expect(importBackup(oldBackup, db)).resolves.toMatchObject({ mixes: 0, duplicates: 1 })
    const multiTrackSession = {
      ...session, mode: 'combined' as const, soundId: 'gentle-rain',
      soundIds: ['gentle-rain', 'thunderstorm'], soundPresetId: 'rainy-night',
    }
    await writeSession(multiTrackSession, db)
    const backup = await exportBackup(db)
    expect(backup).toMatchObject({ version: 3, sessions: [multiTrackSession], soundMixes: [{ ...mix, favorite: true }] })
    await clearData(db)
    await expect(importBackup(JSON.stringify(backup), db)).resolves.toMatchObject({ mixes: 1, sessions: 1 })
    expect((await readRecords(db)).savedMixes).toEqual([{ ...mix, favorite: true }])
    expect((await readRecords(db)).sessions).toEqual([multiTrackSession])
  })

  it('rejects invalid favorite values before making any backup changes', async () => {
    const backup = await exportBackup(db)
    const invalid = {
      ...backup,
      dailyReflections: [reflection],
      soundMixes: [{ id: newId(), name: 'Bad flag', tracks, updatedAt: session.startedAt, favorite: 'true' }],
    }
    await expect(importBackup(invalid, db)).rejects.toThrow('soundMixes.0.favorite')
    expect((await readRecords(db)).reflections).toEqual([])
  })
})
