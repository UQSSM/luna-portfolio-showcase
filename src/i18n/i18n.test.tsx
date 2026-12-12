import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { I18nProvider, LANGUAGES, useI18n } from '.'
import { shell } from './messages/shell'

const languages = Object.keys(LANGUAGES).sort()

function translations(value: unknown, path: string): Array<{ path: string; values: Record<string, unknown> }> {
  if (typeof value !== 'object' || value === null) return []
  const entries = Object.entries(value)
  if (entries.some(([key]) => languages.includes(key))) {
    return [{ path, values: Object.fromEntries(entries) }]
  }
  return entries.flatMap(([key, member]) => translations(member, `${path}.${key}`))
}

function LanguageProbe() {
  const { language, t, setLanguage } = useI18n()
  return (
    <>
      <p>{t(shell.home)}</p>
      <button onClick={() => setLanguage('en')}>English</button>
      <output>{language}</output>
    </>
  )
}

beforeEach(() => localStorage.clear())
afterEach(() => localStorage.clear())

describe('locales', () => {
  it('defaults to Simplified Chinese and persists a switch to English', () => {
    const first = render(<I18nProvider><LanguageProbe /></I18nProvider>)
    expect(screen.getByText('首页')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('zh-CN')
    fireEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    first.unmount()
    render(<I18nProvider><LanguageProbe /></I18nProvider>)
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(localStorage.getItem('luna.language')).toBe('en')
  })

  it('defines every locale and preserves the interpolation fields of each message', () => {
    const catalogs = import.meta.glob('./messages/*.ts', { eager: true })
    const messages = Object.entries(catalogs).flatMap(([path, catalog]) => translations(catalog, path))
    expect(messages.length).toBeGreaterThan(150)
    const tokens = (value: string) => [...new Set(value.match(/\{\w+\}/g) ?? [])].sort()
    for (const { path, values } of messages) {
      expect(Object.keys(values).sort(), path).toEqual(languages)
      const english = values.en
      expect(typeof english, path).toBe('string')
      for (const [locale, value] of Object.entries(values)) {
        expect(typeof value === 'string' && value.trim().length > 0, `${path} ${locale}`).toBe(true)
        expect(tokens(value as string), `${path} ${locale}`).toEqual(tokens(english as string))
      }
    }
  })
})
