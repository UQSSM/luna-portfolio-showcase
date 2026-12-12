import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { redirectAccountPreferences } from '../cloud/devicePreferences'
import { PERSONAL_DATA_CLEARED_EVENT } from '../data'
import { I18nProvider } from '../i18n'
import { MAX_WEATHER_AGE_MS, REFRESH_INTERVAL_MS, WEATHER_FORECAST_KEY, WEATHER_PREFERENCES_KEY } from './model'
import { OPEN_METEO_FORECAST_URL, OPEN_METEO_GEOCODER_URL } from './openMeteo'
import { WeatherProvider, useWeather } from './WeatherProvider'
import { WeatherSettings } from './WeatherSettings'
import { HomeWeatherCard } from './HomeWeatherCard'
import { loadPreferences } from './storage'

const city = { id: 1850147, name: 'Tokyo', latitude: 35.6895, longitude: 139.69171, country: 'Japan',
  admin1: 'Tokyo', nameLanguage: 'en' as const }
const clock = new Date('2026-12-10T02:30:00Z')

function forecastResponse(code = 61) {
  return new Response(JSON.stringify({
    timezone: 'Asia/Tokyo',
    current: { time: clock.getTime() / 1000, weather_code: code, is_day: 1, temperature_2m: 12 },
    daily: { time: [1796828400, 1796914800], sunrise: [1796852378, 1796938823], sunset: [1796887669, 1796974079] },
  }))
}

function cacheSnowForecast(legacy = false) {
  window.localStorage.setItem(WEATHER_PREFERENCES_KEY, JSON.stringify({ mode: 'weather', location: { ...city, type: 'city' } }))
  window.localStorage.setItem(WEATHER_FORECAST_KEY, JSON.stringify({
    locationKey: '35.69,139.69', fetchedAt: clock.getTime(), observedAt: clock.getTime(),
    timezone: 'Asia/Tokyo', weatherCode: 71, isDay: true, temperatureC: legacy ? undefined : 0, solarDays: [],
  }))
}

function BackgroundStatus() {
  const { background } = useWeather()
  return <output>{background.source}/{background.daylight}/{background.condition}</output>
}

function WeatherApp() {
  return <I18nProvider initialLanguage="en"><WeatherProvider><BackgroundStatus /><WeatherSettings /></WeatherProvider></I18nProvider>
}

function stubGeolocation(getCurrentPosition: Geolocation['getCurrentPosition']) {
  const original = Object.getOwnPropertyDescriptor(window.navigator, 'geolocation')
  Object.defineProperty(window.navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true })
  onTestFinished(() => {
    if (original) Object.defineProperty(window.navigator, 'geolocation', original)
    else Reflect.deleteProperty(window.navigator, 'geolocation')
  })
}

afterEach(() => {
  window.localStorage.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Weather Controls', () => {
  it('syncs a chosen city through the account scope and restores the guest city without overwriting it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => forecastResponse()))
    cacheSnowForecast()
    const guest = loadPreferences()
    const receive = vi.fn(() => true)
    const restore = redirectAccountPreferences(receive)
    let weather: ReturnType<typeof useWeather>
    function Observe() { weather = useWeather(); return null }
    render(<I18nProvider initialLanguage="en"><WeatherProvider><Observe /></WeatherProvider></I18nProvider>)
    const accountCity = { id: 3, name: 'Sydney', latitude: -33.87, longitude: 151.21 }
    try {
      act(() => weather.setAccountWeather('weather', accountCity))
      expect(weather!.preferences.location).toMatchObject({ name: 'Sydney', type: 'city' })
      expect(loadPreferences()).toEqual(guest)
      act(() => weather.chooseCity(city))
      expect(receive).toHaveBeenCalledWith('city', { ...city, latitude: 35.69, longitude: 139.69 })
      act(() => weather.forgetLocation())
      expect(receive).toHaveBeenCalledWith('city', null)
      expect(loadPreferences()).toEqual(guest)
    } finally {
      restore()
    }
    act(() => weather.restoreDeviceWeather())
    expect(weather!.preferences.location).toMatchObject({ name: 'Tokyo', type: 'city' })
  })
  it('requests weather only after an explicit city search and selection, and forgets it when personal data is deleted', async () => {
    vi.setSystemTime(clock)
    const request = vi.fn(async (input: URL) => input.origin === new URL(OPEN_METEO_GEOCODER_URL).origin
      ? new Response(JSON.stringify({ results: [city] }))
      : forecastResponse())
    vi.stubGlobal('fetch', request)
    const user = userEvent.setup({ delay: null })
    render(<WeatherApp />)

    expect(screen.getByText(/^time\//)).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
    const homeBackground = screen.getByRole('combobox', { name: 'Home background' })
    await user.selectOptions(homeBackground, 'weather')
    const cityInput = screen.getByRole('searchbox', { name: 'City' })
    await user.type(cityInput, 'Tokyo')
    expect(request).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Search cities' }))
    const result = await screen.findByRole('button', { name: 'Use Tokyo, Japan' })
    expect(request).toHaveBeenCalledTimes(1)
    await user.click(result)

    expect(await screen.findByText('live/day/rain')).toBeInTheDocument()
    expect(request).toHaveBeenCalledTimes(2)
    const [forecastUrl, forecastOptions] = request.mock.calls[1] as unknown as [URL, RequestInit]
    expect(forecastUrl.href.startsWith(OPEN_METEO_FORECAST_URL)).toBe(true)
    expect(forecastUrl.searchParams.get('latitude')).toBe('35.69')
    expect(forecastUrl.searchParams.get('longitude')).toBe('139.69')
    expect(forecastUrl.searchParams.get('timeformat')).toBe('unixtime')
    expect(forecastOptions.credentials).toBe('omit')
    expect(JSON.parse(window.localStorage.getItem(WEATHER_PREFERENCES_KEY)!)).toMatchObject({
      mode: 'weather', location: { type: 'city', latitude: 35.69, longitude: 139.69 },
    })

    act(() => window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT)))
    expect(homeBackground).toHaveValue('time')
    expect(window.localStorage.getItem(WEATHER_PREFERENCES_KEY)).toBeNull()
    expect(window.localStorage.getItem(WEATHER_FORECAST_KEY)).toBeNull()
  })

  it('uses a cached forecast offline and returns to local time when the cache expires', async () => {
    vi.setSystemTime(clock)
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    cacheSnowForecast()
    render(<WeatherApp />)

    expect(screen.getByText('cached/day/snow')).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
    vi.setSystemTime(clock.getTime() + MAX_WEATHER_AGE_MS)
    fireEvent.focus(window)
    expect(await screen.findByText(/^time\//)).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
  })

  it('clears the offline notice on reconnect and keeps the fresh cached forecast', () => {
    vi.setSystemTime(clock)
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    const network = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    cacheSnowForecast()
    render(<WeatherApp />)

    const offlineNotice = 'This device appears to be offline.'
    expect(screen.getByText(offlineNotice)).toBeInTheDocument()
    network.mockReturnValue(true)
    fireEvent.online(window)

    expect(screen.queryByText(offlineNotice)).not.toBeInTheDocument()
    expect(screen.getByText('cached/day/snow')).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
  })

  it('renders a legacy forecast offline and backfills temperature when connectivity returns', async () => {
    vi.setSystemTime(clock)
    const request = vi.fn().mockResolvedValue(forecastResponse())
    vi.stubGlobal('fetch', request)
    const network = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    cacheSnowForecast(true)
    render(<WeatherApp />)

    expect(screen.getByText('cached/day/snow')).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
    network.mockReturnValue(true)
    fireEvent.online(window)
    expect(await screen.findByText('live/day/rain')).toBeInTheDocument()
    expect(request).toHaveBeenCalledOnce()
    expect(JSON.parse(window.localStorage.getItem(WEATHER_FORECAST_KEY)!)).toMatchObject({ temperatureC: 12 })
  })

  it('refreshes stale forecasts and discards an in-flight result after leaving weather mode', async () => {
    vi.setSystemTime(clock)
    window.localStorage.setItem(WEATHER_PREFERENCES_KEY, JSON.stringify({ mode: 'weather', location: { ...city, type: 'city' } }))
    const request = vi.fn()
      .mockResolvedValueOnce(forecastResponse(0))
      .mockImplementationOnce((_url: URL, { signal }: { signal: AbortSignal }) =>
        new Promise<Response>((resolve) => signal.addEventListener('abort', () => resolve(forecastResponse(71)), { once: true })),
      )
    vi.stubGlobal('fetch', request)
    const user = userEvent.setup({ delay: null })
    render(<WeatherApp />)

    expect(await screen.findByText('live/day/clear')).toBeInTheDocument()
    vi.setSystemTime(clock.getTime() + REFRESH_INTERVAL_MS - 1)
    fireEvent.focus(window)
    expect(request).toHaveBeenCalledTimes(1)
    vi.setSystemTime(clock.getTime() + REFRESH_INTERVAL_MS)
    fireEvent.focus(window)
    expect(request).toHaveBeenCalledTimes(2)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Home background' }), 'off')
    expect(screen.getByText(/^default\/night/)).toBeInTheDocument()
    await waitFor(() => expect(request.mock.calls[1][1].signal.aborted).toBe(true))
    expect(JSON.parse(window.localStorage.getItem(WEATHER_FORECAST_KEY)!)).toMatchObject({ weatherCode: 0 })
  })

  it('prompts for device location only on request and offers city search after a denial', async () => {
    const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>((_success, error) =>
      error?.({ code: 1 } as GeolocationPositionError))
    stubGeolocation(getCurrentPosition)
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    const user = userEvent.setup({ delay: null })
    render(<WeatherApp />)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Home background' }), 'weather')
    expect(getCurrentPosition).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(getCurrentPosition).toHaveBeenCalledOnce()
    expect(screen.getByText('Location access was denied. You can choose a city instead.')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'City' })).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
  })

  it('discards a position requested before a new account takes over preferences', async () => {
    const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>()
    stubGeolocation(getCurrentPosition)
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    const user = userEvent.setup({ delay: null })
    render(<WeatherApp />)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Home background' }), 'weather')
    await user.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(getCurrentPosition).toHaveBeenCalledOnce()

    const writePreference = vi.fn(() => true)
    onTestFinished(redirectAccountPreferences(writePreference))
    const [reportPosition] = getCurrentPosition.mock.calls[0]
    act(() => reportPosition({
      coords: { latitude: -33.8688, longitude: 151.2093 },
      timestamp: Date.now(),
    } as GeolocationPosition))

    expect(writePreference).not.toHaveBeenCalled()
    expect(loadPreferences().location).toBeNull()
    expect(request).not.toHaveBeenCalled()
  })

  it('forgets the local weather location without changing account preferences after a device data clear', () => {
    vi.setSystemTime(clock)
    cacheSnowForecast()
    const writePreference = vi.fn(() => true)
    onTestFinished(redirectAccountPreferences(writePreference))
    render(<WeatherApp />)

    act(() => window.dispatchEvent(new StorageEvent('storage', { key: PERSONAL_DATA_CLEARED_EVENT })))

    expect(screen.getByRole('combobox', { name: 'Home background' })).toHaveValue('weather')
    expect(loadPreferences().location).toBeNull()
    expect(window.localStorage.getItem(WEATHER_FORECAST_KEY)).toBeNull()
    expect(writePreference).not.toHaveBeenCalled()
  })

  it('keeps homepage city selection available in an insecure context', async () => {
    vi.stubGlobal('isSecureContext', false)
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    const user = userEvent.setup({ delay: null })
    render(<I18nProvider initialLanguage="en"><WeatherProvider><HomeWeatherCard /></WeatherProvider></I18nProvider>)
    await user.click(screen.getByRole('button', { name: 'Get local weather' }))
    expect(screen.getByText(/Location access requires HTTPS/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Choose a city' }))
    expect(screen.getByRole('searchbox', { name: 'City' })).toBeEnabled()
    expect(request).not.toHaveBeenCalled()
  })
})
