import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, MAX_RECENT_MIXES, type DailyReflection, type SavedMix, type Session } from '../data/models'
import { makeCloudChanges, mergeCloudRecords, readCloudState, seedCloudRecords, type CloudScope, type CloudState } from './records'

const account: CloudScope = { owner: 'first-user', realmId: 'first-private-realm' }
const otherAccount: CloudScope = { owner: 'second-user', realmId: 'second-private-realm' }
const seedTime = '2026-12-10T12:00:00.000Z'
const editTime = '2026-12-10T12:30:00.000Z'
const deleteTime = '2026-12-10T13:00:00.000Z'

function empty(): CloudState {
  return {
    preferences: {},
    records: {
      sessions: [], reflections: [], savedMixes: [], settings: {
        ...DEFAULT_SETTINGS, favorites: [], reminders: { ...DEFAULT_SETTINGS.reminders },
        audio: { ...DEFAULT_SETTINGS.audio, recentMixes: [] },
      },
    },
  }
}

function uuid(n: number) {
  return `c0de2028-0000-4000-8000-${n.toString(16).padStart(12, '0')}`
}

function session(n: number): Session {
  return {
    id: uuid(n), startedAt: '2026-12-09T19:58:00.000Z', endedAt: '2026-12-09T20:00:00.000Z',
    reflectionDate: '2026-12-10', durationSeconds: 120, mode: 'combined', completed: true,
    soundIds: ['window-rain', 'historical-sound'], soundPresetId: 'rainy-night',
    notes: 'Quiet evening', feedback: 4, mood: 'calm', inhaleSeconds: 4, exhaleSeconds: 6,
  }
}

function reflection(n: number, date = '2026-12-10'): DailyReflection {
  return { id: uuid(n), date, sleepQuality: 4, focus: 3, sleepHours: 7, stress: 2, notes: 'Morning record' }
}

function mix(n: number): SavedMix {
  return {
    id: uuid(n), name: 'Rain and wind', favorite: false, updatedAt: seedTime,
    tracks: [{ id: 'window-rain', volume: 0.6, muted: false }, { id: 'historical-sound', volume: 0.4, muted: true }],
  }
}

describe('account-scoped cloud changes', () => {
  it('round trips the private inventory with old sound IDs, ordering and field-level preferences', () => {
    const guest = empty()
    guest.records.sessions = [session(1)]
    guest.records.reflections = [reflection(2)]
    const favoriteMix = { ...mix(3), favorite: true, createdAt: seedTime }
    guest.records.savedMixes = [favoriteMix]
    guest.records.settings.favorites = ['window-rain', 'historical-sound']
    guest.records.settings.reminders = { ...guest.records.settings.reminders, enabled: true, lastNotifiedDate: '2026-12-09' }
    guest.records.settings.audio = {
      masterVolume: 0.42, fadeSeconds: 30,
      recentMixes: [{ tracks: favoriteMix.tracks, usedAt: seedTime, presetId: 'rainy-night' }],
    }
    guest.preferences = { language: 'ja', theme: 'system', backgroundMode: 'weather',
      city: { id: 1, name: 'Tokyo', latitude: 35.68, longitude: 139.69, timezone: 'Asia/Tokyo' } }

    const rows = seedCloudRecords(account, guest, [], seedTime)
    expect(rows.every((row) => row.owner === account.owner && row.realmId === account.realmId)).toBe(true)
    expect(rows.some((row) => row.key === 'preference:reminder.lastNotifiedDate')).toBe(false)
    expect(rows.find((row) => row.key === 'reflection:2026-12-10')?.value).toEqual(reflection(2))
    expect(rows.filter((row) => row.type === 'mix')).toHaveLength(1)
    expect(rows.find((row) => row.type === 'mix')?.value).not.toHaveProperty('favorite')
    const recovered = readCloudState(account, rows)
    expect(recovered.records.settings.favorites).toEqual(['historical-sound', 'window-rain'])
    expect(recovered).toEqual({
      ...guest, records: {
        ...guest.records, settings: {
          ...guest.records.settings,
          favorites: ['historical-sound', 'window-rain'],
          reminders: { ...DEFAULT_SETTINGS.reminders, enabled: true },
        },
      },
    })
    expect(makeCloudChanges(account, recovered, guest, editTime)).toEqual([])
  })

  it('keeps a rounded selected city private and syncs an explicit city reset', () => {
    const base = empty()
    const city = { id: 2, name: 'Sydney', latitude: -33.8688, longitude: 151.2093 }
    const picked = { ...base, preferences: { city } }
    const selected = makeCloudChanges(account, base, picked, seedTime)
    expect(selected).toEqual([expect.objectContaining({ ...account, key: 'preference:city', value: {
      ...city, latitude: -33.87, longitude: 151.21,
    } })])
    const erased = makeCloudChanges(account, picked, { ...base, preferences: { city: null } }, editTime)
    expect(readCloudState(account, [...selected, ...erased]).preferences.city).toBeNull()
    expect(readCloudState({ owner: 'other', realmId: 'other' }, selected).preferences.city).toBeUndefined()
    expect(seedCloudRecords(account, picked, [...selected, ...erased], deleteTime).some(row => row.key === 'preference:city')).toBe(false)
  })

  it('imports a guest once without overwriting account settings, same-date records or deletes', () => {
    const accountState = empty()
    accountState.records.sessions = [session(1)]
    accountState.records.reflections = [reflection(2)]
    accountState.preferences = { theme: 'light' }
    const existingRows = seedCloudRecords(account, accountState, [], seedTime)
    const afterDelete = { ...accountState, records: { ...accountState.records, sessions: [] } }
    const deletion = makeCloudChanges(account, accountState, afterDelete, deleteTime)
    const guest = empty()
    guest.records.sessions = [session(1), session(3)]
    guest.records.reflections = [{ ...reflection(4), notes: 'Other check-in on the same date' }, reflection(5, '2026-12-09')]
    guest.preferences = { theme: 'dark', language: 'fr' }

    const seeded = seedCloudRecords(account, guest, [...existingRows, ...deletion], deleteTime)
    expect(seeded.map(({ key }) => key)).toEqual([`session:${uuid(3)}`, 'reflection:2026-12-09', 'preference:language'])
    const ledger = mergeCloudRecords(account, existingRows, deletion, seeded)
    expect(seedCloudRecords(account, guest, ledger, deleteTime)).toEqual([])
    const recovered = readCloudState(account, ledger)
    expect(recovered.records.sessions.map(({ id }) => id)).toEqual([uuid(3)])
    expect(recovered.records.reflections.map(({ id }) => id)).toEqual([uuid(2), uuid(5)])
    expect(recovered.preferences).toMatchObject({ theme: 'light', language: 'fr' })
    expect(guest.records.reflections[0].notes).toBe('Other check-in on the same date')
  })

  it('merges concurrent account changes at the individual record and preference field level', () => {
    const base = empty()
    base.records.savedMixes = [mix(1)]
    const phone = empty()
    phone.records.savedMixes = [{ ...mix(1), favorite: true }]
    phone.records.reflections = [reflection(2)]
    phone.records.settings.audio.masterVolume = 0.3
    phone.records.settings.favorites = ['window-rain']
    phone.preferences.theme = 'light'
    const computer = empty()
    computer.records.savedMixes = [{ ...mix(1), name: 'Evening wind', updatedAt: editTime }]
    computer.records.sessions = [session(3)]
    computer.records.settings.audio.fadeSeconds = 60
    computer.records.settings.favorites = ['ocean-waves']
    computer.preferences.language = 'ko'

    const original = seedCloudRecords(account, base, [], seedTime)
    const left = makeCloudChanges(account, base, phone, editTime)
    const right = makeCloudChanges(account, base, computer, editTime)
    const ledger = mergeCloudRecords(account, original, left, right)
    expect(mergeCloudRecords(account, right, left, original, right)).toEqual(ledger)
    const data = readCloudState(account, ledger)
    expect(data.records.savedMixes).toMatchObject([{ name: 'Evening wind', favorite: true }])
    expect(data.records.reflections).toEqual(phone.records.reflections)
    expect(data.records.sessions).toEqual(computer.records.sessions)
    expect(data.records.settings.favorites).toEqual(['ocean-waves', 'window-rain'])
    expect(data.records.settings.audio).toMatchObject({ masterVolume: 0.3, fadeSeconds: 60 })
    expect(data.preferences).toMatchObject({ theme: 'light', language: 'ko' })
  })

  it('keeps deletes when an old offline device reconnects and resolves equal times consistently', () => {
    const before = empty()
    before.records.savedMixes = [mix(1)]
    before.records.settings.favorites = ['window-rain']
    const initial = seedCloudRecords(account, before, [], seedTime)
    const deleted = makeCloudChanges(account, before, empty(), deleteTime)
    const stale = empty()
    stale.records.savedMixes = [{ ...mix(1), name: 'Stale edit' }]
    stale.records.settings.favorites = ['window-rain']
    const previous = makeCloudChanges(account, before, stale, editTime)
    const simultaneous = makeCloudChanges(account, before, stale, '2026-12-10T14:00:00.000+01:00')
    const merged = mergeCloudRecords(account, previous, initial, simultaneous, deleted)
    expect(merged).toEqual(mergeCloudRecords(account, deleted, simultaneous, initial, previous))
    expect(merged).toEqual(expect.arrayContaining([expect.objectContaining({ key: `mix:${uuid(1)}`, deleted: true })]))
    expect(readCloudState(account, merged).records.savedMixes).toEqual([])
    expect(readCloudState(account, merged).records.settings.favorites).toEqual([])
  })

  it('ignores different account and realm data and malformed rows without hiding earlier valid content', () => {
    const state = empty()
    state.records.sessions = [session(1)]
    const [valid] = seedCloudRecords(account, state, [], seedTime)
    const forged = [
      { ...valid, ...otherAccount, updatedAt: deleteTime, deleted: true as const },
      { ...valid, realmId: 'public', updatedAt: deleteTime, deleted: true as const },
      { ...valid, key: `session:${uuid(2)}`, updatedAt: deleteTime },
      { ...valid, updatedAt: deleteTime, value: { id: uuid(1), notes: 'Malformed' } },
      { ...valid, updatedAt: deleteTime, key: 'preference:location', type: 'preference' as const, value: 'Private location' },
    ]
    const recovered = readCloudState(account, [valid, ...forged])
    expect(recovered.records.sessions).toEqual([session(1)])
    expect(recovered.preferences).not.toHaveProperty('location')
    expect(readCloudState(otherAccount, [valid]).records.sessions).toEqual([])
  })

  it('merges recent mixes by sound set and bounds the projected list without dropping cloud rows', () => {
    const a = empty()
    const b = empty()
    const sample = mix(1).tracks
    a.records.settings.audio.recentMixes = [{ tracks: sample, usedAt: seedTime }]
    b.records.settings.audio.recentMixes = [{ tracks: [...sample].reverse(), name: 'Newer playback', usedAt: editTime }]
    const left = seedCloudRecords(account, a, [], seedTime)
    const right = seedCloudRecords(account, b, [], editTime)
    const extra = empty()
    extra.records.settings.audio.recentMixes = Array.from({ length: MAX_RECENT_MIXES }, (_, index) => ({
      tracks: [{ id: `clip-${index}`, volume: 0.4, muted: false }],
      usedAt: '2026-12-10T11:00:00.000Z',
    }))
    const others = seedCloudRecords(account, extra, [], seedTime)
    const merged = mergeCloudRecords(account, left, right, others)
    expect(merged.filter(({ type }) => type === 'recent')).toHaveLength(MAX_RECENT_MIXES + 1)
    const recent = readCloudState(account, merged).records.settings.audio.recentMixes
    expect(recent).toHaveLength(MAX_RECENT_MIXES)
    expect(recent[0]).toEqual(b.records.settings.audio.recentMixes[0])
  })
})
