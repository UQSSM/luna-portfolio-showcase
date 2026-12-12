import { afterEach, expect, it, vi } from 'vitest'
import { requestAccountDeletion } from './accountDeletion'

afterEach(() => vi.unstubAllGlobals())

it.each([
  [200, 'deleted'], [204, 'deleted'], [202, 'unconfirmed'], [401, 'expired'],
  [403, 'forbidden'], [404, 'notFound'], [429, 'rate'], [500, 'unconfirmed'],
] as const)('handles deletion HTTP %s without sharing cookies or following redirects', async (status, outcome) => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status }))
  vi.stubGlobal('fetch', fetch)
  expect(await requestAccountDeletion('https://cloud.example', 'alice+test@example.test', 'test-token')).toBe(outcome)
  expect(fetch).toHaveBeenCalledWith('https://cloud.example/users/alice%2Btest%40example.test',
    expect.objectContaining({ method: 'DELETE', credentials: 'omit', redirect: 'error', headers: { Authorization: 'Bearer test-token' } }))
})

it('leaves a lost or timed-out response unconfirmed', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('request interrupted', 'TimeoutError')))
  expect(await requestAccountDeletion('https://cloud.example', 'alice', 'test-token')).toBe('unconfirmed')
})
