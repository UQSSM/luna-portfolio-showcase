import Dexie, { type Table } from 'dexie'
import { readDeletion } from './accountDeletion'
import { LunaDatabase, readRecords } from '../data/database'
import type { RecordsSnapshot } from '../data/models'
import {
  makeCloudChanges, mergeCloudRecords, readCloudState, seedCloudRecords,
  type CloudPreferences, type CloudRecord, type CloudScope, type CloudState,
} from './records'

type VaultMetadata = { id: 'account'; current: CloudPreferences; mirror: CloudState; lastSyncedAt?: string }
type StagedRecord = CloudRecord & { pending?: true }

export function partitionFor(url: string, owner: string) {
  return `${encodeURIComponent(url)}:${encodeURIComponent(owner)}`
}

export class GuestClaimDatabase extends Dexie {
  claims!: Table<{ id: 'guest'; partition: string }, 'guest'>

  constructor(name = 'luna-cloud-device') {
    super(name)
    this.version(1).stores({ claims: 'id' })
  }

  async retire(partition: string) {
    await this.transaction('rw', this.claims, async () => {
      if ((await this.claims.get('guest'))?.partition === partition) {
        await this.claims.put({ id: 'guest', partition: 'retired' })
      }
    })
  }

  reserve(partition: string): Promise<boolean> {
    return this.transaction('rw', this.claims, async () => {
      const claim = await this.claims.get('guest')
      if (claim) return claim.partition === partition
      await this.claims.add({ id: 'guest', partition })
      return true
    })
  }
}

export class AccountVault extends LunaDatabase {
  metadata!: Table<VaultMetadata, 'account'>
  cloudEvents!: Table<StagedRecord, string>

  constructor(readonly scope: CloudScope, partition: string) {
    super(`luna-account-v1:${partition}`, true)
    this.version(4).stores({ metadata: 'id', cloudEvents: 'id' })
    this.use({
      stack: 'dbcore',
      name: 'lunaAccountDeletion',
      create: core => ({
        ...core,
        table(name) {
          const table = core.table(name)
          return {
            ...table,
            mutate(request) {
              if (readDeletion(partition)) return Promise.reject(new Error('Account deletion is pending.'))
              return table.mutate(request)
            },
          }
        },
      }),
    })
  }

  override get backupTables() {
    return [...super.backupTables, this.metadata]
  }

  override async readBackupPreferences() {
    return (await this.readMetadata())?.current
  }

  override async restoreBackupPreferences(preferences: CloudPreferences) {
    const previous = await this.readMetadata()
    if (previous) await this.metadata.update('account', { current: { ...previous.current, ...preferences } })
  }

  readMetadata() { return this.metadata.get('account') }

  async hasSyncedChanges() {
    return Boolean(await this.cloudEvents.filter(row => !row.pending).first())
  }

  async setPreference<K extends keyof CloudPreferences>(key: K, value: CloudPreferences[K]) {
    await this.transaction('rw', this.metadata, async () => {
      const previous = await this.readMetadata()
      if (!previous || previous.current[key] === value) return
      await this.metadata.put({ ...previous, current: { ...previous.current, [key]: value } })
    })
  }

  async capture(remote: readonly CloudRecord[] = [], guest?: CloudState): Promise<{
    preferences: CloudPreferences
    pending: CloudRecord[]
    lastSyncedAt?: string
    imported: number
  }> {
    return this.transaction('rw', [...this.backupTables, this.cloudEvents], async () => {
      const previous = await this.readMetadata()
      const records = await readRecords(this)
      const known = await this.cloudEvents.toArray()
      const versioned = mergeCloudRecords(this.scope, known, remote)
      const latest = versioned.reduce((value, item) => Math.max(value, Date.parse(item.updatedAt)), 0)
      // Stay monotonic after learning revisions from a clock ahead of this browser.
      const updatedAt = new Date(Math.max(Date.now(), Math.min(latest + 1, 8.64e15))).toISOString()
      const changes = previous
        ? makeCloudChanges(this.scope, previous.mirror, { records, preferences: previous.current }, updatedAt, known)
        : []
      const imported = guest ? seedCloudRecords(this.scope, guest, [...versioned, ...changes], updatedAt) : []
      const local = [...changes, ...imported]

      const next = readCloudState(this.scope, mergeCloudRecords(this.scope, versioned, local))
      if (records.settings.reminders.lastNotifiedDate) {
        next.records.settings.reminders.lastNotifiedDate = records.settings.reminders.lastNotifiedDate
      }
      const existing = new Set(known.map(row => row.id))
      const validatedRemote = versioned.filter(row => !existing.has(row.id))
      if (validatedRemote.length) await this.cloudEvents.bulkAdd(validatedRemote)
      if (local.length) await this.cloudEvents.bulkAdd(local.map(row => ({ ...row, pending: true })))

      if (!sameRecords(records, next.records)) await this.writeProjection(records, next.records)
      if (!previous || local.length || !sameRecords(previous.mirror, next) || !sameRecords(previous.current, next.preferences)) {
        await this.metadata.put({ id: 'account', current: next.preferences, mirror: next, lastSyncedAt: previous?.lastSyncedAt })
      }
      const pending = [...known.filter(row => row.pending).map(({ pending: _, ...row }) => row), ...local]
      return { preferences: next.preferences, pending, lastSyncedAt: previous?.lastSyncedAt, imported: imported.length }
    })
  }

  async acknowledge(pending: readonly CloudRecord[], now = new Date().toISOString()) {
    await this.transaction('rw', this.metadata, this.cloudEvents, async () => {
      if (pending.length) await this.cloudEvents.bulkPut(pending)
      await this.metadata.update('account', { lastSyncedAt: now })
    })
    return now
  }

  private async writeProjection(previous: RecordsSnapshot, next: RecordsSnapshot) {
    await applyRows(this.sessions, previous.sessions, next.sessions)
    await applyRows(this.dailyReflections, previous.reflections, next.reflections)
    await applyRows(this.soundMixes, previous.savedMixes, next.savedMixes)
    if (!sameRecords(previous.settings, next.settings)) await this.settings.put(next.settings)
  }
}

function sameRecords(a: unknown, b: unknown) { return JSON.stringify(a) === JSON.stringify(b) }

async function applyRows<Value extends { id: string }>(table: Table<Value, string>, previous: Value[], next: Value[]) {
  const current = new Map(previous.map(row => [row.id, row]))
  const restored = new Set(next.map(row => row.id))
  const removed = previous.filter(row => !restored.has(row.id)).map(row => row.id)
  const changed = next.filter(row => !sameRecords(row, current.get(row.id)))
  if (removed.length) await table.bulkDelete(removed)
  if (changed.length) await table.bulkPut(changed)
}
