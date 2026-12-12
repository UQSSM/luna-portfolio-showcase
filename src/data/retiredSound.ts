import type { RecentMix, SavedMix, Session, Settings } from './models'

const retired = 'whistling-gusts'

export function cleanSoundSession(session: Session): Session {
  if (session.soundId !== retired && !session.soundIds?.includes(retired)) return session
  const soundIds = session.soundIds?.filter(id => id !== retired)
  return { ...session, soundId: session.soundId === retired ? soundIds?.[0] : session.soundId,
    soundIds: soundIds?.length ? soundIds : undefined }
}

export function cleanSoundMix<T extends SavedMix | RecentMix>(mix: T): T | undefined {
  if (!mix.tracks.some(({ id }) => id === retired)) return mix
  const tracks = mix.tracks.filter(({ id }) => id !== retired)
  return tracks.length ? { ...mix, tracks } : undefined
}

export function recentSignature(tracks: RecentMix['tracks']) {
  return JSON.stringify(tracks.map(({ id }) => id).sort())
}

export function cleanRecentMixes(history: RecentMix[]) {
  const seen = new Set<string>()
  return history.flatMap(mix => cleanSoundMix(mix) ?? [])
    .sort((a, b) => Date.parse(b.usedAt) - Date.parse(a.usedAt))
    .filter(mix => {
      const key = recentSignature(mix.tracks)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

export function cleanSoundSettings(settings: Settings): Settings {
  const { favorites, audio } = settings
  if (!favorites.includes(retired) && !audio.recentMixes.some(mix => mix.tracks.some(({ id }) => id === retired))) return settings
  return { ...settings, favorites: favorites.filter(id => id !== retired), audio: { ...audio, recentMixes: cleanRecentMixes(audio.recentMixes) } }
}
