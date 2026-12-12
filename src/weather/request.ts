export async function requestJson(url: URL, signal: AbortSignal): Promise<unknown> {
  const request = new AbortController()
  const abort = () => request.abort()
  signal.addEventListener('abort', abort, { once: true })
  if (signal.aborted) abort()
  const timeout = window.setTimeout(abort, 12_000)
  try {
    const response = await fetch(url, {
      signal: request.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    })
    if (!response.ok) throw new Error('Weather or location service is unavailable.')
    return await response.json()
  } finally {
    window.clearTimeout(timeout)
    signal.removeEventListener('abort', abort)
  }
}
