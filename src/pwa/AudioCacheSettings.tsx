import { useEffect, useState } from 'react'
import { AudioLines } from 'lucide-react'
import audioManifest from '../../audio-manifest.json'
import { useI18n } from '../i18n'
import { audioCacheMessages as m } from '../i18n/messages/audioCache'
import { useSoundLabels } from '../sounds/i18n'
import type { SoundId } from '../audio'

const soundForPath = new Map(audioManifest.recordings.flatMap(entry =>
  entry.file ? [[entry.file, entry.id as SoundId] as const] : []))
const recordingPath = /^audio\/[a-z0-9-]+[.-][a-f0-9]{12,64}\.mp3$/

async function audioCache(clear = false) {
  const scope = new URL(import.meta.env.BASE_URL, window.location.origin)
  const name = 'luna-audio:' + scope.href + ':v1'
  if (!window.caches || !(await caches.has(name))) return []
  const cache = await caches.open(name)
  const recordings = (await cache.keys()).flatMap(request => {
    const url = new URL(request.url)
    if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname) || url.search) return []
    const path = url.pathname.slice(scope.pathname.length)
    return recordingPath.test(path) ? [{ request, path }] : []
  })

  if (clear) {
    await Promise.all(recordings.map(({ request }) => cache.delete(request)))
    return []
  }
  return recordings.map(({ path }) => path)
}

export function AudioCacheSettings() {
  const { t, formatNumber } = useI18n()
  const labels = useSoundLabels()
  const [files, setFiles] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    let mounted = true
    void audioCache().then(files => { if (mounted) setFiles(files) })
      .catch(() => { if (mounted) setFailed(true) })
    return () => { mounted = false }
  }, [])

  async function clear() {
    setClearing(true)
    setFailed(false)
    try {
      setFiles(await audioCache(true))
    } catch {
      setFailed(true)
    } finally {
      setClearing(false)
    }
  }

  return (
    <section className="surface settings-card settings-side-card" aria-labelledby="audio-downloads-heading">
      <span className="settings-card-icon"><AudioLines size={19} aria-hidden="true" /></span>
      <h2 id="audio-downloads-heading">{t(m.title)}</h2>
      <p role="status">{t(m.count, { count: formatNumber(files.length) })}</p>
      {files.length > 0 && <>
        <ul className="settings-audio-downloads">
          {files.map(path => {
            const id = soundForPath.get(path)
            return <li key={path}>{id ? labels.title(id) : path.split('/').at(-1)}</li>
          })}
        </ul>
        <button className="button button--secondary" type="button" disabled={clearing} onClick={() => void clear()}>
          {t(m.clear)}
        </button>
      </>}
      {failed && <p role="alert">{t(m.error)}</p>}
    </section>
  )
}
