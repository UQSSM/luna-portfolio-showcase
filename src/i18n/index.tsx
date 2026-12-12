import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { writeAccountPreference } from '../cloud/devicePreferences'

export const LANGUAGES = {
  'zh-CN': '简体中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
  'zh-TW': '繁體中文',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
} as const

export type Language = keyof typeof LANGUAGES
export type Message = Readonly<Record<Language, string>>
type Values = Readonly<Record<string, string | number>>
type DateValue = Date | string | number

export const DEFAULT_LANGUAGE: Language = 'zh-CN'
const storageKey = 'luna.language'

export function defineMessages<T extends Record<string, Message>>(messages: T): T {
  return messages
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value)
}

export function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(storageKey)
    if (isLanguage(saved)) return saved
  } catch {
    // The language can still be changed for this visit if storage is blocked.
  }
  return DEFAULT_LANGUAGE
}

function toDate(value: DateValue): Date {
  if (value instanceof Date) return value
  if (typeof value !== 'string') return new Date(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00`)
  if (/^\d{2}:\d{2}$/.test(value)) return new Date(`2000-01-01T${value}:00`)
  return new Date(value)
}

function createFormatting(language: Language) {
  const number = new Intl.NumberFormat(language)
  const formatDateWith = (value: DateValue, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(toDate(value))

  return {
    language,
    t(message: Message, values: Values = {}) {
      return message[language].replace(/\{([\w]+)\}/g, (placeholder, key: string) => {
        if (!Object.hasOwn(values, key)) return placeholder
        const value = values[key]
        return typeof value === 'number' ? number.format(value) : value
      })
    },
    formatNumber(value: number, options?: Intl.NumberFormatOptions) {
      return (options ? new Intl.NumberFormat(language, options) : number).format(value)
    },
    formatPercent(value: number, options?: Intl.NumberFormatOptions) {
      return new Intl.NumberFormat(language, { ...options, style: 'percent' }).format(value)
    },
    formatDate(value: DateValue, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
      return formatDateWith(value, options)
    },
    formatTime(value: DateValue, options: Intl.DateTimeFormatOptions = { timeStyle: 'short' }) {
      return formatDateWith(value, options)
    },
  }
}

type I18n = ReturnType<typeof createFormatting> & { setLanguage(language: Language, persist?: boolean): void }
const I18nContext = createContext<I18n>({ ...createFormatting(DEFAULT_LANGUAGE), setLanguage() {} })

export function I18nProvider({ children, initialLanguage }: { children: ReactNode; initialLanguage?: Language }) {
  const [language, setSelectedLanguage] = useState(initialLanguage ?? readLanguage)
  const setLanguage = useCallback((selected: Language, persist = true) => {
    setSelectedLanguage(selected)
    if (!persist || writeAccountPreference('language', selected)) return
    try {
      localStorage.setItem(storageKey, selected)
    } catch {
      // A restricted browser still supports in-memory language switching.
    }
  }, [])

  useEffect(() => { document.documentElement.lang = language }, [language])

  const value = useMemo(() => ({ ...createFormatting(language), setLanguage }), [language, setLanguage])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  return useContext(I18nContext)
}
