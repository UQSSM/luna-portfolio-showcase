import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react'
import { capturePreferenceScope, usingAccountPreferences, writeAccountPreference } from '../cloud/devicePreferences'
import { PERSONAL_DATA_CLEARED_EVENT } from '../data'
import { useI18n } from '../i18n'
import {
  DEFAULT_WEATHER_PREFERENCES, isUsableForecast, locationKey, REFRESH_INTERVAL_MS, roundCoordinates,
  WEATHER_FORECAST_KEY, WEATHER_PREFERENCES_KEY, weatherBackground, weatherClock,
  type City, type Coordinates, type ForecastSnapshot, type WeatherBackground, type WeatherLocation, type WeatherMode,
  type WeatherClock, type WeatherPreferences,
} from './model'
import { readForecast } from './openMeteo'
import { reverseDeviceLocation } from './reverseGeocode'
import { loadForecast, loadPreferences, saveForecast, savePreferences } from './storage'

type WeatherStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error'
type LocationStatus = 'idle' | 'locating' | 'denied' | 'unavailable' | 'unsupported' | 'insecure'
type PlaceStatus = 'idle' | 'resolving' | 'unavailable'

type WeatherContextValue = {
  available: boolean
  background: WeatherBackground
  clock: WeatherClock
  preferences: WeatherPreferences
  snapshot: ForecastSnapshot | null
  status: WeatherStatus
  locationStatus: LocationStatus
  placeStatus: PlaceStatus
  setMode: (mode: WeatherMode, persist?: boolean) => void
  setAccountWeather: (mode: WeatherMode, city: City | null) => void
  restoreDeviceWeather: () => void
  chooseCity: (city: City) => void
  requestDeviceLocation: () => void
  forgetLocation: () => void
  refreshWeather: () => void
}

const POLL_INTERVAL_MS = 60_000
const ERROR_RETRY_MS = 5 * 60_000
const WeatherContext = createContext<WeatherContextValue | null>(null)

function keyFor(location: WeatherLocation | null): string | undefined {
  return location ? locationKey(location) : undefined
}

export function WeatherProvider({ children }: { children: ReactNode }) {
  const { language } = useI18n()
  const [preferences, setPreferences] = useState(loadPreferences)
  const [snapshot, setSnapshot] = useState(() => loadForecast(Date.now()))
  const [now, setNow] = useState(() => Date.now())
  const [status, setStatus] = useState<WeatherStatus>('idle')
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle')
  const [placeStatus, setPlaceStatus] = useState<PlaceStatus>('idle')
  const currentPreferences = useRef(preferences)
  const currentSnapshot = useRef(snapshot)
  const accountCity = useRef<City | null | undefined>(undefined)
  const locationAttempt = useRef(0)
  const reverseRequest = useRef<AbortController | null>(null)
  const refreshRequest = useRef<(() => void) | undefined>(undefined)

  const putSnapshot = useCallback((forecast: ForecastSnapshot | null) => {
    currentSnapshot.current = forecast
    setSnapshot(forecast)
  }, [])

  const cancelLocation = useCallback(() => {
    locationAttempt.current += 1
    reverseRequest.current?.abort()
    reverseRequest.current = null
    setLocationStatus('idle')
    setPlaceStatus('idle')
  }, [])

  const switchPreferences = useCallback((next: WeatherPreferences, persist: boolean) => {
    const oldMode = currentPreferences.current.mode
    const oldKey = keyFor(currentPreferences.current.location)
    const nextKey = keyFor(next.location)
    currentPreferences.current = next
    setPreferences(next)

    if (oldMode !== next.mode || oldKey !== nextKey) setStatus('idle')
    if (oldKey !== nextKey) {
      putSnapshot(null)
      if (persist && !usingAccountPreferences()) saveForecast(null)
    }
    if (persist && !usingAccountPreferences()) savePreferences(next)
  }, [putSnapshot])

  const setMode = useCallback((mode: WeatherMode, persist = true) => {
    if (currentPreferences.current.mode === mode) return
    if (mode !== 'weather') cancelLocation()
    if (persist) writeAccountPreference('backgroundMode', mode)
    switchPreferences({ ...currentPreferences.current, mode }, persist)
  }, [cancelLocation, switchPreferences])

  const setAccountWeather = useCallback((mode: WeatherMode, city: City | null) => {
    const previous = currentPreferences.current
    const sameCity = JSON.stringify(accountCity.current) === JSON.stringify(city)
    const location = sameCity ? previous.location : city && { ...city, type: 'city' as const }
    accountCity.current = city
    if (mode === previous.mode && sameCity) return
    cancelLocation()
    switchPreferences({ mode, location }, false)
    if (!sameCity) putSnapshot(null)
  }, [cancelLocation, putSnapshot, switchPreferences])

  const restoreDeviceWeather = useCallback(() => {
    accountCity.current = undefined
    cancelLocation()
    switchPreferences(loadPreferences(), false)
    putSnapshot(loadForecast(Date.now()))
  }, [cancelLocation, putSnapshot, switchPreferences])

  const chooseCity = useCallback((city: City) => {
    cancelLocation()
    const selected = { ...city, ...roundCoordinates(city) }
    if (writeAccountPreference('city', selected)) accountCity.current = selected
    writeAccountPreference('backgroundMode', 'weather')
    switchPreferences({ mode: 'weather', location: { ...selected, type: 'city' } }, true)
  }, [cancelLocation, switchPreferences])

  const clearLocation = useCallback((persistAccount: boolean) => {
    const activeAccount = usingAccountPreferences()
    if (!activeAccount || !persistAccount) {
      savePreferences(null)
      saveForecast(null)
    }
    if (activeAccount && !persistAccount && currentPreferences.current.location?.type === 'city') return
    cancelLocation()
    if (persistAccount && activeAccount) {
      accountCity.current = null
      writeAccountPreference('city', null)
      writeAccountPreference('backgroundMode', DEFAULT_WEATHER_PREFERENCES.mode)
    }
    const mode = activeAccount && !persistAccount ? currentPreferences.current.mode : DEFAULT_WEATHER_PREFERENCES.mode
    switchPreferences({ ...DEFAULT_WEATHER_PREFERENCES, mode }, false)
    putSnapshot(null)
  }, [cancelLocation, putSnapshot, switchPreferences])

  const forgetLocation = useCallback(() => clearLocation(true), [clearLocation])

  const requestDeviceLocation = useCallback(() => {
    if (window.isSecureContext === false) {
      setLocationStatus('insecure')
      return
    }
    const geolocation = window.navigator.geolocation
    if (!geolocation) {
      setLocationStatus('unsupported')
      return
    }

    cancelLocation()
    const attempt = locationAttempt.current
    const inPreferenceScope = capturePreferenceScope()
    setLocationStatus('locating')

    function isCurrentAttempt() {
      if (locationAttempt.current !== attempt) return false
      if (inPreferenceScope()) return true
      cancelLocation()
      return false
    }

    async function identifyPlace(freshPosition: Coordinates) {
      if (!window.navigator.onLine) {
        setPlaceStatus('unavailable')
        return
      }
      const request = new AbortController()
      reverseRequest.current = request
      setPlaceStatus('resolving')
      try {
        const place = await reverseDeviceLocation(freshPosition, language, request.signal)
        const current = currentPreferences.current
        if (request.signal.aborted || !isCurrentAttempt() || current.location?.type !== 'device') return
        if (place.name) {
          switchPreferences({ ...current, location: { ...current.location, ...place } }, true)
          setPlaceStatus('idle')
        } else {
          setPlaceStatus('unavailable')
        }
      } catch {
        if (!request.signal.aborted && isCurrentAttempt()) setPlaceStatus('unavailable')
      } finally {
        if (reverseRequest.current === request) reverseRequest.current = null
      }
    }

    try {
      geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!isCurrentAttempt()) return
          const freshPosition = roundCoordinates(coords)
          const previous = currentPreferences.current.location
          const location: DeviceLocation = previous?.type === 'device' && locationKey(freshPosition) === locationKey(previous)
            ? { ...previous, ...freshPosition } : { ...freshPosition, type: 'device' }
          writeAccountPreference('backgroundMode', 'weather')
          switchPreferences({ mode: 'weather', location }, true)
          setLocationStatus('idle')
          void identifyPlace(freshPosition)
        },
        (error) => {
          if (!isCurrentAttempt()) return
          setLocationStatus(error.code === 1 ? 'denied' : 'unavailable')
        },
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 0 },
      )
    } catch {
      setLocationStatus('unavailable')
    }
  }, [cancelLocation, language, switchPreferences])

  useEffect(() => {
    let timer: number
    const tick = () => {
      const stamp = Date.now()
      setNow(stamp)
      window.clearTimeout(timer)
      timer = window.setTimeout(tick, POLL_INTERVAL_MS - stamp % POLL_INTERVAL_MS)
    }
    tick()
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
      locationAttempt.current += 1
      reverseRequest.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!window.navigator.permissions) return
    let revoked = false
    let permission: PermissionStatus | undefined
    const update = () => setLocationStatus((current) => {
      if (current === 'locating') return current
      if (permission?.state === 'denied') return 'denied'
      return current === 'denied' ? 'idle' : current
    })
    // Checking the stored permission is silent. The actual request is only made on click.
    void window.navigator.permissions.query({ name: 'geolocation' }).then((status) => {
      if (revoked) return
      permission = status
      permission.addEventListener('change', update)
      update()
    }).catch(() => {})
    return () => {
      revoked = true
      permission?.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    const clearLocalLocation = () => clearLocation(false)
    const readChanges = (event: StorageEvent) => {
      if (event.key === PERSONAL_DATA_CLEARED_EVENT) {
        clearLocalLocation()
      } else if (event.key === WEATHER_PREFERENCES_KEY || event.key === null) {
        if (usingAccountPreferences()) return
        cancelLocation()
        switchPreferences(loadPreferences(), false)
        putSnapshot(loadForecast(Date.now()))
      } else if (event.key === WEATHER_FORECAST_KEY && !usingAccountPreferences()) {
        putSnapshot(loadForecast(Date.now()))
      }
    }
    window.addEventListener('storage', readChanges)
    window.addEventListener(PERSONAL_DATA_CLEARED_EVENT, clearLocalLocation)
    return () => {
      window.removeEventListener('storage', readChanges)
      window.removeEventListener(PERSONAL_DATA_CLEARED_EVENT, clearLocalLocation)
    }
  }, [cancelLocation, clearLocation, putSnapshot, switchPreferences])

  const activeKey = keyFor(preferences.location)
  useEffect(() => {
    const location = currentPreferences.current.location
    if (preferences.mode !== 'weather' || !activeKey || !location) return

    let request: AbortController | null = null
    let lastFailedAt: number | null = null

    function isCurrent() {
      return currentPreferences.current.mode === 'weather' && keyFor(currentPreferences.current.location) === activeKey
    }

    async function refresh(force: boolean) {
      if (!isCurrent() || request) return
      const stamp = Date.now()
      setNow(stamp)
      if (!window.navigator.onLine) {
        setStatus('offline')
        return
      }
      const saved = currentSnapshot.current
      if (!force && ((isUsableForecast(saved, stamp) && saved.locationKey === activeKey && saved.temperatureC !== undefined
        && stamp - saved.fetchedAt < REFRESH_INTERVAL_MS)
        || (lastFailedAt !== null && stamp - lastFailedAt < ERROR_RETRY_MS))) return

      const activeRequest = new AbortController()
      request = activeRequest
      setStatus('loading')
      try {
        const forecast = await readForecast(location!, activeRequest.signal)
        if (activeRequest.signal.aborted || !isCurrent()) return
        putSnapshot(forecast)
        if (!usingAccountPreferences()) saveForecast(forecast)
        const current = currentPreferences.current
        if (current.location && !current.location.timezone) {
          switchPreferences({ ...current, location: { ...current.location, timezone: forecast.timezone } }, true)
        }
        setNow(forecast.fetchedAt)
        setStatus('ready')
        lastFailedAt = null
      } catch {
        if (activeRequest.signal.aborted || !isCurrent()) return
        lastFailedAt = Date.now()
        setStatus('error')
      } finally {
        request = null
      }
    }

    const onRefresh = () => void refresh(true)
    const check = () => {
      if (document.visibilityState !== 'hidden') void refresh(false)
    }
    const onOnline = () => {
      setStatus((current) => current === 'offline' ? 'idle' : current)
      check()
    }
    const onOffline = () => {
      setNow(Date.now())
      setStatus('offline')
    }
    refreshRequest.current = onRefresh
    void refresh(false)
    const interval = window.setInterval(check, POLL_INTERVAL_MS)
    window.addEventListener('focus', check)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', check)
    return () => {
      request?.abort()
      refreshRequest.current = undefined
      window.clearInterval(interval)
      window.removeEventListener('focus', check)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', check)
    }
  }, [activeKey, preferences.mode, putSnapshot, switchPreferences])

  const refreshWeather = useCallback(() => refreshRequest.current?.(), [])
  const background = weatherBackground({ preferences, snapshot, now, live: status === 'ready' })
  const usableSnapshot = activeKey && snapshot?.locationKey === activeKey && isUsableForecast(snapshot, now)
    ? snapshot : null
  const clock = weatherClock(now, preferences.location, usableSnapshot)

  return (
    <WeatherContext.Provider value={{
      available: true, background, clock, preferences, snapshot: usableSnapshot, status, locationStatus, placeStatus,
      setMode, setAccountWeather, restoreDeviceWeather, chooseCity, requestDeviceLocation, forgetLocation, refreshWeather,
    }}>
      {children}
    </WeatherContext.Provider>
  )
}

function ignore() {}

type DeviceLocation = Extract<WeatherLocation, { type: 'device' }>

export function useWeather(): WeatherContextValue {
  return useContext(WeatherContext) ?? {
    available: false,
    preferences: DEFAULT_WEATHER_PREFERENCES,
    snapshot: null,
    status: 'idle',
    locationStatus: 'idle',
    placeStatus: 'idle',
    clock: weatherClock(Date.now(), null, null),
    background: weatherBackground({ preferences: DEFAULT_WEATHER_PREFERENCES, snapshot: null, now: Date.now() }),
    setMode: ignore,
    setAccountWeather: ignore,
    restoreDeviceWeather: ignore,
    chooseCity: ignore,
    requestDeviceLocation: ignore,
    forgetLocation: ignore,
    refreshWeather: ignore,
  }
}
