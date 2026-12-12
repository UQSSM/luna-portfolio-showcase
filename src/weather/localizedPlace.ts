import { useEffect, useState } from 'react'
import type { Language } from '../i18n'
import { resolveCity, searchCities } from './openMeteo'
import type { City, WeatherLocation } from './model'

type PlaceNames = Pick<City, 'name' | 'admin1' | 'country' | 'countryCode'>
const cacheKey = 'luna.place-names.v1'

export function placeId(location: WeatherLocation) {
  const id = location.type === 'city' ? location.id : location.geonameId
  return id ? 'geonames:' + id : 'place:' + (location.countryCode ?? '') + ':' + (location.name ?? '') + ':' + (location.admin1 ?? '')
}

function readNames(): Record<string, PlaceNames> {
  try { return JSON.parse(localStorage.getItem(cacheKey) ?? '{}') ?? {} }
  catch { return {} }
}

function remember(key: string, names: PlaceNames) {
  try {
    const entries = Object.entries(readNames()).filter(([id]) => id !== key).slice(-95)
    localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries([...entries, [key, names]])))
  } catch { /* Available in memory for this view. */ }
}

export async function localizedNames(location: WeatherLocation, language: Language, signal: AbortSignal) {
  const id = location.type === 'city' ? location.id : location.geonameId
  const place = id ? await resolveCity(id, language, signal) : location.name && await searchCities(location.name, language, signal)
    .then(cities => cities.find(city => city.countryCode === location.countryCode
      && Math.hypot(city.latitude - location.latitude, city.longitude - location.longitude) < .2))
  if (!place || (location.countryCode && place.countryCode !== location.countryCode)) return
  return { name: place.name, admin1: place.admin1, country: place.country, countryCode: place.countryCode }
}

export function useLocalizedPlace(location: WeatherLocation | null, language: Language, enabled = true) {
  const key = location && placeId(location) + ':' + language
  const [resolved, setResolved] = useState<{ key: string; names: PlaceNames }>()
  const cached = key ? readNames()[key] : undefined

  useEffect(() => {
    if (!enabled || !key || !location?.name || cached?.name || location.nameLanguage === language) return
    const request = new AbortController()
    function load() {
      if (!navigator.onLine) return
      void localizedNames(location!, language, request.signal).then(names => {
        if (!names || request.signal.aborted) return
        remember(key!, names)
        setResolved({ key: key!, names })
      }).catch(() => {})
    }
    load()
    window.addEventListener('online', load, { signal: request.signal })
    return () => request.abort()
  }, [enabled, key, language, location, cached?.name])

  const names = resolved && resolved.key === key ? resolved.names : cached
  return location && names ? { ...location, ...names } : location
}
