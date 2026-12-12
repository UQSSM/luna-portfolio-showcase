import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WEATHER_PREFERENCES, localWeatherPhase, locationKey, MAX_WEATHER_AGE_MS, weatherBackground, weatherClock, weatherCondition,
  type ForecastSnapshot, type WeatherPreferences,
} from './model'

const location = { type: 'city' as const, id: 1850147, latitude: 35.6895, longitude: 139.69171, name: 'Tokyo' }
const preferences: WeatherPreferences = { mode: 'weather', location }
const dayStart = Date.parse('2026-12-09T15:00:00Z')
const sunrise = Date.parse('2026-12-09T21:39:38Z')
const sunset = Date.parse('2026-12-10T07:27:49Z')
const forecast: ForecastSnapshot = {
  locationKey: locationKey(location),
  fetchedAt: sunrise - 1000,
  observedAt: sunrise - 1000,
  timezone: 'Asia/Tokyo',
  isDay: false,
  weatherCode: 61,
  solarDays: [{ start: dayStart, sunrise, sunset }],
}

describe('weather background selection', () => {
  it.each([
    [0, 'clear'], [1, 'partly-cloudy'], [2, 'partly-cloudy'], [3, 'overcast'],
    [45, 'fog'], [48, 'fog'], [51, 'rain'], [67, 'rain'], [82, 'rain'],
    [95, 'rain'], [71, 'snow'], [86, 'snow'], [10, null],
  ])('maps WMO code %s to %s', (code, condition) => {
    expect(weatherCondition(code)).toBe(condition)
  })

  it('uses absolute solar events at the selected city with no UTC offset added', () => {
    expect(weatherBackground({ preferences, snapshot: forecast, now: sunrise - 1, live: true }))
      .toEqual({ daylight: 'night', phase: 'night', condition: 'rain', source: 'live' })
    expect(weatherBackground({ preferences, snapshot: forecast, now: sunrise }))
      .toEqual({ daylight: 'day', phase: 'morning', condition: 'rain', source: 'cached' })
    expect(weatherBackground({ preferences, snapshot: { ...forecast, fetchedAt: sunset - 3_600_000 }, now: sunset - 1 }))
      .toEqual({ daylight: 'day', phase: 'evening', condition: 'rain', source: 'cached' })
    expect(weatherBackground({ preferences, snapshot: { ...forecast, fetchedAt: sunset - 1000 }, now: sunset }))
      .toEqual({ daylight: 'night', phase: 'evening', condition: 'rain', source: 'cached' })
    expect(weatherBackground({ preferences, snapshot: { ...forecast, fetchedAt: sunset }, now: sunset + 90 * 60_000 }))
      .toEqual({ daylight: 'night', phase: 'night', condition: 'rain', source: 'cached' })
  })

  it('keeps local-time and static options separate from forecast data', () => {
    const noon = new Date(2026, 11, 10, 12).getTime()
    const midnight = new Date(2026, 11, 10).getTime()
    expect(weatherBackground({ preferences: DEFAULT_WEATHER_PREFERENCES, snapshot: forecast, now: noon }))
      .toEqual({ daylight: 'day', phase: 'day', condition: null, source: 'time' })
    expect(weatherBackground({ preferences: DEFAULT_WEATHER_PREFERENCES, snapshot: forecast, now: midnight }))
      .toEqual({ daylight: 'night', phase: 'night', condition: null, source: 'time' })
    expect(weatherBackground({ preferences: { ...preferences, mode: 'off' }, snapshot: forecast, now: noon }))
      .toEqual({ daylight: 'night', phase: 'night', condition: null, source: 'default' })
  })

  it('uses neither expired forecasts nor forecasts from another location', () => {
    const expiry = forecast.fetchedAt + MAX_WEATHER_AGE_MS
    expect(weatherBackground({ preferences, snapshot: forecast, now: expiry - 1 }).source).toBe('cached')
    expect(weatherBackground({ preferences, snapshot: forecast, now: expiry }).source).toBe('time')
    expect(weatherBackground({
      preferences, snapshot: { ...forecast, locationKey: '0.00,0.00' }, now: sunrise,
    }).source).toBe('time')
  })

  it('uses the current estimate at polar latitudes when solar events are omitted', () => {
    const polar = { ...forecast, isDay: true, solarDays: [{ start: dayStart, sunrise: null, sunset: null }] }
    expect(weatherBackground({ preferences, snapshot: polar, now: sunrise }).daylight).toBe('day')
  })
})

describe('selected local time', () => {
  it('handles a daylight-saving offset and local hour change without a forecast', () => {
    const losAngeles = { ...location, timezone: 'America/Los_Angeles' }
    expect(weatherClock(Date.parse('2026-03-08T09:59Z'), losAngeles, null)).toMatchObject({ hour: 1, utcOffset: 'UTC-8' })
    expect(weatherClock(Date.parse('2026-03-08T10:00Z'), losAngeles, null)).toMatchObject({ hour: 3, utcOffset: 'UTC-7' })
  })

  it('keeps fractional offsets and derives the fallback phase from the chosen city', () => {
    const city = { ...location, timezone: 'Asia/Kathmandu' }
    const date = Date.parse('2026-12-10T12:42Z')
    expect(weatherClock(date, city, null)).toMatchObject({ hour: 18, utcOffset: 'UTC+5:45' })
    expect(localWeatherPhase(18)).toBe('evening')
    expect(weatherBackground({ preferences: { ...preferences, location: city }, snapshot: null, now: date }))
      .toEqual({ phase: 'evening', daylight: 'night', condition: null, source: 'time' })
  })
})
