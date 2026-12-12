import { z } from 'zod'
import type { Language } from '../i18n'
import {
  citySchema, forecastSnapshotSchema, locationKey, roundCoordinates,
  type City, type Coordinates, type ForecastSnapshot,
} from './model'
import { requestJson } from './request'

export const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
export const OPEN_METEO_GEOCODER_URL = 'https://geocoding-api.open-meteo.com/v1/search'

const unixTime = z.number().int().nonnegative()
const forecastResponseSchema = z.object({
  timezone: z.string().min(1),
  current: z.object({
    time: unixTime,
    weather_code: z.number().int().nonnegative(),
    is_day: z.literal([0, 1]),
    temperature_2m: z.number().nullish(),
  }),
  daily: z.object({
    time: z.array(unixTime).max(2),
    sunrise: z.array(unixTime.nullable()).max(2),
    sunset: z.array(unixTime.nullable()).max(2),
  }).optional(),
})
const searchResponseSchema = z.object({ results: z.array(z.unknown()).optional() })
const searchCity = citySchema.extend({
  country_code: z.string().regex(/^[A-Z]{2}$/).optional(),
  admin1_id: z.number().int().positive().optional(),
})

function localizedCity(value: unknown, language: Language): City | undefined {
  const result = searchCity.safeParse(value)
  if (!result.success) return
  const { country_code, admin1_id, ...city } = result.data
  return { ...city, countryCode: country_code, admin1Id: admin1_id, nameLanguage: language }
}

export async function resolveCity(id: number, language: Language, signal: AbortSignal): Promise<City | undefined> {
  const url = new URL('/v1/get', OPEN_METEO_GEOCODER_URL)
  url.search = new URLSearchParams({ id: String(id), language: language.split('-')[0], format: 'json' }).toString()
  const place = localizedCity(await requestJson(url, signal), language)
  return place?.id === id ? place : undefined
}

function milliseconds(seconds: number | null | undefined): number | null {
  return seconds == null ? null : seconds * 1000
}

export async function readForecast(coordinates: Coordinates, signal: AbortSignal): Promise<ForecastSnapshot> {
  const url = new URL(OPEN_METEO_FORECAST_URL)
  const { latitude, longitude } = roundCoordinates(coordinates)
  url.search = new URLSearchParams({
    latitude: latitude.toFixed(2),
    longitude: longitude.toFixed(2),
    current: 'weather_code,is_day,temperature_2m',
    temperature_unit: 'celsius',
    daily: 'sunrise,sunset',
    timezone: 'auto',
    timeformat: 'unixtime',
    forecast_days: '2',
  }).toString()

  const response = forecastResponseSchema.parse(await requestJson(url, signal))
  const daily = response.daily
  const solarDays = daily?.time.map((start, index) => ({
    start: start * 1000,
    sunrise: milliseconds(daily.sunrise[index]),
    sunset: milliseconds(daily.sunset[index]),
  })) ?? []

  return forecastSnapshotSchema.parse({
    locationKey: locationKey(coordinates),
    fetchedAt: Date.now(),
    observedAt: response.current.time * 1000,
    timezone: response.timezone,
    weatherCode: response.current.weather_code,
    isDay: response.current.is_day === 1,
    temperatureC: response.current.temperature_2m ?? null,
    solarDays: solarDays.sort((a, b) => a.start - b.start),
  })
}

export async function searchCities(query: string, language: Language, signal: AbortSignal): Promise<City[]> {
  const name = query.trim()
  if (name.length < 2) return []

  const url = new URL(OPEN_METEO_GEOCODER_URL)
  url.search = new URLSearchParams({ name, count: '6', language: language.split('-')[0], format: 'json' }).toString()
  const response = searchResponseSchema.parse(await requestJson(url, signal))
  return (response.results ?? []).flatMap((candidate) => {
    const city = localizedCity(candidate, language)
    return city ? [city] : []
  })
}
