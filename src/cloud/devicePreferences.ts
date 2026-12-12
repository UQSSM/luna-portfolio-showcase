import type { CloudPreferences } from './records'

type PreferenceWriter = <K extends keyof CloudPreferences>(key: K, value: CloudPreferences[K]) => boolean
let activeWriter: PreferenceWriter | undefined
let preferenceScope = 0

export function redirectAccountPreferences(writer: PreferenceWriter) {
  activeWriter = writer
  preferenceScope += 1
  return () => {
    if (activeWriter !== writer) return
    activeWriter = undefined
    preferenceScope += 1
  }
}

export function writeAccountPreference<K extends keyof CloudPreferences>(key: K, value: CloudPreferences[K]) {
  return activeWriter?.(key, value) ?? false
}

export function usingAccountPreferences() { return activeWriter !== undefined }

export function capturePreferenceScope() {
  const scope = preferenceScope
  return () => scope === preferenceScope
}
