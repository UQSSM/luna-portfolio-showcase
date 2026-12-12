import type { Settings } from '../data'

export function latestMixes(mixes: readonly Settings['audio']['recentMixes'][number][]) {
  const tracksSeen = new Set<string>()
  return [...mixes].sort((first, second) => Date.parse(second.usedAt) - Date.parse(first.usedAt))
    .filter(({ tracks }) => {
      const key = JSON.stringify(tracks.map(track => track.id).sort())
      if (tracksSeen.has(key)) return false
      tracksSeen.add(key)
      return true
    }).slice(0, 3)
}
