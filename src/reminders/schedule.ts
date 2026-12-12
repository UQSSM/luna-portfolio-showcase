import { localDate, type ReminderSettings } from '../data'

export type BrowserPermission = NotificationPermission | 'unsupported'

export function dueReminderDate(reminders: ReminderSettings, now: Date): string | null {
  if (!reminders.enabled || reminders.paused) return null

  const weekday = now.getDay()
  const weekends = weekday === 0 || weekday === 6
  if (weekends ? !reminders.weekends : !reminders.weekdays) return null

  const date = localDate(now)
  if (reminders.lastNotifiedDate && reminders.lastNotifiedDate >= date) return null

  const [hour, minute] = reminders.time.split(':').map(Number)
  const scheduledMinutes = hour * 60 + minute
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  return currentMinutes >= scheduledMinutes ? date : null
}

export function browserPermission(): BrowserPermission {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

export function showBrowserReminder(date: string, copy: { title: string; body: string; language: string }): boolean {
  if (browserPermission() !== 'granted') return false

  try {
    new Notification(copy.title, {
      body: copy.body,
      lang: copy.language,
      tag: `luna-wind-down-${date}`,
    })
    return true
  } catch {
    return false
  }
}
