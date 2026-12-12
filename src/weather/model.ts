import { z } from 'zod'

export const REFRESH_INTERVAL_MS = 30 * 60 * 1000
export const MAX_WEATHER_AGE_MS = 3 * 60 * 60 * 1000
export const WEATHER_PREFERENCES_KEY = 'luna.weather.preferences.v1'
export const WEATHER_FORECAST_KEY = 'luna.weather.forecast.v1'

const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
})

const placeName = z.string().trim().min(1).max(160)
const timeZoneSchema = z.string().min(1).max(100).refine((value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return !/^[+-]/.test(value)
  } catch {
    return false
  }
})

const placeSchema = coordinatesSchema.extend({
  country: z.string().trim().max(160).optional(),
  countryCode: z.string().regex(/^[A-Z]{2}$/).optional(),
  timezone: timeZoneSchema.optional(),
  admin1: z.string().max(160).optional(),
  admin1Id: z.number().int().positive().optional(),
  nameLanguage: z.string().max(12).optional(),
})

export const citySchema = placeSchema.extend({
  id: z.number().int().nonnegative(),
  name: placeName,
})

const weatherLocationSchema = z.discriminatedUnion('type', [
  placeSchema.extend({ type: z.literal('device'), name: placeName.optional(), geonameId: z.number().int().positive().optional() }),
  citySchema.extend({ type: z.literal('city') }),
])

export const weatherPreferencesSchema = z.object({
  mode: z.enum(['time', 'weather', 'off']),
  location: weatherLocationSchema.nullable(),
})

const instantSchema = z.number().int().nonnegative().max(8_640_000_000_000_000)
export const forecastSnapshotSchema = z.object({
  locationKey: z.string().min(1),
  fetchedAt: instantSchema,
  observedAt: instantSchema,
  timezone: timeZoneSchema,
  weatherCode: z.number().int().nonnegative(),
  isDay: z.boolean(),
  temperatureC: z.number().nullable().optional(),
  solarDays: z.array(z.object({
    start: instantSchema,
    sunrise: instantSchema.nullable(),
    sunset: instantSchema.nullable(),
  })).max(2),
})

export type City = z.infer<typeof citySchema>
export type Coordinates = z.infer<typeof coordinatesSchema>
export type WeatherLocation = z.infer<typeof weatherLocationSchema>
export type WeatherPreferences = z.infer<typeof weatherPreferencesSchema>
export type WeatherMode = WeatherPreferences['mode']
export type ForecastSnapshot = z.infer<typeof forecastSnapshotSchema>
export type WeatherSource = 'live' | 'cached' | 'time' | 'default'
export type WeatherCondition = 'clear' | 'partly-cloudy' | 'overcast' | 'rain' | 'snow' | 'fog'
export type WeatherPhase = 'morning' | 'day' | 'evening' | 'night'
export type WeatherClock = { now: number; timeZone: string; hour: number; utcOffset: string }
export type WeatherBackground = {
  daylight: 'day' | 'night'
  phase: WeatherPhase
  condition: WeatherCondition | null
  source: WeatherSource
}

export const DEFAULT_WEATHER_PREFERENCES: WeatherPreferences = { mode: 'time', location: null }

export function roundCoordinates({ latitude, longitude }: Coordinates): Coordinates {
  return { latitude: Number(latitude.toFixed(2)), longitude: Number(longitude.toFixed(2)) }
}

export function locationKey(location: Coordinates): string {
  const rounded = roundCoordinates(location)
  return `${rounded.latitude.toFixed(2)},${rounded.longitude.toFixed(2)}`
}

type Place = Pick<WeatherLocation, 'name' | 'country' | 'countryCode'> & { admin1?: string }

export function cityDescription(place: Place, language: string, includeSubdivision = true): string {
  const region = place.countryCode && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(language, { type: 'region', fallback: 'none' }).of(place.countryCode)
    : undefined
  const admin1 = place.admin1?.replace(/^(State|Province|Region) of /i, '')
  const queensland = place.countryCode === 'AU' && admin1?.toLowerCase() === 'queensland'
  const administrativeName = includeSubdivision
    ? queensland && language === 'zh-CN' ? '昆士兰州' : queensland && language === 'zh-TW' ? '昆士蘭州' : admin1
    : undefined
  return [...new Set([place.name, administrativeName, region ?? place.country].filter(Boolean))]
    .join(language.startsWith('zh') || language === 'ja' ? '，' : ', ')
}

const rainCodes = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])
const snowCodes = new Set([71, 73, 75, 77, 85, 86])

export function weatherCondition(code: number): WeatherCondition | null {
  if (code === 0) return 'clear'
  if (code === 1 || code === 2) return 'partly-cloudy'
  if (code === 3) return 'overcast'
  if (code === 45 || code === 48) return 'fog'
  if (rainCodes.has(code)) return 'rain'
  if (snowCodes.has(code)) return 'snow'
  return null
}

export function isUsableForecast(snapshot: ForecastSnapshot | null, now: number): snapshot is ForecastSnapshot {
  if (!snapshot) return false
  const elapsed = now - snapshot.fetchedAt
  return elapsed >= 0 && elapsed < MAX_WEATHER_AGE_MS
}

function isDayByHour(hour: number): boolean {
  return hour >= 6 && hour < 18
}

export function weatherClock(now: number, location: WeatherLocation | null, forecast: ForecastSnapshot | null): WeatherClock {
  const timeZone = location?.timezone
    ?? (location && forecast?.locationKey === locationKey(location) ? forecast.timezone : undefined)
    ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hour: 'numeric', hourCycle: 'h23', timeZoneName: 'shortOffset',
  }).formatToParts(now)
  const hour = Number(parts.find(({ type }) => type === 'hour')?.value)
  const utcOffset = parts.find(({ type }) => type === 'timeZoneName')?.value.replace(/^GMT/, 'UTC') ?? 'UTC'
  return { now, timeZone, hour, utcOffset }
}

function phaseByHour(hour: number, isDay: boolean): WeatherPhase {
  if (hour >= 17 && hour < 21) return 'evening'
  if (!isDay) return 'night'
  return hour >= 6 && hour < 11 ? 'morning' : 'day'
}

export function localWeatherPhase(hour: number): WeatherPhase {
  return phaseByHour(hour, isDayByHour(hour))
}

function daylightFor(isDay: boolean) {
  return isDay ? 'day' : 'night'
}

function forecastLight(snapshot: ForecastSnapshot, now: number, hour: number): Pick<WeatherBackground, 'daylight' | 'phase'> {
  const currentDay = snapshot.solarDays.filter(({ start }) => start <= now).at(-1)
  const sunrise = currentDay?.sunrise
  const sunset = currentDay?.sunset
  if (sunrise != null && sunset != null && sunrise < sunset) {
    const daylight = daylightFor(now >= sunrise && now < sunset)
    const minute = 60_000
    const thirdOfDaylight = (sunset - sunrise) / 3
    const morningEnd = sunrise + Math.min(180 * minute, thirdOfDaylight)
    const eveningStart = sunset - Math.min(90 * minute, thirdOfDaylight)
    if (now >= eveningStart && now < sunset + 90 * minute) return { daylight, phase: 'evening' }
    if (daylight === 'night') return { daylight, phase: 'night' }
    return { daylight, phase: now < morningEnd ? 'morning' : 'day' }
  }

  // The provider may omit solar events at high latitudes.
  const nearObservation = Math.abs(now - snapshot.observedAt) < REFRESH_INTERVAL_MS
  const isDay = nearObservation ? snapshot.isDay : isDayByHour(hour)
  return { daylight: daylightFor(isDay), phase: phaseByHour(hour, isDay) }
}

export function weatherBackground({
  preferences,
  snapshot,
  now,
  live = false,
}: {
  preferences: WeatherPreferences
  snapshot: ForecastSnapshot | null
  now: number
  live?: boolean
}): WeatherBackground {
  if (preferences.mode === 'off') return { daylight: 'night', phase: 'night', condition: null, source: 'default' }
  const hour = preferences.mode === 'weather' ? weatherClock(now, preferences.location, snapshot).hour : new Date(now).getHours()
  if (preferences.mode === 'weather' && preferences.location && isUsableForecast(snapshot, now)
    && snapshot.locationKey === locationKey(preferences.location)) {
    return {
      ...forecastLight(snapshot, now, hour),
      condition: weatherCondition(snapshot.weatherCode),
      source: live ? 'live' : 'cached',
    }
  }
  const isDay = isDayByHour(hour)
  return { daylight: daylightFor(isDay), phase: localWeatherPhase(hour), condition: null, source: 'time' }
}
