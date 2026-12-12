import { liveQuery } from 'dexie'
import { database, readRecords, type LunaDatabase } from '../data/database'
import { accountDeletionKey, confirmedDeletions, markDeletion, readDeletion, type DeletionResult } from './accountDeletion'
import { AccountVault, GuestClaimDatabase, partitionFor } from './vault'
import { openCloudTransport, validatedEmail, type CloudAuthPrompt, type CloudIdentity, type CloudTransport } from './transport'
import { SLEEP_TIMER_STORAGE_KEY } from '../data'
import type { CloudPreferences, CloudRecord } from './records'

export type CloudStatus = 'disabled' | 'guest' | 'connecting' | 'syncing' | 'synced' | 'offline' | 'error' | 'waiting'

export type CloudAccountSnapshot = {
  configured: boolean
  accountEmail?: string
  status: CloudStatus
  syncing: boolean
  lastSyncedAt?: string
  guestMerged?: boolean
  authPrompt: CloudAuthPrompt
  authEmail?: string
  resendAt?: number
  authFailure?: 'email' | 'rate'
  sessionExpired?: boolean
  isBusy: boolean
  error: boolean
  deletionPending?: boolean
  deletionComplete?: boolean
  vault?: AccountVault
  preferences: CloudPreferences
}

type AccountRun = {
  identity: CloudIdentity
  vault: AccountVault
  partition: string
  rows: readonly CloudRecord[]
  unsubscribe(): void
  pull: boolean
  queued: boolean
  paused: boolean
  job?: Promise<void>
  retry?: ReturnType<typeof setTimeout>
  includesGuest?: boolean
  guestChecked?: boolean
}

export function cloudDefaults(configured: boolean): CloudAccountSnapshot {
  return {
    configured, status: configured ? 'connecting' : 'disabled', syncing: false, isBusy: false,
    authPrompt: undefined, error: false, preferences: {},
  }
}

type ControllerOptions = {
  transportFactory?: (url: string) => Promise<CloudTransport>
  guestDb?: LunaDatabase
  claimDb?: GuestClaimDatabase
  guestPreferences?: () => CloudPreferences
  online?: () => boolean
}

const SYNC_LIMIT_MS = 15_000
const RETRY_MS = 20_000

function withDeadline<T>(request: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('The sync request timed out.')), SYNC_LIMIT_MS)
  })
  return Promise.race([request, deadline]).finally(() => clearTimeout(timer))
}

export class CloudAccountController {
  private state: CloudAccountSnapshot
  private readonly listeners = new Set<() => void>()
  private readonly claims: GuestClaimDatabase
  private readonly isOnline: () => boolean
  private transport?: CloudTransport
  private connection?: Promise<void>
  private unsubscribe?: () => void
  private account?: AccountRun
  private generation = 0
  private loginAttempt = 0
  private signingIn = false
  private cancelledSignIn = false
  private deleting = false

  constructor(private readonly url?: string, private readonly options: ControllerOptions = {}) {
    this.state = cloudDefaults(Boolean(url))
    this.claims = options.claimDb ?? new GuestClaimDatabase()
    this.isOnline = options.online ?? (() => navigator.onLine)
  }

  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }

  private patch(values: Partial<CloudAccountSnapshot>) {
    this.state = { ...this.state, ...values }
    for (const listener of this.listeners) listener()
  }

  start = () => {
    if (!this.url || this.connection || this.transport) return
    const generation = ++this.generation
    this.patch({ status: 'connecting', error: false })
    const factory = this.options.transportFactory ?? openCloudTransport
    this.connection = factory(this.url).then(async transport => {
      if (generation !== this.generation) { transport.close(); return }
      this.transport = transport
      if (this.url) {
        for (const { owner, partition } of confirmedDeletions(this.url)) {
          const vault = new AccountVault({ owner, realmId: owner }, partition)
          await this.purgeDeletedAccount(vault, partition, transport)
        }
      }
      if (generation !== this.generation) return
      this.unsubscribe = transport.subscribe({
        identity: user => {
          if (this.deleting) return
          if (!user || !this.cancelledSignIn) this.selectIdentity(user)
        },
        sessionExpired: () => this.patch({ sessionExpired: true }),
        prompt: prompt => {
          if (prompt && (!this.signingIn || this.cancelledSignIn)) transport.cancelSignIn()
          else this.patch({ authPrompt: prompt, error: prompt === 'otp-error',
            ...(prompt && !this.state.authPrompt && { resendAt: Date.now() + 30_000 }) })
        },
        syncState: state => {
          if (!this.account || this.account.paused) return
          if (state.phase === 'error') this.syncFailed(this.account)
          else if (state.phase === 'offline') this.patch({ status: 'offline', syncing: false })
        },
        error: () => this.patch({ error: true }),
      })
    }).catch(() => {
      if (generation === this.generation) this.patch({ status: this.isOnline() ? 'error' : 'offline', error: true })
    }).finally(() => {
      if (generation === this.generation) this.connection = undefined
    })
  }

  stop = () => {
    ++this.generation
    ++this.loginAttempt
    this.signingIn = false
    this.cancelledSignIn = false
    this.unsubscribe?.()
    this.unsubscribe = undefined
    this.leaveVault()
    this.transport?.cancelSignIn()
    this.transport?.close()
    this.transport = undefined
    this.connection = undefined
    this.claims.close({ disableAutoOpen: false })
  }

  private leaveVault() {
    const current = this.account
    this.account = undefined
    if (!current) return
    clearTimeout(current.retry)
    current.unsubscribe()
    current.vault.close({ disableAutoOpen: false })
  }

  private selectIdentity(identity: CloudIdentity | null) {
    if (identity && this.account?.identity.id === identity.id) return
    this.leaveVault()
    this.patch({ vault: undefined, preferences: {}, lastSyncedAt: undefined, guestMerged: undefined, accountEmail: identity?.email,
      ...(identity && { sessionExpired: false, authFailure: undefined, authEmail: undefined, resendAt: undefined }),
      status: identity ? 'connecting' : 'guest', syncing: false, error: false })
    if (!identity || !this.transport || !this.url) return

    const scope = { owner: identity.id, realmId: identity.id }
    const partition = partitionFor(this.url, identity.id)
    const vault = new AccountVault(scope, partition)
    const deletion = readDeletion(partition)
    const account: AccountRun = { identity, vault, partition, rows: [], queued: false, pull: false,
      paused: deletion !== null, unsubscribe() {} }
    this.account = account
    if (deletion === 'confirmed') {
      void this.completeDeletion(account, this.transport)
      return
    }
    if (deletion === 'pending') this.patch({ vault, deletionPending: true, status: 'waiting' })
    else this.patch({ deletionPending: false, deletionComplete: false })
    const remote = this.transport.subscribeRecords(scope, rows => {
      if (this.account !== account) return
      account.rows = rows
      void this.schedule(account)
    }, () => this.syncFailed(account))
    const local = liveQuery(async () => [await readRecords(vault), await vault.readMetadata()]).subscribe({
      next: () => { void this.schedule(account) }, error: () => this.syncFailed(account),
    })
    account.unsubscribe = () => { remote(); local.unsubscribe() }
    void this.schedule(account, this.isOnline())
  }

  private schedule(account: AccountRun, pull = false): Promise<void> {
    if (this.account !== account || account.paused || readDeletion(account.partition)) return Promise.resolve()
    account.queued = true
    account.pull ||= pull
    if (!account.job) {
      account.job = Promise.resolve().then(async () => {
        while (account.queued && this.account === account && !account.paused) {
          const refresh = account.pull
          account.queued = account.pull = false
          try {
            await this.reconcile(account, refresh)
          } catch {
            this.syncFailed(account)
            break
          }
        }
      }).finally(() => { account.job = undefined })
    }
    return account.job
  }

  private async reconcile(account: AccountRun, refresh: boolean) {
    const transport = this.transport
    const { vault } = account
    if (!transport || this.account !== account || account.paused) return
    const metadata = await vault.readMetadata()
    if (this.account !== account || account.paused) return
    if (this.state.vault !== vault) {
      const preferences = metadata?.current ?? (await vault.capture()).preferences
      if (this.account !== account || account.paused) return
      this.patch({ vault, preferences, lastSyncedAt: metadata?.lastSyncedAt })
    }

    let serverReached = false
    if (this.isOnline() && (refresh || !metadata)) {
      this.patch({ status: 'syncing', syncing: true, error: false })
      account.rows = await withDeadline(transport.pull(vault.scope))
      if (this.account !== account || account.paused) return
      const lostHistory = metadata?.lastSyncedAt && account.rows.length === 0 && await vault.hasSyncedChanges()
      if (this.account !== account || account.paused) return
      if (lostHistory) {
        // This store is append-only. Loss of all confirmed history may mean the remote account was erased.
        // Preserve local data and freeze the outbox until there is an explicit server confirmation.
        account.paused = true
        try { markDeletion(account.partition, 'pending') } catch { /* The in-memory vault remains paused. */ }
        this.patch({ deletionPending: true, status: 'waiting', syncing: false })
        return
      }
      serverReached = true
    }
    let guest
    if (serverReached && !account.guestChecked && await this.claims.reserve(account.partition)) {
      if (this.account !== account || account.paused) return
      guest = { records: await readRecords(this.options.guestDb ?? database), preferences: this.options.guestPreferences?.() ?? {} }
    }
    if (this.account !== account || account.paused) return
    const captured = await vault.capture(account.rows, guest)
    if (serverReached) account.guestChecked = true
    if (captured.imported) account.includesGuest = true
    if (this.account !== account || account.paused) return
    this.patch({ vault, preferences: captured.preferences, lastSyncedAt: captured.lastSyncedAt })
    if (!this.isOnline()) {
      this.patch({ status: 'offline', syncing: false })
      return
    }

    if (readDeletion(account.partition)) return
    if (captured.pending.length) {
      this.patch({ status: 'syncing', syncing: true, error: false })
      await withDeadline(transport.publish(vault.scope, captured.pending))
      if (this.account !== account || account.paused) return
      serverReached = true
    }
    const lastSyncedAt = serverReached ? await vault.acknowledge(captured.pending) : captured.lastSyncedAt
    if (this.account !== account || account.paused) return
    if (serverReached) {
      clearTimeout(account.retry)
      account.retry = undefined
    }
    if (!serverReached && this.state.error) return
    this.patch({ lastSyncedAt, status: lastSyncedAt ? 'synced' : 'waiting', syncing: false, error: false,
      ...(serverReached && account.includesGuest && { guestMerged: true }) })
  }

  private syncFailed(account: AccountRun) {
    if (this.account !== account || account.paused) return
    const online = this.isOnline()
    this.patch({ status: online ? 'error' : 'offline', syncing: false, error: online })
    if (online && !account.retry) {
      account.retry = setTimeout(() => {
        account.retry = undefined
        void this.schedule(account, true)
      }, RETRY_MS)
    }
  }

  reportConnectivity = () => {
    if (this.account) {
      const online = this.isOnline()
      if (!online) this.syncFailed(this.account)
      void this.schedule(this.account, online)
    }
    else if (!this.transport && this.isOnline()) this.start()
    else if (this.transport) this.patch({ status: this.isOnline() ? 'guest' : 'offline' })
  }

  logIn = async (email: string) => {
    if (!this.url || this.account || this.state.isBusy || (this.state.resendAt ?? 0) > Date.now()) return
    const address = validatedEmail(email)
    if (!address) { this.patch({ authFailure: 'email', error: true }); return }
    const attempt = ++this.loginAttempt
    this.signingIn = true
    this.cancelledSignIn = false
    this.patch({ isBusy: true, error: false, authFailure: undefined, authEmail: address })
    try {
      if (!this.transport) {
        this.start()
        if (this.connection) await withDeadline(this.connection)
      }
      if (attempt !== this.loginAttempt || this.cancelledSignIn || this.account) return
      const transport = this.transport
      if (!transport) throw new Error('Cloud is unavailable.')
      await transport.logIn(address)
      // Verification may finish after the user closes the OTP form.
      if (attempt === this.loginAttempt && this.cancelledSignIn) await withDeadline(transport.signOut())
    } catch (failure) {
      const rateLimited = typeof failure === 'object' && failure !== null && 'httpStatus' in failure && failure.httpStatus === 429
      if (attempt === this.loginAttempt && !this.cancelledSignIn) this.patch({ error: true,
        ...(rateLimited && { authFailure: 'rate', resendAt: Date.now() + 30_000 }) })
    } finally {
      if (attempt === this.loginAttempt) {
        this.signingIn = false
        this.cancelledSignIn = false
        this.patch({ isBusy: false, authPrompt: undefined })
      }
    }
  }

  submitCode = (code: string) => {
    if (!this.signingIn || this.cancelledSignIn || !this.state.authPrompt || !code.trim()) return
    this.transport?.submitCode(code.trim())
  }

  cancelSignIn = () => {
    if (!this.signingIn || this.account) return
    this.cancelledSignIn = true
    this.transport?.cancelSignIn()
    this.patch({ authPrompt: undefined, error: false })
  }

  syncNow = () => this.account ? this.schedule(this.account, true) : Promise.resolve()

  setPreference = <K extends keyof CloudPreferences>(key: K, value: CloudPreferences[K]) => {
    const account = this.account
    if (!account || this.state.vault !== account.vault) return false
    if (readDeletion(account.partition)) return true
    void account.vault.setPreference(key, value).catch(() => this.syncFailed(account))
    return true
  }

  observeDeletion = (event: StorageEvent) => {
    const account = this.account
    const transport = this.transport
    if (!account || !transport || event.key !== accountDeletionKey(account.partition) || this.deleting) return
    if (event.newValue === 'confirmed') {
      void this.completeDeletion(account, transport)
    } else {
      account.paused = event.newValue === 'pending'
      this.patch({ deletionPending: account.paused, syncing: false })
      if (!account.paused) void this.schedule(account, true)
    }
  }

  private async purgeDeletedAccount(vault: AccountVault, partition: string, transport: CloudTransport) {
    const results = await Promise.allSettled([
      withDeadline(vault.delete()),
      withDeadline(this.claims.retire(partition)),
      withDeadline(transport.discardDeletedSession?.(vault.scope) ?? transport.signOut()),
    ])
    try {
      localStorage.removeItem(SLEEP_TIMER_STORAGE_KEY + ':' + vault.name)
      if (results.every(result => result.status === 'fulfilled')) markDeletion(partition, null)
    } catch { /* Keep the confirmed marker until all cleanup succeeds. */ }
  }

  private async completeDeletion(account: AccountRun, transport: CloudTransport) {
    this.deleting = true
    this.patch({ vault: undefined, isBusy: true, syncing: false })
    this.leaveVault()
    await this.purgeDeletedAccount(account.vault, account.partition, transport)
    this.deleting = false
    this.patch({ ...cloudDefaults(Boolean(this.url)), status: 'guest', accountEmail: undefined,
      vault: undefined, lastSyncedAt: undefined, guestMerged: undefined, deletionPending: false, deletionComplete: true })
  }

  deleteAccount = async (): Promise<DeletionResult> => {
    const account = this.account
    const transport = this.transport
    const request = transport?.deleteOwnAccount
    if (!account || !transport || !request || this.deleting || this.state.isBusy) return 'failed'
    if (!this.isOnline()) return 'offline'

    const erase = async (): Promise<DeletionResult> => {
      if (this.account !== account || this.deleting) return 'failed'
      const previous = readDeletion(account.partition)
      if (previous === 'confirmed') return 'failed'
      try { markDeletion(account.partition, 'pending') } catch { return 'failed' }
      this.deleting = account.paused = true
      clearTimeout(account.retry)
      account.retry = undefined
      this.patch({ isBusy: true, deletionPending: true, syncing: false })
      let result: DeletionResult
      try {
        await account.job
        result = await request.call(transport, account.vault.scope)
      } catch { result = 'unconfirmed' }
      if (result === 'deleted') {
        try { markDeletion(account.partition, 'confirmed') } catch { /* Continue local cleanup. */ }
        await this.completeDeletion(account, transport)
        return result
      }
      let pending = result === 'unconfirmed' || previous === 'pending'
      if (!pending) {
        try { markDeletion(account.partition, null) } catch { pending = true }
      }
      this.deleting = false
      account.paused = pending
      this.patch({ isBusy: false, deletionPending: pending })
      if (!pending) void this.schedule(account, this.isOnline())
      return pending ? 'unconfirmed' : result
    }

    if (!navigator.locks) return erase()
    return navigator.locks.request(accountDeletionKey(account.partition), { ifAvailable: true },
      lock => lock ? erase() : 'unconfirmed')
  }

  signOut = async () => {
    const account = this.account
    const transport = this.transport
    if (!account || !transport || account.paused || readDeletion(account.partition)) return
    account.paused = true
    clearTimeout(account.retry)
    account.retry = undefined
    this.patch({ isBusy: true, error: false })
    try {
      if (await account.vault.readMetadata()) {
        // A durable, separate account copy and its outbox survive a replica logout.
        const snapshot = await account.vault.capture(account.rows)
        if (this.isOnline() && snapshot.pending.length) {
          try {
            await withDeadline(transport.publish(account.vault.scope, snapshot.pending))
            await account.vault.acknowledge(snapshot.pending)
          } catch {
            // The outbox in this account's vault retries on the next login.
          }
        }
      }
      await withDeadline(transport.signOut())
    } catch {
      // SDK logout clears its auth before its final network pull. A pull failure
      // must not restore an account that has already left on this device.
      if (this.account === account) {
        account.paused = false
        this.syncFailed(account)
      }
    } finally {
      this.patch({ isBusy: false })
    }
  }
}
