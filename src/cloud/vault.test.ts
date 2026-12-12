import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exportBackup, importBackup, LunaDatabase, readRecords, writeMix, writeReflection, writeSettings } from '../data/database'
import { DEFAULT_SETTINGS, MAX_SAVED_MIXES, newId, type DailyReflection } from '../data/models'
import { AccountVault } from './vault'
import { seedCloudRecords } from './records'

const scope = { owner: 'account', realmId: 'account' }
const reflection: DailyReflection = {
  id: 'be2ed564-568b-4e25-81e3-7155f0dd5bf0',
  date: '2026-12-09',
  sleepQuality: 4,
  focus: 3,
}

let desktop: AccountVault
let phone: AccountVault

beforeEach(() => {
  desktop = new AccountVault(scope, `desk-${newId()}`)
  phone = new AccountVault(scope, `phone-${newId()}`)
})

afterEach(async () => {
  await Promise.all([desktop.delete(), phone.delete()])
})

describe('indexed account vault across two simulated devices', () => {
  it('upgrades a V4 account vault and projects older replica operations without the retired track', async () => {
    const old = new Dexie(desktop.name)
    old.version(4).stores({ sessions: 'id, reflectionDate, startedAt', dailyReflections: 'id, &date',
      settings: 'id', soundMixes: 'id, updatedAt', metadata: 'id', cloudEvents: 'id' })
    const removed = { id: 'whistling-gusts', volume: 0.25, muted: false }
    const kept = { id: 'mountain-wind', volume: 0.51, muted: false }
    const mix = { id: newId(), name: 'Old mix', updatedAt: '2026-12-09T16:00:00.000Z', tracks: [removed, kept] }
    const settings = { ...DEFAULT_SETTINGS, favorites: [removed.id, kept.id] }
    const mirror = { records: { savedMixes: [mix], reflections: [reflection], sessions: [], settings }, preferences: {} }
    const rows = seedCloudRecords(scope, mirror, [])
    await old.table('settings').put(settings)
    await old.table('soundMixes').put(mix)
    await old.table('dailyReflections').put(reflection)
    await old.table('metadata').put({ id: 'account', current: {}, mirror })
    await old.table('cloudEvents').bulkAdd(rows)
    old.close()

    expect((await readRecords(desktop)).savedMixes[0].tracks).toEqual([kept])
    expect(await desktop.migrationBackups.get('2.8.1-audio')).toMatchObject({ mixes: [mix] })
    await desktop.capture(rows)
    await phone.capture(rows)
    for (const vault of [desktop, phone]) {
      expect(await readRecords(vault)).toMatchObject({
        reflections: [reflection], settings: { favorites: [kept.id] },
        savedMixes: [{ ...mix, tracks: [kept] }],
      })
    }
  })
  it('leaves the source and account vault intact if first-copy validation fails', async () => {
    const guest = new LunaDatabase(`guest-${newId()}`)
    const invalid = { ...reflection, focus: 7 }
    try {
      // An old database can contain rows written before current input validation.
      await guest.dailyReflections.add(invalid)
      const original = await readRecords(guest)
      await expect(desktop.capture([], { records: original, preferences: {} })).rejects.toThrow()
      expect(await desktop.readMetadata()).toBeUndefined()
      expect(await desktop.cloudEvents.count()).toBe(0)
      expect((await readRecords(desktop)).reflections).toEqual([])
      expect(await readRecords(guest)).toEqual(original)
    } finally {
      await guest.delete()
    }
  })

  it('syncs a deletion over stale offline edits and allows explicit recreation after observing it', async () => {
    const initial = await desktop.capture([], {
      records: { sessions: [], reflections: [reflection], savedMixes: [], settings: DEFAULT_SETTINGS },
      preferences: {},
    })
    await desktop.acknowledge(initial.pending)
    await phone.capture(initial.pending)
    expect((await readRecords(phone)).reflections).toEqual([reflection])

    await writeReflection({ ...reflection, sleepQuality: 2 }, phone)
    await desktop.dailyReflections.delete(reflection.id)
    const deletion = await desktop.capture()
    await desktop.acknowledge(deletion.pending)
    const [tombstone] = deletion.pending
    expect(tombstone).toMatchObject({ deleted: true, type: 'reflection' })

    await phone.capture(deletion.pending)
    expect((await readRecords(phone)).reflections).toEqual([])

    const replacement: DailyReflection = { ...reflection, id: newId(), sleepQuality: 5 }
    await writeReflection(replacement, phone)
    const recovered = await phone.capture()
    expect(recovered.pending).toContainEqual(expect.objectContaining({
      value: replacement,
      restoredFrom: { id: tombstone.id, updatedAt: tombstone.updatedAt },
    }))
    await desktop.capture(recovered.pending)
    expect((await readRecords(desktop)).reflections).toEqual([replacement])

    const edited = { ...replacement, sleepQuality: 1 }
    await writeReflection(edited, desktop)
    const subsequent = await desktop.capture()
    await phone.capture(subsequent.pending)
    expect((await readRecords(phone)).reflections).toEqual([edited])
  })

  it('preserves a reminder send date on its device and never includes it in sync operations', async () => {
    await desktop.capture()
    const guestSettings = { ...DEFAULT_SETTINGS.reminders, enabled: true, lastNotifiedDate: '2026-12-09' }
    await writeSettings({ reminders: guestSettings }, desktop)
    const outcome = await desktop.capture()
    expect(outcome.pending).toEqual([expect.objectContaining({ key: 'preference:reminder.enabled', value: true })])
    await phone.capture(outcome.pending)
    expect((await readRecords(phone)).settings.reminders).toEqual({ ...DEFAULT_SETTINGS.reminders, enabled: true })
    expect((await readRecords(desktop)).settings.reminders).toEqual(guestSettings)
  })

  it('exports and restores a merged account backup while keeping the cap on new mixes', async () => {
    const tracks = [{ id: 'window-rain', volume: 0.5, muted: false }]
    await desktop.capture()
    await phone.capture()
    const city = { id: 2, name: 'Sydney', latitude: -33.87, longitude: 151.21 }
    const preferences = { language: 'ja', theme: 'light', backgroundMode: 'weather', city } as const
    await desktop.setPreference('language', preferences.language)
    await desktop.setPreference('theme', preferences.theme)
    await desktop.setPreference('backgroundMode', preferences.backgroundMode)
    await desktop.setPreference('city', city)
    for (let index = 0; index < MAX_SAVED_MIXES; index++) {
      await writeMix({ name: `Desktop mix ${index}`, tracks }, desktop)
    }
    const savedOnPhone = await writeMix({ name: 'Phone mix', tracks }, phone)
    const { pending } = await phone.capture()
    await desktop.capture(pending)

    const backup = await exportBackup(desktop)
    expect(backup.soundMixes).toHaveLength(MAX_SAVED_MIXES + 1)
    expect(backup.preferences).toEqual(preferences)
    await expect(importBackup(JSON.stringify(backup), phone)).resolves.toMatchObject({ mixes: MAX_SAVED_MIXES, duplicates: 1 })
    expect(await phone.readBackupPreferences()).toEqual(preferences)
    expect((await readRecords(phone)).savedMixes.map(row => row.id).sort()).toEqual(backup.soundMixes.map(row => row.id).sort())
    expect((await phone.capture()).pending).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'preference:language', value: preferences.language }),
      expect.objectContaining({ key: 'preference:theme', value: preferences.theme }),
      expect.objectContaining({ key: 'preference:backgroundMode', value: preferences.backgroundMode }),
      expect.objectContaining({ key: 'preference:city', value: city }),
    ]))
    await expect(importBackup({ ...backup, preferences: { language: 'invalid' } }, phone))
      .rejects.toMatchObject({ code: 'backup-shape' })
    expect(await phone.readBackupPreferences()).toEqual(preferences)
    await expect(writeMix({ name: 'Extra mix', tracks }, phone)).rejects.toMatchObject({ code: 'mix-limit' })
    await expect(writeMix({ ...savedOnPhone, name: 'Renamed phone mix' }, phone)).resolves.toMatchObject({ id: savedOnPhone.id })
  })
})
