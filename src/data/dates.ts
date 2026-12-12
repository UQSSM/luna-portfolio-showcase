export type DateKey = string

export function localDate(date = new Date()): DateKey {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function parseDate(date: DateKey): Date {
  if (!isDateKey(date)) throw new RangeError('Invalid calendar date')
  const [year, month, day] = date.split('-').map(Number)
  const local = new Date(0)
  local.setHours(12, 0, 0, 0)
  local.setFullYear(year, month - 1, day)
  return local
}

export function shiftDate(date: DateKey, days: number): DateKey {
  const shifted = parseDate(date)
  shifted.setDate(shifted.getDate() + days)
  return localDate(shifted)
}

export function reflectionDate(start = new Date()): DateKey {
  const sameDay = localDate(start)
  return start.getHours() >= 18 ? shiftDate(sameDay, 1) : sameDay
}

export function formatDate(date: DateKey): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parseDate(date))
}
