import { useEffect, useState } from 'react'
import { z } from 'zod'
import { placeId } from './localizedPlace'
import type { WeatherLocation } from './model'
import { requestJson } from './request'

const wikidata = 'https://www.wikidata.org/w/api.php'
const commons = 'https://commons.wikimedia.org/w/api.php'
const metadataKey = 'luna.city-photos.v1'
const cacheName = 'luna-city-photos:v1'
const ttl = 30 * 86_400_000
const limit = 16
const maxBytes = 2 * 1024 * 1024

const photoSchema = z.object({
  city: z.string(), url: z.url(), source: z.url(), author: z.string().min(1),
  license: z.string().min(1), licenseUrl: z.url(), checkedAt: z.number(),
})
export type CityPhoto = z.infer<typeof photoSchema>
type CityIdentity = { city: string; name: string; countryCode: string; nameLanguage?: string; id?: number }

const valueSchema = z.object({ value: z.unknown() })
const claimSchema = z.object({ mainsnak: z.object({ datavalue: valueSchema.optional() }) })
const itemSchema = z.object({
  labels: z.record(z.string(), z.object({ value: z.string() })).optional(),
  aliases: z.record(z.string(), z.array(z.object({ value: z.string() }))).optional(),
  claims: z.record(z.string(), z.array(claimSchema)).optional(),
})
const entitiesSchema = z.object({ entities: z.record(z.string(), itemSchema) })
const resultSchema = z.object({ search: z.array(z.object({ id: z.string().regex(/^Q[0-9]+$/) })) })
const imageSchema = z.object({
  thumburl: z.url(), descriptionurl: z.url(), width: z.number(), height: z.number(),
  extmetadata: z.object({
    Artist: z.object({ value: z.string() }).optional(),
    LicenseShortName: z.object({ value: z.string() }).optional(),
    LicenseUrl: z.object({ value: z.string() }).optional(),
  }),
})
const imagesSchema = z.object({ query: z.object({ pages: z.array(z.object({ imageinfo: z.array(z.unknown()).optional() })) }) })

function api(origin: string, params: Record<string, string>, signal: AbortSignal) {
  const url = new URL(origin)
  url.search = new URLSearchParams({ origin: '*', format: 'json', ...params }).toString()
  return requestJson(url, signal)
}

const text = (name: string) => name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '')
const languageFor = (location: CityIdentity) => location.nameLanguage?.split('-')[0]
  ?? (/\p{Script=Han}/u.test(location.name) ? 'zh' : 'en')
const entityId = z.object({ id: z.string().regex(/^Q[0-9]+$/) })
type Item = z.infer<typeof itemSchema>
function claims(item: Item, property: string) {
  return item.claims?.[property]?.map(claim => claim.mainsnak.datavalue?.value) ?? []
}

function validUrl(url: string, host: string, path: string) {
  const parsed = new URL(url)
  return parsed.origin === 'https://' + host && parsed.pathname.startsWith(path)
}

function allowedPhoto(value: unknown, city: string): CityPhoto | undefined {
  const parsed = imageSchema.safeParse(value)
  if (!parsed.success) return
  const { thumburl: url, descriptionurl: source, width, height, extmetadata } = parsed.data
  if (width < 800 || height < 375 || width / height < 1.25
    || !(validUrl(url, 'upload.wikimedia.org', '/wikipedia/commons/')
      || validUrl(url, 'thumb.wikimedia.org', '/wikipedia/commons/thumb/'))
    || !validUrl(source, 'commons.wikimedia.org', '/wiki/File:')) return
  const license = extmetadata.LicenseShortName?.value
  const licenseUrl = extmetadata.LicenseUrl?.value.replace(/^\/\//, 'https://')
  if (!license || !licenseUrl || !/^https:\/\/creativecommons\.org\/(licenses\/(by|by-sa)\/|publicdomain\/(mark|zero)\/)/i.test(licenseUrl)) return
  const artist = document.createElement('template')
  artist.innerHTML = extmetadata.Artist?.value ?? ''
  const author = artist.content.textContent?.trim().slice(0, 240)
  if (!author) return
  const thumbnail = new URL(url)
  for (const key of ['utm_source', 'utm_campaign', 'utm_content']) thumbnail.searchParams.delete(key)
  return { city, url: thumbnail.href, source, author, license, licenseUrl, checkedAt: Date.now() }
}

async function findCityPhoto(location: CityIdentity, signal: AbortSignal) {
  const language = languageFor(location)
  const search = resultSchema.parse(await api(wikidata, { action: 'wbsearchentities', search: location.name,
    language, uselang: language, type: 'item', limit: '8' }, signal))
  if (!search.search.length) return

  const items = entitiesSchema.parse(await api(wikidata, { action: 'wbgetentities', ids: search.search.map(item => item.id).join('|'),
    props: 'labels|aliases|claims', languages: 'en|' + language }, signal)).entities
  const ids = new Set<string>()
  const countriesOf = (item: Item) => claims(item, 'P17').flatMap(value => {
    const id = entityId.safeParse(value).data?.id
    return id ? [id] : []
  })
  const name = text(location.name)
  const geo = location.id
  const candidates = Object.values(items).filter(item => {
    const labels = [...Object.values(item.labels ?? {}), ...Object.values(item.aliases ?? {}).flat()]
    const geonames = claims(item, 'P1566')
    const sameId = geo && geonames.includes(String(geo))
    if (!sameId && (!labels.some(label => text(label.value) === name) || (geo && geonames.length))) return false
    for (const id of countriesOf(item)) ids.add(id)
    return true
  })
  if (!ids.size) return
  const countries = entitiesSchema.parse(await api(wikidata, { action: 'wbgetentities', ids: [...ids].join('|'), props: 'claims' }, signal)).entities
  const matches = candidates.filter(item =>
    countriesOf(item).some(id => countries[id] && claims(countries[id], 'P297').includes(location.countryCode)))
  const exact = matches.filter(item => geo && claims(item, 'P1566').includes(String(geo)))
  const verified = exact.length === 1 ? exact[0] : exact.length === 0 && matches.length === 1 ? matches[0] : null
  if (!verified) return
  const files = claims(verified, 'P18').filter((file): file is string =>
    typeof file === 'string' && /\.(?:jpe?g|png|webp)$/i.test(file) && !/\b(?:logo|map|flag|diagram)\b/i.test(file))
  if (!files.length) return

  const images = imagesSchema.parse(await api(commons, { action: 'query', formatversion: '2', prop: 'imageinfo',
    titles: files.slice(0, 5).map(file => 'File:' + file).join('|'), iiprop: 'url|size|extmetadata', iiurlwidth: '960' }, signal))
  return images.query.pages.flatMap(page => page.imageinfo ?? []).map(image => allowedPhoto(image, location.city)).find(Boolean)
}

function entries() {
  try { return z.array(photoSchema).parse(JSON.parse(localStorage.getItem(metadataKey) ?? '[]')) }
  catch { return [] }
}

export async function clearCityPhotos() {
  localStorage.removeItem(metadataKey)
  await window.caches?.delete(cacheName)
}

const imageKey = (city: string) => new URL('/__luna-city-photo/' + encodeURIComponent(city), window.location.origin)

async function loadPhoto(location: CityIdentity, signal: AbortSignal) {
  const { city } = location
  const saved = entries().find(entry => entry.city === city)
  const cache = await window.caches?.open(cacheName).catch(() => undefined)
  if (saved && (!navigator.onLine || Date.now() - saved.checkedAt < ttl)) {
    const response = await cache?.match(imageKey(city))
    if (response) return { ...saved, blob: await response.blob() }
  }
  if (!navigator.onLine || signal.aborted) return

  const photo = await findCityPhoto(location, signal)
  if (!photo || signal.aborted) return
  const response = await fetch(photo.url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' })
  if (!response.ok || !/^image\/(jpeg|png|webp)(?:;|$)/i.test(response.headers.get('content-type') ?? '')
    || Number(response.headers.get('content-length')) > maxBytes) return
  const blob = await response.blob()
  if (!blob.size || blob.size > maxBytes || signal.aborted) return
  if (cache) {
    try {
      await cache.put(imageKey(city), new Response(blob, { headers: { 'Content-Type': blob.type } }))
      const keep = [...entries().filter(entry => entry.city !== city).slice(-(limit - 1)), photo]
      localStorage.setItem(metadataKey, JSON.stringify(keep))
      const keepKeys = new Set(keep.map(item => imageKey(item.city).href))
      await Promise.all((await cache.keys()).filter(key => !keepKeys.has(key.url)).map(key => cache.delete(key)))
    } catch { /* Quota or private browsing can disable persistence. */ }
  }
  return { ...photo, blob }
}

export function useCityPhoto(location: WeatherLocation | null) {
  const city = location && placeId(location)
  const name = location?.name
  const country = location?.countryCode
  const nameLanguage = location?.nameLanguage
  const id = location?.type === 'city' ? location.id : location?.geonameId
  const key = JSON.stringify([city, name, country, nameLanguage, id])
  const [image, setImage] = useState<{ key: string; src: string; credit: CityPhoto }>()
  useEffect(() => {
    if (!city || !name || !country) return
    const request = new AbortController()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)])
    let objectUrl: string | undefined
    void loadPhoto({ city, name, countryCode: country, nameLanguage, id }, signal).then(found => {
      if (!found || signal.aborted) return
      const { blob, ...credit } = found
      objectUrl = URL.createObjectURL(blob)
      setImage({ key, src: objectUrl, credit })
    }).catch(() => {})
    return () => {
      request.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [city, name, country, nameLanguage, id, key])
  return image?.key === key ? image : undefined
}
