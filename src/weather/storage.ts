import {
  DEFAULT_WEATHER_PREFERENCES, forecastSnapshotSchema, isUsableForecast, weatherPreferencesSchema,
  WEATHER_FORECAST_KEY, WEATHER_PREFERENCES_KEY, type ForecastSnapshot, type WeatherPreferences,
} from './model'

function read(key: string): unknown {
  try {
    const value = window.localStorage.getItem(key)
    return value === null ? null : JSON.parse(value)
  } catch {
    return null
  }
}

function store(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Weather controls also work in memory when local storage is unavailable.
  }
}

export function loadPreferences(): WeatherPreferences {
  const saved = weatherPreferencesSchema.safeParse(read(WEATHER_PREFERENCES_KEY))
  return saved.success ? saved.data : DEFAULT_WEATHER_PREFERENCES
}

export function savePreferences(preferences: WeatherPreferences | null) {
  store(WEATHER_PREFERENCES_KEY, preferences)
}

export function loadForecast(now: number): ForecastSnapshot | null {
  const saved = forecastSnapshotSchema.safeParse(read(WEATHER_FORECAST_KEY))
  if (!saved.success) return null
  return isUsableForecast(saved.data, now) ? saved.data : null
}

export function saveForecast(snapshot: ForecastSnapshot | null) {
  store(WEATHER_FORECAST_KEY, snapshot)
}
