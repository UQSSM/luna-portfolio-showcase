import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useState, type ReactNode } from 'react'
import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react'
import { writeAccountPreference } from '../cloud/devicePreferences'
import { useI18n } from '../i18n'
import { themeMessages as m } from '../i18n/messages/theme'

const preferences = ['dark', 'light', 'system'] as const
type Preference = typeof preferences[number]
const storageKey = 'luna.theme'
const systemQuery = '(prefers-color-scheme: dark)'
const icons = { dark: Moon, light: Sun, system: Monitor }

function isPreference(value: string | null): value is Preference {
  return value === 'dark' || value === 'light' || value === 'system'
}

export function readThemePreference(): Preference {
  try {
    const saved = window.localStorage.getItem(storageKey)
    if (isPreference(saved)) return saved
  } catch {
    // A blocked storage area can still use the current theme in memory.
  }
  return 'dark'
}

const ThemeContext = createContext<{
  preference: Preference
  chooseTheme(value: Preference, persist?: boolean): void
} | null>(null)

export function useThemePreference() { return useContext(ThemeContext) }

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(readThemePreference)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.(systemQuery).matches ?? true)
  const applied = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    const media = window.matchMedia?.(systemQuery)
    if (!media) return
    const update = () => setSystemDark(media.matches)
    update()
    if (media.addEventListener) {
      media.addEventListener('change', update)
      return () => media.removeEventListener('change', update)
    }
    media.addListener(update)
    return () => media.removeListener(update)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = applied
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
      'content', applied === 'light' ? '#f4f0f8' : '#10172b',
    )
  }, [applied])

  const chooseTheme = useCallback((value: Preference, persist = true) => {
    setPreference(value)
    if (!persist || writeAccountPreference('theme', value)) return
    try {
      window.localStorage.setItem(storageKey, value)
    } catch {
      // Keep the in-memory choice if storage is unavailable.
    }
  }, [])

  return <ThemeContext.Provider value={{ preference, chooseTheme }}>{children}</ThemeContext.Provider>
}

export function ThemeSelect({ compact = false }: { compact?: boolean }) {
  const theme = useContext(ThemeContext)
  const { t } = useI18n()
  if (!theme) return null
  const Icon = icons[theme.preference]

  return (
    <label className={compact ? 'theme-select theme-select--compact' : 'theme-select'} title={t(m.label)}>
      <Icon size={17} strokeWidth={1.8} className="theme-select__glyph" aria-hidden="true" />
      <select
        aria-label={t(m.label)}
        value={theme.preference}
        onChange={event => {
          if (isPreference(event.target.value)) theme.chooseTheme(event.target.value)
        }}
      >
        {preferences.map(option => <option key={option} value={option}>{t(m[option])}</option>)}
      </select>
      <ChevronDown size={14} className="theme-select__chevron" aria-hidden="true" />
    </label>
  )
}

export function ThemeSettings() {
  const theme = useContext(ThemeContext)
  const { t } = useI18n()
  const heading = useId()
  if (!theme) return null
  return (
    <section className="surface theme-settings" aria-labelledby={heading}>
      <div>
        <h2 id={heading}>{t(m.title)}</h2>
        <p>{t(m.details)}</p>
      </div>
      <ThemeSelect />
    </section>
  )
}
