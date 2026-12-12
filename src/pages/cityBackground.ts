import type { WeatherLocation } from '../weather/model'

const cities = [
  ['CN', 'shanghai', '上海', '상하이', 'shanghaishi'],
  ['CN', 'beijing', '北京', '베이징', 'pékin', 'peking', 'beijingshi'],
  ['CN', 'guangzhou', '广州', '廣州', '広州', '광저우', 'canton', 'kanton'],
  ['CN', 'shenzhen', '深圳', '深セン', '선전'],
  ['CN', 'hangzhou', '杭州', '항저우'],
  ['CN', 'chengdu', '成都', '청두'],
  ['CN', 'chongqing', '重庆', '重慶', '충칭'],
  ['CN', 'wuhan', '武汉', '武漢', '우한'],
  ['JP', 'tokyo', '東京', '東京都', '东京', '도쿄', 'tōkyō', 'tokio', 'tokyo metropolis'],
  ['AU', 'sydney', '悉尼', '雪梨', 'シドニー', '시드니', 'city of sydney'],
] as const

function normalize(name: string) {
  return name.normalize('NFKC').trim().toLowerCase().replace(/市$/, '')
}

const cityImages = new Map<string, string>(
  cities.flatMap(([country, file, ...aliases]) =>
    [file, ...aliases].map(alias => [country + ':' + normalize(alias), file] as const)),
)

export function cityBackground(location: WeatherLocation | null) {
  if (!location?.name || !location.countryCode) return
  return cityImages.get(location.countryCode + ':' + normalize(location.name))
}
