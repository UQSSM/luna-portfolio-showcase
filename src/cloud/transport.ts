import Dexie, { liveQuery, type Table } from 'dexie'
import type { DXCUserInteraction, SyncState, UserLogin } from 'dexie-cloud-addon'
import { readDeletion, requestAccountDeletion, type DeletionResult } from './accountDeletion'
import type { CloudRecord, CloudScope } from './records'

export type CloudIdentity = { id: string; email: string }
export type CloudAuthPrompt = 'otp' | 'otp-error' | undefined

export interface CloudObserver {
  identity(value: CloudIdentity | null): void
  sessionExpired?(): void
  prompt(value: CloudAuthPrompt): void
  syncState(value: SyncState): void
  error(): void
}

export interface CloudTransport {
  subscribe(observer: CloudObserver): () => void
  subscribeRecords(scope: CloudScope, receive: (records: readonly CloudRecord[]) => void, error: () => void): () => void
  logIn(email: string): Promise<void>
  submitCode(code: string): void
  cancelSignIn(): void
  signOut(): Promise<void>
  deleteOwnAccount?(scope: CloudScope): Promise<DeletionResult>
  discardDeletedSession?(scope: CloudScope): Promise<void>
  pull(scope: CloudScope): Promise<CloudRecord[]>
  publish(scope: CloudScope, records: readonly CloudRecord[]): Promise<void>
  close(): void
}

export function readCloudUrl(value: unknown = import.meta.env.VITE_DEXIE_CLOUD_DATABASE_URL): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return undefined
    return url.href.replace(/\/$/, '')
  } catch {
    return undefined
  }
}

function currentIdentity(user: UserLogin): CloudIdentity | null {
  return user.isLoggedIn && user.userId && user.email && user.userId !== 'rlm-public' && !isDemoAddress(user.email)
    && expiryOf(user) > Date.now()
    ? { id: user.userId, email: user.email }
    : null
}

function isDemoAddress(email: string) { return email.toLowerCase().endsWith('@demo.local') }

export function validatedEmail(value: string) {
  const email = value.trim()
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !isDemoAddress(email) ? email : undefined
}

function expiryOf(user: UserLogin) {
  return user.refreshTokenExpiration?.getTime() ?? Number.POSITIVE_INFINITY
}

export async function openCloudTransport(url: string): Promise<CloudTransport> {
  const { default: dexieCloud } = await import('dexie-cloud-addon')
  const cloud = new Dexie(`luna-cloud-replica:${encodeURIComponent(url)}`, { addons: [dexieCloud] }) as Dexie & {
    changes: Table<CloudRecord, string>
  }
  cloud.version(1).stores({ changes: 'id, owner' })
  cloud.cloud.configure({
    databaseUrl: url,
    requireAuth: false,
    customLoginGui: true,
    socialAuth: false,
    tryUseServiceWorker: false,
    nameSuffix: false,
  })
  try {
    await cloud.open()
    const phase = cloud.cloud.syncState.value.phase
    // The addon opens its local database even when its first server handshake fails.
    // Let guest mode stay local and reconnect with a fresh worker on the next attempt.
    if (!cloud.cloud.currentUser.value.isLoggedIn && (phase === 'offline' || phase === 'error')) {
      throw new Error('Cloud could not start the initial connection.')
    }
  } catch (error) {
    cloud.close()
    throw error
  }

  const authenticated = (scope: CloudScope) => currentIdentity(cloud.cloud.currentUser.value)?.id === scope.owner
    && scope.realmId === scope.owner
  const safeRecords = (scope: CloudScope): Promise<CloudRecord[]> => {
    if (!authenticated(scope)) return Promise.resolve([])
    return cloud.changes.where('owner').equals(scope.owner).and(row => row.realmId === scope.realmId).toArray()
  }

  function onInteraction(observer: CloudObserver, interaction: DXCUserInteraction | undefined) {
    if (interaction?.type === 'otp') {
      observer.prompt(interaction.alerts.some(alert => alert.type === 'error') ? 'otp-error' : 'otp')
    } else if (interaction?.type === 'message-alert') {
      if (interaction.alerts.some(alert => alert.type === 'error')) observer.error()
      interaction.onSubmit({})
    } else {
      observer.prompt(undefined)
      interaction?.onCancel()
    }
  }

  return {
    subscribe(observer) {
      let expiry: ReturnType<typeof setTimeout> | undefined
      const observeIdentity = () => {
        clearTimeout(expiry)
        const user = cloud.cloud.currentUser.value
        if (user.isLoading) return
        const remaining = expiryOf(user) - Date.now()
        if (user.isLoggedIn && remaining <= 0) {
          observer.identity(null)
          observer.sessionExpired?.()
          return
        }
        observer.identity(currentIdentity(user))
        if (user.isLoggedIn && Number.isFinite(remaining)) {
          expiry = setTimeout(observeIdentity, Math.min(remaining, 2_147_483_647))
        }
      }
      const identity = cloud.cloud.currentUser.subscribe(observeIdentity)
      const prompt = cloud.cloud.userInteraction.subscribe(interaction => onInteraction(observer, interaction))
      const state = cloud.cloud.syncState.subscribe(value => observer.syncState(value))
      window.addEventListener('pageshow', observeIdentity)
      return () => { clearTimeout(expiry); identity.unsubscribe(); prompt.unsubscribe(); state.unsubscribe(); window.removeEventListener('pageshow', observeIdentity) }
    },
    subscribeRecords(scope, receive, error) {
      const subscription = liveQuery(() => safeRecords(scope)).subscribe({ next: receive, error })
      return () => subscription.unsubscribe()
    },
    async logIn(email) {
      const address = validatedEmail(email)
      if (!address) throw new Error('A valid email address is required.')
      await cloud.cloud.login({ email: address, grant_type: 'otp' })
    },
    submitCode(code) {
      const interaction = cloud.cloud.userInteraction.value
      if (interaction?.type === 'otp') interaction.onSubmit({ otp: code })
    },
    cancelSignIn() { cloud.cloud.userInteraction.value?.onCancel() },
    // The independent vault preserves queued operations before this SDK replica is cleared.
    signOut() { return cloud.cloud.logout({ force: true }) },
    async deleteOwnAccount(scope) {
      const user = cloud.cloud.currentUser.value
      if (!authenticated(scope) || !user.accessToken
        || !((user.accessTokenExpiration?.getTime() ?? 0) > Date.now())) return 'expired'
      if (!navigator.onLine) return 'offline'
      return requestAccountDeletion(url, scope.owner, user.accessToken)
    },
    async discardDeletedSession(scope) {
      if (cloud.cloud.currentUser.value.userId !== scope.owner) return
      try { await cloud.cloud.logout({ force: true }) }
      catch {
        // Logout can complete the local transaction before its final network pull fails.
        if (cloud.cloud.currentUser.value.userId === scope.owner) throw new Error('Local session cleanup failed.')
      }
    },
    async pull(scope) {
      if (!authenticated(scope)) throw new Error('Cloud account changed.')
      await cloud.cloud.sync({ purpose: 'pull', wait: true })
      if (!authenticated(scope)) throw new Error('Cloud account changed.')
      return safeRecords(scope)
    },
    async publish(scope, records) {
      const canPublish = () => authenticated(scope) && !readDeletion(encodeURIComponent(url) + ':' + encodeURIComponent(scope.owner))
      if (!canPublish()) throw new Error('Cloud account is unavailable for writing.')
      if (records.length) {
        await cloud.transaction('rw', cloud.changes, async () => {
          if (!canPublish()) throw new Error('Cloud account is unavailable for writing.')
          const ids = records.map(row => row.id)
          const existing = await cloud.changes.bulkGet(ids)
          const missing = records.filter((row, index) => !existing[index] && row.owner === scope.owner && row.realmId === scope.realmId)
          if (missing.length) await cloud.changes.bulkAdd(missing)
        })
      }
      if (!canPublish()) throw new Error('Cloud account is unavailable for writing.')
      await cloud.cloud.sync({ purpose: 'push', wait: true })
      if (!authenticated(scope)) throw new Error('Cloud account changed.')
    },
    close() { cloud.close() },
  }
}
