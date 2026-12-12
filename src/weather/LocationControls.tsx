import { Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { weatherMessages as messages } from '../i18n/messages/weather'
import { cityDescription, type City } from './model'
import { searchCities } from './openMeteo'
import { useWeather } from './WeatherProvider'

type SearchStatus = 'idle' | 'loading' | 'results' | 'error'

const locationErrors = {
  denied: messages.geoDenied,
  unavailable: messages.geoUnavailable,
  unsupported: messages.geoUnsupported,
  insecure: messages.insecure,
} as const

export function CitySearch({ onSelect }: { onSelect: (city: City) => void }) {
  const { language, t } = useI18n()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<City[]>([])
  const [status, setStatus] = useState<SearchStatus>('idle')
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  function clearSearch() {
    request.current?.abort()
    request.current = null
    setStatus('idle')
    setResults([])
  }

  async function search(event: FormEvent) {
    event.preventDefault()
    if (query.trim().length < 2) return
    request.current?.abort()
    const active = new AbortController()
    request.current = active
    setStatus('loading')
    setResults([])
    try {
      const cities = await searchCities(query, language, active.signal)
      if (active.signal.aborted) return
      setResults(cities)
      setStatus('results')
    } catch {
      if (!active.signal.aborted) setStatus('error')
    }
  }

  return (
    <div className="weather-city">
      <form className="weather-city__form" onSubmit={(event) => void search(event)}>
        <label className="field">
          <span>{t(messages.city)}</span>
          <input
            type="search"
            maxLength={100}
            value={query}
            placeholder={t(messages.cityPlaceholder)}
            onChange={(event) => {
              setQuery(event.currentTarget.value)
              clearSearch()
            }}
          />
        </label>
        <button className="button button--secondary" type="submit" disabled={query.trim().length < 2 || status === 'loading'}>
          <Search size={17} aria-hidden="true" />
          {t(status === 'loading' ? messages.searching : messages.search)}
        </button>
      </form>
      {status === 'error' && <p className="weather-settings__notice" role="status">{t(messages.searchError)}</p>}
      {status === 'results' && (results.length ? (
        <ul className="weather-city__results" aria-label={t(messages.searchResults)}>
          {results.map((city) => {
            const description = cityDescription(city, language)
            return (
              <li key={city.id}>
                <button className="button button--secondary" type="button"
                  aria-label={t(messages.useCity, { city: description })}
                  onClick={() => {
                    clearSearch()
                    setQuery('')
                    onSelect(city)
                  }}>
                  {description}
                </button>
              </li>
            )
          })}
        </ul>
      ) : <p className="weather-settings__notice" role="status">{t(messages.searchEmpty)}</p>)}
    </div>
  )
}

export function LocationNotices() {
  const { t } = useI18n()
  const { locationStatus, placeStatus } = useWeather()
  const failure = locationStatus !== 'idle' && locationStatus !== 'locating' ? locationErrors[locationStatus] : null
  return (
    <>
      {failure && <p className="weather-settings__notice" role="status">{t(failure)}</p>}
      {locationStatus === 'denied' && <p className="weather-settings__notice muted">{t(messages.permissionHelp)}</p>}
      {placeStatus === 'resolving' && <p className="weather-settings__notice muted" role="status">{t(messages.resolvingCity)}</p>}
      {placeStatus === 'unavailable' && <p className="weather-settings__notice muted" role="status">{t(messages.cityUnavailable)}</p>}
    </>
  )
}

export function WeatherCredits() {
  const { t } = useI18n()
  const { preferences } = useWeather()
  return (
    <p className="weather-settings__credits">
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">{t(messages.attribution)}</a>
      <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">{t(messages.geocodingAttribution)}</a>
      {preferences.location?.type === 'device' && (
        <a href="https://www.bigdatacloud.com/privacy-and-cookie-policy" target="_blank" rel="noreferrer">
          {t(messages.reverseAttribution)}
        </a>
      )}
    </p>
  )
}
