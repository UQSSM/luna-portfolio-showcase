import { z } from 'zod'
import type { Language } from '../i18n'
import { roundCoordinates, type Coordinates, type WeatherLocation } from './model'
import { requestJson } from './request'

export const REVERSE_GEOCODER_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client'

const label = z.string().trim().max(160).nullish()
const responseSchema = z.object({
  city: label,
  locality: label,
  countryName: label,
  countryCode: z.string().trim().max(2).nullish(),
  principalSubdivision: label,
  localityInfo: z.object({
    administrative: z.array(z.object({ name: label, geonameId: z.number().int().positive().nullish() })).optional(),
  }).optional(),
})

type Place = Pick<Extract<WeatherLocation, { type: 'device' }>, 'name' | 'country' | 'countryCode' | 'admin1' | 'geonameId' | 'nameLanguage'>

// This endpoint is only for a fresh position from the calling browser after consent.
export async function reverseDeviceLocation(current: Coordinates, language: Language, signal: AbortSignal): Promise<Place> {
  const { latitude, longitude } = roundCoordinates(current)
  const url = new URL(REVERSE_GEOCODER_URL)
  url.search = new URLSearchParams({
    latitude: latitude.toFixed(2), longitude: longitude.toFixed(2), localityLanguage: language.split('-')[0],
  }).toString()
  const address = responseSchema.parse(await requestJson(url, signal))
  const name = address.city || address.locality || undefined
  return {
    name,
    admin1: address.principalSubdivision ?? undefined,
    geonameId: name ? address.localityInfo?.administrative?.find(entry => entry.name === name)?.geonameId ?? undefined : undefined,
    nameLanguage: language,
    country: address.countryName || undefined,
    countryCode: address.countryCode && /^[A-Z]{2}$/.test(address.countryCode) ? address.countryCode : undefined,
  }
}
