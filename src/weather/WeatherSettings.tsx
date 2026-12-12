import { CloudSun, LocateFixed, RefreshCw } from 'lucide-react'
import { useId, useState } from 'react'
import { useI18n } from '../i18n'
import { weatherConditions, weatherMessages as messages, weatherSources } from '../i18n/messages/weather'
import { CitySearch, LocationNotices, WeatherCredits } from './LocationControls'
import { clearCityPhotos } from './cityPhoto'
import { useLocalizedPlace } from './localizedPlace'
import { cityDescription, type WeatherMode } from './model'
import { useWeather } from './WeatherProvider'
import './weather.css'

const modeOptions = [
  ['time', messages.followTime], ['weather', messages.followWeather], ['off', messages.noWeather],
] as const

export function WeatherSettings() {
  const { language, t, formatTime } = useI18n()
  const weather = useWeather()
  const titleId = useId()
  const localized = useLocalizedPlace(weather.preferences.location, language, weather.locationStatus !== 'denied')
  const [cacheResult, setCacheResult] = useState<'cleared' | 'unavailable'>()

  if (!weather.available) return null

  const { preferences, background, clock, status, snapshot, locationStatus } = weather
  const location = preferences.location
  const locationName = localized ? cityDescription(localized, language) || t(messages.deviceLocation) : null
  const showWeather = preferences.mode === 'weather'

  return (
    <section className="surface settings-panel weather-settings" aria-labelledby={titleId}>
      <header className="weather-settings__heading">
        <CloudSun size={23} aria-hidden="true" />
        <h2 id={titleId}>{t(messages.title)}</h2>
      </header>
      <p className="muted">{t(messages.description)}</p>

      <label className="field">
        <span>{t(messages.mode)}</span>
        <select value={preferences.mode} onChange={(event) => weather.setMode(event.currentTarget.value as WeatherMode)}>
          {modeOptions.map(([mode, label]) => <option key={mode} value={mode}>{t(label)}</option>)}
        </select>
      </label>

      {showWeather && (
        <>
          <p className="weather-settings__notice muted">{t(messages.disclosure)} {t(messages.reverseDisclosure)}</p>
          <CitySearch onSelect={weather.chooseCity} />
          <button className="button button--secondary weather-settings__locate" type="button"
            onClick={weather.requestDeviceLocation} disabled={locationStatus === 'locating'}>
            <LocateFixed size={17} aria-hidden="true" />
            {t(locationStatus === 'locating' ? messages.locating : messages.geolocation)}
          </button>
          <LocationNotices />
        </>
      )}

      {location && (
        <div className="weather-settings__location">
          <p><strong>{locationName}</strong></p>
          <div className="weather-settings__actions">
            {showWeather && (
              <button className="button button--secondary" type="button" onClick={weather.refreshWeather}
                disabled={status === 'loading'}>
                <RefreshCw size={17} aria-hidden="true" /> {t(messages.refresh)}
              </button>
            )}
            <button className="button button--quiet" type="button" onClick={weather.forgetLocation}>
              {t(messages.forget)}
            </button>
          </div>
        </div>
      )}

      {showWeather && (
        <>
          <p className="weather-settings__notice" role="status">
            {t(weatherSources[background.source])}
            {background.condition && ` · ${t(weatherConditions[background.condition])}`}
            {snapshot && ` · ${t(messages.updated, { time: formatTime(snapshot.observedAt, { timeStyle: 'short', timeZone: clock.timeZone }) })}`}
          </p>
          {!location && <p className="weather-settings__notice muted">{t(messages.noLocation)}</p>}
          {status === 'loading' && <p className="weather-settings__notice muted" role="status">{t(messages.loading)}</p>}
          {status === 'error' && <p className="weather-settings__notice muted" role="status">{t(messages.unavailable)}</p>}
          {status === 'offline' && <p className="weather-settings__notice muted" role="status">{t(messages.offline)}</p>}
          <WeatherCredits />
          <button className="button button--quiet" type="button" onClick={() => {
            void clearCityPhotos().then(() => setCacheResult('cleared')).catch(() => setCacheResult('unavailable'))
          }}>{t(messages.clearPhotos)}</button>
          {cacheResult && <p role="status">{t(cacheResult === 'cleared' ? messages.photosCleared : messages.unavailable)}</p>}
        </>
      )}
    </section>
  )
}
