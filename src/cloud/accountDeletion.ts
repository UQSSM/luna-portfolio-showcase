export type DeletionResult = 'deleted' | 'offline' | 'expired' | 'forbidden' | 'notFound' | 'rate' | 'failed' | 'unconfirmed'
type DeletionMarker = 'pending' | 'confirmed'

export function accountDeletionKey(partition: string) {
  return 'luna.account-deletion:' + partition
}

export function readDeletion(partition: string): DeletionMarker | null {
  try {
    const value = localStorage.getItem(accountDeletionKey(partition))
    return value === 'pending' || value === 'confirmed' ? value : null
  } catch {
    return null
  }
}

export function markDeletion(partition: string, value: DeletionMarker | null) {
  const key = accountDeletionKey(partition)
  if (value) localStorage.setItem(key, value)
  else localStorage.removeItem(key)
}

export function confirmedDeletions(url: string) {
  const prefix = accountDeletionKey(encodeURIComponent(url) + ':')
  try {
    return Object.keys(localStorage).flatMap(key => {
      if (!key.startsWith(prefix) || localStorage.getItem(key) !== 'confirmed') return []
      const owner = decodeURIComponent(key.slice(prefix.length))
      return owner ? [{ owner, partition: encodeURIComponent(url) + ':' + encodeURIComponent(owner) }] : []
    })
  } catch {
    return []
  }
}

export async function requestAccountDeletion(url: string, userId: string, accessToken: string): Promise<DeletionResult> {
  try {
    const response = await fetch(url + '/users/' + encodeURIComponent(userId), {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + accessToken },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15_000),
    })
    if (response.status === 200 || response.status === 204) return 'deleted'
    switch (response.status) {
      case 401: return 'expired'
      case 403: return 'forbidden'
      case 404: return 'notFound'
      case 429: return 'rate'
      default: return response.status >= 500 || response.status === 202 ? 'unconfirmed' : 'failed'
    }
  } catch {
    return 'unconfirmed'
  }
}
