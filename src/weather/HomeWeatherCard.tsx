import { ChevronDown, Cloud, CloudFog, CloudRain, CloudSnow, CloudSun, LocateFixed, Moon, RefreshCw, Sun } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { weatherConditions, weatherMessages as messages, weatherSources } from '../i18n/messages/weather'
import { CitySearch, LocationNotices, WeatherCredits } from './LocationControls'
import type { CityPhoto } from './cityPhoto'
import { useLocalizedPlace } from './localizedPlace'
import { cityDescription, weatherCondition } from './model'
import { useWeather } from './WeatherProvider'
import './weather.css'

const weatherStatus = {
  loading: messages.loading,
  offline: messages.offline,
  error: messages.unavailable,
} as const

const weatherIcons = { 'partly-cloudy': CloudSun, overcast: Cloud, rain: CloudRain, snow: CloudSnow, fog: CloudFog } as const

export function HomeWeatherCard({ photo }: { photo?: CityPhoto }) {
  const { language, t, formatTime, formatNumber } = useI18n()
  const weather = useWeather()
  const [open, setOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const cityButton = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const cityId = useId()

  const closePanel = useCallback(() => {
    setOpen(false)
    setCityOpen(false)
  }, [])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) closePanel()
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [closePanel, open])

  const place = useLocalizedPlace(weather.preferences.location, language, weather.locationStatus !== 'denied')

  if (!weather.available) return null

  const { background, locationStatus, preferences, snapshot, status } = weather
  const location = preferences.location
  const locationName = place && (cityDescription(place, language) || t(messages.deviceLocation))
  const compactLocation = place && (cityDescription(place, language, false) || t(messages.deviceLocation))
  const condition = snapshot && weatherCondition(snapshot.weatherCode)
  const temperature = snapshot?.temperatureC != null
    ? formatNumber(snapshot.temperatureC, { style: 'unit', unit: 'celsius', unitDisplay: 'short', maximumFractionDigits: 0 })
    : null
  const conditions = [condition && t(weatherConditions[condition]), temperature].filter(Boolean).join(' · ')
  const statusMessage = status === 'ready' || status === 'idle' ? null : weatherStatus[status]
  const conditionLabel = condition && t(weatherConditions[condition])
  const chipLabel = compactLocation || t(locationStatus === 'locating' ? messages.locating : messages.getLocalWeather)
  const Icon = condition && condition !== 'clear' ? weatherIcons[condition] : background.daylight === 'day' ? Sun : Moon

  return (
    <div className="home-weather" data-location={compactLocation ? '' : undefined} ref={container} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !open) return
      event.stopPropagation()
      closePanel()
      trigger.current?.focus({ preventScroll: true })
    }}>
      <button ref={trigger} type="button" className="home-weather__trigger" aria-expanded={open} aria-controls={panelId}
        onClick={() => {
          if (open) {
            closePanel()
            return
          }
          setOpen(true)
          if (!location && locationStatus !== 'locating') weather.requestDeviceLocation()
        }}>
        <Icon size={16} aria-hidden="true" />
        {compactLocation && conditionLabel && <span className="home-weather__condition">{conditionLabel} ·</span>}
        <span className="home-weather__place">{chipLabel}</span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>

      <section className="surface home-weather__panel" aria-label={t(messages.homeTitle)} id={panelId} hidden={!open}>
        {locationName && <h2>{locationName}</h2>}
        {conditions && <p className="home-weather__conditions">{conditions}</p>}
        {snapshot && (
          <p className="weather-settings__notice muted">
            {t(status === 'ready' ? weatherSources.live : weatherSources.cached)} · {t(messages.updated, { time: formatTime(snapshot.observedAt, { timeStyle: 'short', timeZone: snapshot.timezone }) })}
          </p>
        )}
        <LocationNotices />
        {locationStatus === 'locating' && <p className="weather-settings__notice" role="status">{t(messages.locating)}</p>}
        {statusMessage && <p className="weather-settings__notice muted" role="status">{t(statusMessage)}</p>}
        <div className="home-weather__actions">
          <button ref={cityButton} type="button" className="button button--secondary" aria-expanded={cityOpen}
            aria-controls={cityId} onClick={() => setCityOpen((visible) => !visible)}>
            {t(location ? messages.changeCity : messages.chooseCity)}
          </button>
          {location && preferences.mode === 'weather' && (
            <button type="button" className="button button--quiet" onClick={weather.refreshWeather} disabled={status === 'loading'}>
              <RefreshCw size={15} aria-hidden="true" />{t(messages.refresh)}
            </button>
          )}
          <button type="button" className="button button--quiet" onClick={weather.requestDeviceLocation}
            disabled={locationStatus === 'locating'}>
            <LocateFixed size={15} aria-hidden="true" />{t(messages.geolocation)}
          </button>
        </div>
        <div id={cityId} hidden={!cityOpen}>
          {cityOpen && (
            <CitySearch onSelect={(city) => {
              weather.chooseCity(city)
              setCityOpen(false)
              cityButton.current?.focus({ preventScroll: true })
            }} />
          )}
        </div>
        {photo && <p className="weather-settings__credits">
          <a href={photo.source} target="_blank" rel="noreferrer">{t(messages.photoSource)}</a>
          {' · '}{photo.author}{' · '}
          <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a>
        </p>}
        <details className="home-weather__privacy">
          <summary>{t(messages.locationData)}</summary>
          <p className="weather-settings__notice muted">{t(messages.disclosure)} {t(messages.reverseDisclosure)}</p>
          <p className="weather-settings__notice muted">{t(messages.photoPrivacy)}</p>
          <WeatherCredits />
        </details>
      </section>
    </div>
  )
}
