import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LunaDatabase, readRecords, writeMix, writeReflection, writeSettings } from '../data/database'
import { DEFAULT_SETTINGS, newId, type DailyReflection } from '../data/models'
import { CloudAccountController } from './controller'
import { seedCloudRecords, type CloudRecord, type CloudScope } from './records'
import type { CloudIdentity, CloudObserver, CloudTransport } from './transport'
import { accountDeletionKey, markDeletion, type DeletionResult } from './accountDeletion'
import { GuestClaimDatabase, partitionFor } from './vault'

const alice: CloudIdentity = { id: 'alice', email: 'alice@example.test' }
const bob: CloudIdentity = { id: 'bob', email: 'bob@example.test' }
const aliceScope: CloudScope = { owner: alice.id, realmId: alice.id }
const reflection: DailyReflection = {
  id: 'be2ed564-568b-4e25-81e3-7155f0dd5bf0',
  date: '2026-12-08',
  sleepQuality: 4,
  focus: 3,
}

class TestCloud implements CloudTransport {
  private observer?: CloudObserver
  private identity?: CloudIdentity
  private request?: { email: string; finish(): void }
  rows = new Map<string, CloudRecord>()
  published: CloudRecord[][] = []
  offline = false
  publishFails = false
  waitsForVerification = false
  pullFails = false
  loginRequests: string[] = []
  loginFailure?: Error
  deletionResult: DeletionResult = 'deleted'
  deletionCalls = 0

  async deleteOwnAccount(scope: CloudScope) {
    this.checkAccess(scope)
    this.deletionCalls++
    if (this.deletionResult === 'deleted') {
      for (const row of this.rows.values()) if (row.owner === scope.owner) this.rows.delete(row.id)
    }
    return this.deletionResult
  }

  subscribe(observer: CloudObserver) {
    this.observer = observer
    observer.identity(this.identity ?? null)
    return () => { this.observer = undefined }
  }

  subscribeRecords() { return () => {} }

  logIn(email: string) {
    this.loginRequests.push(email)
    if (this.loginFailure) return Promise.reject(this.loginFailure)
    return new Promise<void>(finish => {
      this.request = { email, finish }
      this.observer?.prompt('otp')
    })
  }

  submitCode(code: string) {
    expect(code).toBe('123456')
    if (!this.waitsForVerification) this.completeVerification()
  }

  completeVerification() {
    const request = this.request
    this.identity = request?.email === alice.email ? alice : bob
    this.observer?.identity(this.identity)
    request?.finish()
    this.request = undefined
  }

  cancelSignIn() {
    if (this.waitsForVerification) return
    this.request?.finish()
    this.request = undefined
  }

  async signOut() {
    this.identity = undefined
    this.observer?.identity(null)
  }

  expire() {
    this.identity = undefined
    this.observer?.identity(null)
    this.observer?.sessionExpired?.()
  }

  private checkAccess(scope: CloudScope) {
    expect(scope).toEqual({ owner: this.identity?.id, realmId: this.identity?.id })
    if (this.offline) throw new Error('Offline test transport.')
  }

  async pull(scope: CloudScope) {
    this.checkAccess(scope)
    if (this.pullFails) throw new Error('Test cloud handshake failed.')
    return Array.from(this.rows.values()).filter(row => row.owner === scope.owner && row.realmId === scope.realmId)
  }

  async publish(scope: CloudScope, records: readonly CloudRecord[]) {
    this.checkAccess(scope)
    this.published.push([...records])
    for (const row of records) {
      expect(row).toMatchObject(scope)
      this.rows.set(row.id, row)
    }
    // Simulate commit at the server, followed by a lost acknowledgement.
    if (this.publishFails) throw new Error('Simulated lost acknowledgement.')
  }

  close() { this.observer = undefined }
}

describe('cloud controller with isolated local databases and a simulated transport', () => {
  let url: string
  let guestDb: LunaDatabase
  let claimDb: GuestClaimDatabase
  let cloud: TestCloud
  let controller: CloudAccountController

  function start() {
    const instance = new CloudAccountController(url, {
      guestDb, claimDb, transportFactory: async () => cloud,
      guestPreferences: () => ({ language: 'fr' }), online: () => !cloud.offline,
    })
    instance.start()
    return instance
  }

  async function signIn(identity: CloudIdentity) {
    const login = controller.logIn(identity.email)
    await vi.waitFor(() => expect(controller.getSnapshot().authPrompt).toBe('otp'))
    controller.submitCode('123456')
    await login
    await vi.waitFor(() => expect(controller.getSnapshot().vault).toBeDefined())
  }

  async function expectStatus(status: string) {
    await vi.waitFor(() => expect(controller.getSnapshot().status).toBe(status))
  }

  beforeEach(() => {
    const runId = newId()
    url = `https://example.test/cloud/${runId}`
    guestDb = new LunaDatabase(`guest-${runId}`)
    claimDb = new GuestClaimDatabase(`claims-${runId}`)
    cloud = new TestCloud()
    controller = start()
  })

  afterEach(async () => {
    controller.stop()
    markDeletion(partitionFor(url, alice.id), null)
    markDeletion(partitionFor(url, bob.id), null)
    await Promise.all([
      guestDb.delete(),
      claimDb.delete(),
      ...[alice, bob].map(identity => Dexie.delete(`luna-account-v1:${partitionFor(url, identity.id)}`)),
    ])
  })

  it('erases only the verified account, preserves the guest store and starts a fresh vault on re-registration', async () => {
    await expectStatus('guest')
    await writeReflection(reflection, guestDb)
    await signIn(bob)
    await expectStatus('synced')
    const bobVault = controller.getSnapshot().vault!
    await controller.signOut()
    await expectStatus('guest')
    await signIn(alice)
    await expectStatus('synced')
    const aliceVault = controller.getSnapshot().vault!
    await writeReflection({ ...reflection, id: newId(), date: '2026-12-10' }, aliceVault)
    await controller.syncNow()
    expect(await controller.deleteAccount()).toBe('deleted')
    expect(await Dexie.exists(aliceVault.name)).toBe(false)
    expect(await Dexie.exists(bobVault.name)).toBe(true)
    expect((await readRecords(guestDb)).reflections).toEqual([expect.objectContaining(reflection)])
    expect(controller.getSnapshot()).toMatchObject({ status: 'guest', deletionComplete: true })
    await signIn(alice)
    await expectStatus('synced')
    expect((await readRecords(controller.getSnapshot().vault)).reflections).toEqual([])
  })

  it('never calls deletion offline and preserves the outbox until a pending deletion is confirmed', async () => {
    await expectStatus('guest')
    expect(await controller.deleteAccount()).toBe('failed')
    await signIn(alice)
    await expectStatus('synced')
    const vault = controller.getSnapshot().vault!
    await writeReflection(reflection, vault)
    await controller.syncNow()
    cloud.offline = true
    expect(await controller.deleteAccount()).toBe('offline')
    expect(cloud.deletionCalls).toBe(0)
    cloud.offline = false
    cloud.deletionResult = 'expired'
    expect(await controller.deleteAccount()).toBe('expired')
    expect((await readRecords(vault)).reflections).toHaveLength(1)
    cloud.deletionResult = 'unconfirmed'
    expect(await controller.deleteAccount()).toBe('unconfirmed')
    expect(controller.getSnapshot().deletionPending).toBe(true)
    await expect(writeReflection({ ...reflection, focus: 5 }, vault)).rejects.toThrow('Account deletion is pending')
    const sent = cloud.published.length
    await controller.syncNow()
    expect(cloud.published.length).toBe(sent)
    cloud.deletionResult = 'notFound'
    expect(await controller.deleteAccount()).toBe('unconfirmed')
    expect((await readRecords(vault)).reflections).toHaveLength(1)
    cloud.deletionResult = 'deleted'
    expect(await controller.deleteAccount()).toBe('deleted')
  })

  it('quarantines an old device outbox when its previously acknowledged history disappears', async () => {
    await expectStatus('guest')
    await signIn(alice)
    await expectStatus('synced')
    const vault = controller.getSnapshot().vault!
    await writeReflection(reflection, vault)
    await controller.syncNow()
    expect(cloud.rows.size).toBeGreaterThan(0)
    cloud.rows.clear()
    await controller.syncNow()
    expect(controller.getSnapshot().deletionPending).toBe(true)
    expect(cloud.rows.size).toBe(0)
    expect((await readRecords(vault)).reflections).toHaveLength(1)
  })

  it('blocks a second tab during deletion and clears its local session after acknowledgement', async () => {
    await signIn(alice)
    await expectStatus('synced')
    const vault = controller.getSnapshot().vault!
    const partition = partitionFor(url, alice.id)
    const key = accountDeletionKey(partition)
    await writeReflection(reflection, vault)
    await controller.syncNow()

    markDeletion(partition, 'pending')
    controller.observeDeletion(new StorageEvent('storage', { key, newValue: 'pending' }))
    expect(controller.getSnapshot().deletionPending).toBe(true)
    await expect(writeReflection({ ...reflection, focus: 5 }, vault)).rejects.toThrow('Account deletion is pending')

    markDeletion(partition, 'confirmed')
    controller.observeDeletion(new StorageEvent('storage', { key, oldValue: 'pending', newValue: 'confirmed' }))
    await expectStatus('guest')
    expect(controller.getSnapshot()).toMatchObject({ vault: undefined, accountEmail: undefined, deletionComplete: true })
    expect(await Dexie.exists(vault.name)).toBe(false)
    expect(cloud.deletionCalls).toBe(0)
  })

  it('merges the first guest snapshot into the verified account once and keeps another account separate', async () => {
    controller.stop()
    controller.start()
    await expectStatus('guest')
    await writeReflection(reflection, guestDb)
    await writeSettings({ favorites: ['window-rain'] }, guestDb)
    const mix = await writeMix({ name: 'Guest rain', tracks: [{ id: 'window-rain', volume: 0.5, muted: false }] }, guestDb)

    const existingReflection: DailyReflection = { ...reflection, id: newId(), date: '2026-12-09', focus: 5 }
    const existing = seedCloudRecords(aliceScope, {
      records: { sessions: [], reflections: [existingReflection], savedMixes: [], settings: DEFAULT_SETTINGS },
      preferences: { theme: 'light' },
    }, [], '2026-12-09T13:00:00.000Z')
    for (const row of existing) cloud.rows.set(row.id, row)

    await signIn(alice)
    await expectStatus('synced')
    const first = controller.getSnapshot()
    expect(await readRecords(first.vault)).toMatchObject({
      reflections: [existingReflection, reflection], savedMixes: [mix], settings: { favorites: ['window-rain'] },
    })
    expect(first.preferences).toMatchObject({ language: 'fr', theme: 'light' })
    expect(first.lastSyncedAt).toBeDefined()
    const firstPublishCount = cloud.published.length
    expect(firstPublishCount).toBeGreaterThan(0)

    await controller.signOut()
    await expectStatus('guest')
    expect(controller.getSnapshot().vault).toBeUndefined()
    expect(await readRecords(guestDb)).toMatchObject({ reflections: [reflection], savedMixes: [mix] })

    await signIn(bob)
    await expectStatus('synced')
    expect(await readRecords(controller.getSnapshot().vault)).toMatchObject({
      reflections: [], savedMixes: [], settings: { favorites: [] },
    })
    expect(controller.getSnapshot().preferences.language).toBeUndefined()
    expect(cloud.published).toHaveLength(firstPublishCount)

    const bobEntry: DailyReflection = { ...reflection, id: newId(), date: '2026-12-10' }
    const bobVault = controller.getSnapshot().vault!
    await writeReflection(bobEntry, bobVault)
    await controller.syncNow()
    await controller.signOut()
    await signIn(alice)
    await expectStatus('synced')
    expect(await readRecords(controller.getSnapshot().vault)).toMatchObject({
      reflections: [existingReflection, reflection], savedMixes: [mix],
    })
    expect(cloud.published.flat().filter(row => row.type === 'reflection')).toEqual([
      expect.objectContaining({ owner: alice.id, realmId: alice.id, value: reflection }),
      expect.objectContaining({ owner: bob.id, realmId: bob.id, value: bobEntry }),
    ])
  })

  it('keeps offline writes through logout and sends the same operations after a failed acknowledgement', async () => {
    await signIn(alice)
    await expectStatus('synced')
    cloud.offline = true
    controller.reportConnectivity()
    await expectStatus('offline')

    const vault = controller.getSnapshot().vault!
    await writeReflection(reflection, vault)
    await writeSettings({ favorites: ['window-rain'] }, vault)
    await controller.signOut()
    await expectStatus('guest')
    expect((await readRecords(guestDb)).reflections).toEqual([])

    // A fresh controller reopens the same account vault after the SDK replica logs out.
    controller.stop()
    cloud.offline = false
    cloud.publishFails = true
    controller = start()
    await signIn(alice)
    await expectStatus('error')
    expect(await readRecords(controller.getSnapshot().vault)).toMatchObject({
      reflections: [reflection], settings: { favorites: ['window-rain'] },
    })
    const failed = cloud.published.at(-1)!
    expect(failed).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'reflection', value: reflection }),
      expect.objectContaining({ type: 'trackFavorite', key: 'trackFavorite:window-rain' }),
    ]))

    cloud.offline = true
    controller.reportConnectivity()
    await expectStatus('offline')
    cloud.publishFails = false
    cloud.offline = false
    controller.reportConnectivity()
    await expectStatus('synced')
    expect(cloud.published.at(-1)).toEqual(failed)
    const successfulCount = cloud.published.length
    await controller.syncNow()
    expect(cloud.published).toHaveLength(successfulCount)
  })

  it('keeps the verified local workspace available when initial sync fails and uploads after recovery', async () => {
    cloud.pullFails = true
    await signIn(alice)
    await expectStatus('error')
    const vault = controller.getSnapshot().vault!
    await writeReflection(reflection, vault)
    expect((await readRecords(vault)).reflections).toEqual([reflection])
    expect(controller.getSnapshot().lastSyncedAt).toBeUndefined()
    cloud.pullFails = false
    await controller.syncNow()
    await expectStatus('synced')
    expect(cloud.published.flat()).toContainEqual(expect.objectContaining({ type: 'reflection', value: reflection }))
  })

  it('copies later guest additions only to the claimed owner and preserves the account version of a shared day', async () => {
    await writeReflection(reflection, guestDb)
    await signIn(alice)
    await expectStatus('synced')
    const accountEdit = { ...reflection, focus: 5 }
    await writeReflection(accountEdit, controller.getSnapshot().vault!)
    await controller.syncNow()
    await controller.signOut()

    const laterGuest = { ...reflection, id: newId(), date: '2026-12-11' }
    await writeReflection({ ...reflection, focus: 1 }, guestDb)
    await writeReflection(laterGuest, guestDb)
    await signIn(bob)
    await expectStatus('synced')
    expect((await readRecords(controller.getSnapshot().vault!)).reflections).toEqual([])
    await controller.signOut()
    await signIn(alice)
    await expectStatus('synced')
    expect((await readRecords(controller.getSnapshot().vault!)).reflections).toEqual([laterGuest, accountEdit])
    expect((await readRecords(guestDb)).reflections).toEqual([laterGuest, { ...reflection, focus: 1 }])
  })

  it('validates email and keeps the cooldown after closing an OTP prompt', async () => {
    await expectStatus('guest')
    await controller.logIn('invalid-address')
    expect(controller.getSnapshot().authFailure).toBe('email')
    expect(cloud.loginRequests).toEqual([])
    const login = controller.logIn(alice.email)
    await vi.waitFor(() => expect(controller.getSnapshot().authPrompt).toBe('otp'))
    controller.cancelSignIn()
    await login
    await controller.logIn(alice.email)
    expect(cloud.loginRequests).toEqual([alice.email])
    expect(controller.getSnapshot().resendAt).toBeGreaterThan(Date.now())
  })

  it('honors a server rate-limit response and leaves the guest scope usable', async () => {
    cloud.loginFailure = Object.assign(new Error('Private provider details'), { httpStatus: 429 })
    await controller.logIn(alice.email)
    expect(controller.getSnapshot()).toMatchObject({ authFailure: 'rate', isBusy: false, error: true, status: 'guest' })
    expect(controller.getSnapshot().resendAt).toBeGreaterThan(Date.now())
    await controller.logIn(alice.email)
    expect(cloud.loginRequests).toEqual([alice.email])
    expect(controller.getSnapshot().vault).toBeUndefined()
  })

  it('restores a session supplied by the SDK when the application restarts', async () => {
    await signIn(alice)
    await expectStatus('synced')
    const vault = controller.getSnapshot().vault!
    await writeReflection(reflection, vault)
    await controller.syncNow()
    controller.stop()
    controller = start()
    await expectStatus('synced')
    expect(controller.getSnapshot().accountEmail).toBe(alice.email)
    expect((await readRecords(controller.getSnapshot().vault!)).reflections).toEqual([reflection])
    expect(cloud.loginRequests).toEqual([alice.email])
  })

  it('closes the visible account when the SDK session expires and restores its vault after reauthentication', async () => {
    await signIn(alice)
    await expectStatus('synced')
    const vault = controller.getSnapshot().vault!
    await writeReflection(reflection, vault)
    cloud.expire()
    expect(controller.getSnapshot()).toMatchObject({ status: 'guest', sessionExpired: true })
    expect(controller.getSnapshot().vault).toBeUndefined()
    expect((await readRecords(guestDb)).reflections).toEqual([])
    await signIn(alice)
    await expectStatus('synced')
    expect(controller.getSnapshot().sessionExpired).toBe(false)
    expect((await readRecords(controller.getSnapshot().vault!)).reflections).toEqual([reflection])
  })

  it('keeps the guest scope when late OTP verification follows cancellation', async () => {
    await expectStatus('guest')
    cloud.waitsForVerification = true
    const login = controller.logIn(alice.email)
    await vi.waitFor(() => expect(controller.getSnapshot().authPrompt).toBe('otp'))
    controller.submitCode('123456')
    controller.cancelSignIn()
    expect(controller.getSnapshot().authPrompt).toBeUndefined()
    expect(controller.getSnapshot().status).toBe('guest')

    cloud.completeVerification()
    expect(controller.getSnapshot().accountEmail).toBeUndefined()
    await login
    expect(controller.getSnapshot()).toMatchObject({ status: 'guest', isBusy: false })
    expect(controller.getSnapshot().vault).toBeUndefined()
    expect(await claimDb.claims.count()).toBe(0)
    expect(cloud.published).toEqual([])
  })
})
