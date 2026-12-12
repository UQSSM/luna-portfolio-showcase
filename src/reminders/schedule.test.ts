import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS } from '../data'
import { dueReminderDate, showBrowserReminder } from './schedule'

const active = { ...DEFAULT_SETTINGS.reminders, enabled: true, time: '21:30' }
const friday = (hour: number, minute: number) => new Date(2026, 3, 10, hour, minute)
const saturday = new Date(2026, 3, 11, 21, 30)

afterEach(() => vi.unstubAllGlobals())

describe('dueReminderDate', () => {
  it('uses the local scheduled minute and date', () => {
    expect(dueReminderDate(active, friday(21, 29))).toBeNull()
    expect(dueReminderDate(active, friday(21, 30))).toBe('2026-04-10')
    expect(dueReminderDate(active, friday(23, 0))).toBe('2026-04-10')
  })

  it('respects default off, pause, and the day selection', () => {
    expect(dueReminderDate(DEFAULT_SETTINGS.reminders, friday(22, 0))).toBeNull()
    expect(dueReminderDate({ ...active, paused: true }, friday(22, 0))).toBeNull()
    expect(dueReminderDate({ ...active, weekdays: false }, friday(22, 0))).toBeNull()
    expect(dueReminderDate({ ...active, weekends: false }, saturday)).toBeNull()
    expect(dueReminderDate({ ...active, weekdays: false }, saturday)).toBe('2026-04-11')
  })

  it('allows at most one dispatch per local date and keeps silent reminders eligible', () => {
    const reminders = { ...active, silent: true, lastNotifiedDate: '2026-04-10' }

    expect(dueReminderDate(reminders, friday(23, 59))).toBeNull()
    expect(dueReminderDate(reminders, new Date(2026, 3, 9, 23, 59))).toBeNull()
    expect(dueReminderDate(reminders, saturday)).toBe('2026-04-11')
  })
})

describe('showBrowserReminder', () => {
  it('sends only with granted permission and falls back if notifications are unsupported', () => {
    const copy = { title: '留一点时间放松', body: '慢慢结束这一天。', language: 'zh-CN' }
    const NotificationMock = vi.fn(function (_title: string, _options: NotificationOptions) { })
    vi.stubGlobal('Notification', Object.assign(NotificationMock, { permission: 'default' }))

    expect(showBrowserReminder('2026-04-10', copy)).toBe(false)
    expect(NotificationMock).not.toHaveBeenCalled()

    Object.assign(NotificationMock, { permission: 'granted' })
    expect(showBrowserReminder('2026-04-10', copy)).toBe(true)
    expect(NotificationMock).toHaveBeenCalledExactlyOnceWith(copy.title, {
      body: copy.body,
      lang: copy.language,
      tag: 'luna-wind-down-2026-04-10',
    })

    vi.stubGlobal('Notification', undefined)
    expect(showBrowserReminder('2026-04-10', copy)).toBe(false)
  })
})
